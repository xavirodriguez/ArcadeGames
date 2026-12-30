import { Room as ColyseusRoom, type Client, CloseCode } from "@colyseus/core";
import { Schema } from "@colyseus/schema";
import { z } from "zod";
import { InputFrame } from "@arcadekernel/network";
import { InputValidator } from "@arcadekernel/core";
import { InputRingBuffer } from "@arcadekernel/network";
import { MAX_INPUT_ACTIONS, MAX_ACTION_KEY_LENGTH, MAX_AXIS_KEY_LENGTH, InputFrameSchema } from "@arcadekernel/core";
import { World, ComponentRegistry, EventRegistry } from "@arcadekernel/core";
import { ClientAckTracker, ReplicationStateTracker } from "@arcadekernel/core/multiplayer";
import { ReplicationStrategy } from "./replication/ReplicationStrategy";

const GenericRoom = ColyseusRoom as unknown as { new <T extends Schema = Schema>(): ColyseusRoom<{ state: T }> };

export const BaseRoomOptionsSchema = z.object({
  seed: z.number().int().optional(),
  replicationMode: z.enum(['legacy', 'interest', 'delta', 'budget', 'binary']).optional()
});

/**
 * Default reconnection grace window in seconds (MP-04/Q3). Fixed by design:
 * client-supplied room-creation options reach `onCreate` and must not control
 * server-side retention policy (a room creator could otherwise pin a huge
 * value and hold slots). Rooms that need a different value override the
 * `reconnectionGraceSeconds` property.
 */
const DEFAULT_RECONNECTION_GRACE_SECONDS = 10;

export const BaseJoinOptionsSchema = z.object({
  name: z.string().max(32).optional()
});

/** Validated join options produced by {@link BaseJoinOptionsSchema}. */
export type BaseJoinOptions = z.infer<typeof BaseJoinOptionsSchema>;

/**
 * Core interface representing properties expected on Colyseus room states.
 * @public
 */
export interface BaseRoomState {
  gameWidth?: number;
  gameHeight?: number;
  gameStarted?: boolean;
  gameOver?: boolean;
  serverTick?: number;
  lastProcessedTick?: number;
  seed?: number;
  protocolVersion?: number;
  /** Written by LegacyReplicationStrategy; a real Schema field on game states (see schema/GameState.ts). */
  fullWorldState?: string;
  players?: { delete(key: string): boolean } | Map<string, unknown>;
}

/**
 * Minimal contract for simulation engines executing within authoritative server rooms.
 * @public
 */
export interface ISimulationEngine {
  applyInputToEntity?(entity: number, input: InputFrame): void;
  runSimulationStep?(dt: number, isReplaying?: boolean): void;
  destroy?(): void;
  blueprints?: { get(id: string): unknown };
}

/**
 * Runtime schema for incoming `sync_tick` messages (MP-03 / ADR-013).
 *
 * @remarks
 * `sequence` carries the replication sequence the client last applied; it
 * replaces the removed `lastAckedVersion` alias (a world state version was
 * never a valid transport ack). All fields are optional: a message without
 * `sequence` is a clock-sync-only request. Malformed values are rejected at
 * this boundary — TypeScript types are not a security boundary.
 * @public
 */
export const SyncTickDataSchema = z.object({
  protocolVersion: z.number().int().positive().optional(),
  timestamp: z.number().finite().positive().optional(),
  sequence: z.number().int().nonnegative().optional(),
});

/**
 * Minimal contract for incoming tick synchronisation messages.
 * @public
 */
export type SyncTickData = z.infer<typeof SyncTickDataSchema>;

export abstract class BaseRoom<
  TState extends Schema = Schema,
  TComponents extends ComponentRegistry = ComponentRegistry,
  TEvents extends EventRegistry = EventRegistry
> extends GenericRoom<TState> {
  protected fixedTimeStep = 1 / 60;
  /** Session ID of the room host (first joined client; transferred on final leave). */
  protected hostSessionId: string | null = null;
  /**
   * Reconnection grace window in seconds (MP-04/Q3). Subclasses may override
   * this property; it is intentionally NOT part of client-supplied
   * `BaseRoomOptions` (see {@link DEFAULT_RECONNECTION_GRACE_SECONDS}).
   */
  protected reconnectionGraceSeconds: number = DEFAULT_RECONNECTION_GRACE_SECONDS;
  /**
   * Maximum number of ticks a client may run ahead of the authoritative server
   * tick when buffering predictive input frames. Clients legitimately submit
   * frames ahead of the server, so the InputValidator leap guard must allow the
   * buffering window instead of the default per-frame delta (10). 120 ticks is
   * ~2 s at 60 Hz and matches the per-client input buffer bound.
   */
  protected maxInputTickLead = 120;
  protected inputBuffers: Map<string, InputRingBuffer> = new Map();
  /**
   * Replication send-history tracker shared by the delta system and the
   * `sync_tick` ACK path (MP-03 / ADR-013). Rooms without delta replication
   * leave it null; `handleSyncTickMessage` and `cleanupClient` are null-safe.
   */
  protected replicationStateTracker: ReplicationStateTracker | null = null;
  /**
   * Public so `this` structurally satisfies `ReplicationRoomCore` at the
   * `replicate()` call site: TypeScript interfaces cannot express protected
   * members, and a class instance with protected members is not assignable to
   * an interface requiring them publicly. Visibility change only — no runtime
   * effect. See `server/src/replication/ReplicationContracts.ts`.
   */
  newClients = new Set<string>();
  protected playerEntities = new Map<string, number>();
  protected ackTracker = new ClientAckTracker();
  protected gameSimulation: ISimulationEngine | null = null;
  /** Public for the same structural-contract reason as `newClients`. */
  world: World<TComponents, TEvents> | null = null;
  protected replicationStrategy?: ReplicationStrategy;
  protected allowedActions: string[] = [];
  private inputValidator: InputValidator | null = null;
  private inputValidatorActions: readonly string[] | null = null;

  /**
   * Helper getter providing typed access to room state fields.
   */
  protected get roomState(): (TState & BaseRoomState) | undefined {
    return this.state as (TState & BaseRoomState) | undefined;
  }

  /**
   * Returns this room's own InputValidator, built lazily from `allowedActions`.
   * Subclasses assign `allowedActions` in their `onCreate` after
   * `await super.onCreate(options)`, so the validator must not be constructed
   * eagerly in `BaseRoom.onCreate` (it would capture an empty set). The cache is
   * invalidated if a subclass replaces the `allowedActions` array.
   */
  protected getInputValidator(): InputValidator {
    if (this.inputValidator === null || this.inputValidatorActions !== this.allowedActions) {
      this.inputValidatorActions = this.allowedActions;
      this.inputValidator = new InputValidator(new Set(this.allowedActions));
    }
    return this.inputValidator;
  }

  /**
   * Abstract hook to initialize game simulation and ECS world.
   */
  protected abstract setupSimulation(options: unknown): Promise<{ world: World<TComponents, TEvents>; gameSimulation: ISimulationEngine } | void> | { world: World<TComponents, TEvents>; gameSimulation: ISimulationEngine } | void;

  /**
   * Abstract hook to spawn a player entity and return its entity ID or state representation.
   */
  protected abstract spawnPlayer(client: Client, validOptions: BaseJoinOptions): number | void;

  /**
   * Abstract hook to despawn a player entity when disconnected.
   */
  protected abstract despawnPlayer(client: Client, entity?: number): void;

  /**
   * Abstract hook to synchronize authoritative ECS world state to Colyseus Schema state.
   */
  protected abstract syncWorldToSchema(): void;

  async onCreate(options: unknown): Promise<void> {
    const parsedOptions = BaseRoomOptionsSchema.safeParse(options);
    const validOptions = parsedOptions.success ? parsedOptions.data : {};

    const setupResult = await this.setupSimulation(options);
    if (setupResult) {
      this.world = setupResult.world;
      this.gameSimulation = setupResult.gameSimulation;
    }

    const state = this.roomState;
    if (state) {
      if ('gameWidth' in state && state.gameWidth === undefined) {
        state.gameWidth = 800;
      }
      if ('gameHeight' in state && state.gameHeight === undefined) {
        state.gameHeight = 600;
      }
      if ('gameStarted' in state) {
        state.gameStarted = false;
      }
      if ('gameOver' in state) {
        state.gameOver = false;
      }
      if ('serverTick' in state) {
        state.serverTick = 0;
      }
      if ('seed' in state && !state.seed) {
        state.seed = validOptions.seed || Math.floor(Math.random() * 0xFFFFFFFF);
      }
    }

    this.setPatchRate(50);
    this.setSimulationInterval((dt: number) => this.tick(dt));

    this.onMessage("input", (client: Client, frame: unknown) => {
      this.handleInputMessage(client, frame);
    });

    this.onMessage("sync_tick", (client: Client, data: unknown) => {
      this.handleSyncTickMessage(client, data);
    });
  }

  protected handleInputMessage(client: Client, frame: unknown): void {
    // 1. Structural validation via the canonical InputFrameSchema from @arcadekernel/core
    const parsedFrame = InputFrameSchema.safeParse(frame);
    if (!parsedFrame.success) {
      console.warn(`[${this.constructor.name}] Malformed input frame from ${client.sessionId}`);
      return;
    }

    const rawFrame = parsedFrame.data;
    const currentServerTick = this.roomState?.serverTick ?? 0;

    // 2. Authoritative tick window (room buffering policy, independent of the
    //    InputValidator's stricter per-frame defaults): the frame must target a
    //    tick strictly ahead of the server and within the lead window.
    if (rawFrame.tick <= currentServerTick) {
      return; // Stale or already-processed tick
    }
    if (rawFrame.tick - currentServerTick > this.maxInputTickLead) {
      return; // Beyond the buffering window
    }

    // 3. Per-(session, tick) deduplication BEFORE any buffer write: the client
    //    ring buffer is the source of truth for ticks already accepted from this
    //    session. A duplicate never overwrites the stored frame, while
    //    out-of-order frames within the window are accepted (PR6 policy).
    let clientBuffer = this.inputBuffers.get(client.sessionId);
    if (clientBuffer?.get(rawFrame.tick) !== undefined) {
      return; // Duplicate tick from this client
    }

    const inputValidator = this.getInputValidator();

    // 4. Sanitize axes bounds via this room's InputValidator (clamps to [-1, 1], drops NaN/Infinity)
    const sanitizedFrame = inputValidator.sanitizeFrame(rawFrame);

    // 5. Filter allowed actions before semantic validation so unknown/cheat
    //    actions are dropped rather than causing the whole frame to be rejected.
    //    The filter-vs-reject contract is formalized in MP-05; drop is the
    //    pinned runtime behavior until then.
    const filteredActions = this.allowedActions.length > 0
      ? sanitizedFrame.actions.filter(a => this.allowedActions.includes(a))
      : sanitizedFrame.actions;

    // 6. Reject incompatible protocol versions rather than coercing silently.
    const expectedProtocolVersion = this.roomState?.protocolVersion ?? 1;
    const protocolVer = rawFrame.protocolVersion ?? expectedProtocolVersion;
    if (typeof protocolVer !== "number" || !Number.isInteger(protocolVer) || protocolVer !== expectedProtocolVersion) {
      console.warn(
        `[${this.constructor.name}] Protocol version mismatch from ${client.sessionId}: got ${String(rawFrame.protocolVersion)}, expected ${expectedProtocolVersion}`
      );
      return;
    }

    const finalFrame: InputFrame = {
      protocolVersion: protocolVer,
      tick: rawFrame.tick,
      timestamp: sanitizedFrame.timestamp,
      actions: filteredActions,
      axes: sanitizedFrame.axes
    };

    // 7. Semantic validation (axes bounds, allowed actions) without tick-order
    //    rules: the window and dedup policies above already own tick semantics.
    if (!inputValidator.validateFrameSemantics(finalFrame)) {
      console.warn(`[${this.constructor.name}] Semantic validation failed for input from ${client.sessionId}`);
      return;
    }

    // 8. Commit only after every validation passed: rejected frames never touch
    //    a buffer (MP-02 invariant 1).
    if (!clientBuffer) {
      clientBuffer = new InputRingBuffer(2048);
      this.inputBuffers.set(client.sessionId, clientBuffer);
    }
    clientBuffer.set(finalFrame);
  }

  protected handleSyncTickMessage(client: Client, data: unknown): void {
    const currentServerTick = this.roomState?.serverTick ?? 0;
    const protocolVersion = this.roomState?.protocolVersion ?? 1;

    // MP-03 / ADR-013: runtime-validated ACK boundary. Invalid messages never
    // update ack state or activity; the clock-sync reply is sent regardless,
    // because clock sync is independent of ack validity.
    const parsed = SyncTickDataSchema.safeParse(data);
    if (!parsed.success) {
      console.warn(`[${this.constructor.name}] Malformed sync_tick message from ${client.sessionId}`);
    } else if (parsed.data.sequence !== undefined) {
      const ackResult = this.ackTracker.tryRecordAck(client.sessionId, parsed.data.sequence, currentServerTick);
      if (ackResult.ok) {
        this.replicationStateTracker?.prune(client.sessionId, parsed.data.sequence);
      } else if (ackResult.reason === "out-of-range") {
        console.warn(
          `[${this.constructor.name}] Ignoring replication ack ${parsed.data.sequence} > last emitted ` +
          `${this.ackTracker.getCurrentSequence(client.sessionId)} from ${client.sessionId}`
        );
      }
      // "regressive" acks are ignored silently: piggybacked acks legitimately
      // repeat the last sequence until new updates apply.
    }

    const echoTimestamp = parsed.success && parsed.data.timestamp !== undefined ? parsed.data.timestamp : Date.now();
    client.send("sync_tick", {
      protocolVersion,
      serverTick: currentServerTick,
      timestamp: echoTimestamp
    });
  }

  onJoin(client: Client, options: unknown): void {
    const parsedOptions = BaseJoinOptionsSchema.safeParse(options);
    const validOptions = parsedOptions.success ? parsedOptions.data : {};

    this.inputBuffers.set(client.sessionId, new InputRingBuffer(2048));
    this.newClients.add(client.sessionId);

    // Colyseus re-enters onJoin after a successful reconnection with the same
    // sessionId. Keep the existing live player entity; only respawn if it died
    // while the client was disconnected.
    const existingEntity = this.playerEntities.get(client.sessionId);
    if (existingEntity !== undefined && this.world?.hasEntity(existingEntity)) {
      return;
    }

    const entity = this.spawnPlayer(client, validOptions);
    if (typeof entity === "number") {
      this.playerEntities.set(client.sessionId, entity);
    }
    if (this.hostSessionId === null) {
      this.hostSessionId = client.sessionId;
    }
  }

  /**
   * Checks whether the given client holds the room host role (MP-05 / S-1b).
   * Returns `true` when no host has been assigned yet (single-client/legacy bootstrap).
   */
  protected isHost(client?: Pick<Client, "sessionId">): boolean {
    if (this.hostSessionId === null) return true;
    return client?.sessionId === this.hostSessionId;
  }

  async onLeave(client: Client, code: number): Promise<void> {
    // Freeze/clear active input buffer on disconnect so ghost inputs aren't applied during reconnection wait
    this.inputBuffers.delete(client.sessionId);
    try {
      if (code === CloseCode.CONSENTED) {
        throw new Error("consented leave");
      }
      await this.allowReconnection(client, this.reconnectionGraceSeconds);
    } catch {
      this.cleanupClient(client);
    }
  }

  /**
   * Room-specific cleanup for final leave (MP-04/MP-A10). Invoked by
   * `cleanupClient` after common per-session state is dropped; rooms owning
   * additional per-session state (e.g. budget replication cursors) override
   * this to release it. Must be idempotent.
   */
  protected onFinalLeaveCleanup(_sessionId: string): void {}

  protected cleanupClient(client: Client): void {
    const entity = this.playerEntities.get(client.sessionId);
    this.despawnPlayer(client, entity);

    const state = this.roomState;
    if (state && 'players' in state && state.players) {
      state.players.delete(client.sessionId);
    }

    this.playerEntities.delete(client.sessionId);
    this.inputBuffers.delete(client.sessionId);
    // MP-03 / ADR-013: drop per-session replication metadata on final leave so
    // long-lived rooms do not retain it. Reconnection within the grace period
    // does not reach here: the session identity survives.
    this.ackTracker.removeSession(client.sessionId);
    this.replicationStateTracker?.removeSession(client.sessionId);
    this.newClients.delete(client.sessionId);

    if (this.hostSessionId === client.sessionId) {
      const nextHost = this.playerEntities.keys().next();
      this.hostSessionId = nextHost.done ? null : nextHost.value;
    }

    this.onFinalLeaveCleanup(client.sessionId);
  }

  public update(dt: number): void {
    this.tick(dt);
  }

  protected tick(dt: number): void {
    const state = this.roomState;
    if (state && 'gameStarted' in state && !state.gameStarted) {
      return;
    }

    if (state && 'serverTick' in state && typeof state.serverTick === "number") {
      state.serverTick++;
      state.lastProcessedTick = state.serverTick;
    }

    this.collectInputsForTick();
    this.runSimulationStep(dt);
    this.syncWorldToSchema();
    this.replicate();
    this.cleanupProcessedInputs();
  }

  protected collectInputsForTick(): void {
    const currentTick = this.roomState?.serverTick;
    if (currentTick === undefined || !this.gameSimulation?.applyInputToEntity) return;

    this.playerEntities.forEach((entity, sessionId) => {
      const buffer = this.inputBuffers.get(sessionId);
      if (buffer) {
        const frame = buffer.get(currentTick);
        if (frame) {
          this.gameSimulation!.applyInputToEntity!(entity, frame);
        }
      }
    });
  }

  protected runSimulationStep(_dt: number): void {
    if (this.gameSimulation?.runSimulationStep) {
      this.gameSimulation.runSimulationStep(this.fixedTimeStep, false);
    }
  }

  protected replicate(): void {
    const strategy = this.replicationStrategy;
    if (!strategy) return;

    const world = this.world;
    const state = this.roomState;
    // Replication is meaningless before simulation setup: skip the tick until
    // the world and typed room state exist, instead of invoking strategies
    // against a null world (which would otherwise throw a cryptic TypeError).
    if (!world || !state) return;

    const currentTick = state.serverTick ?? 0;
    strategy.replicate(this, this.clients, state, currentTick);
  }

  protected cleanupProcessedInputs(): void {
    const currentTick = this.roomState?.serverTick;
    if (currentTick === undefined) return;

    // Per-client: remove frames with tick <= current server tick from ring buffers.
    this.inputBuffers.forEach((buffer, sessionId) => {
      // Delete all ticks up to and including currentTick.
      // Ring buffer delete() is a no-op if the slot doesn't hold that exact tick.
      for (let t = currentTick - 120; t <= currentTick; t++) {
        if (t >= 0) {
          buffer.delete(t);
        }
      }
    });
  }

  onDispose(): void {
    this.playerEntities.clear();
    this.inputBuffers.clear();
    this.newClients.clear();
    this.hostSessionId = null;
    const simulationRoom = this as unknown as {
      _simulationInterval?: ReturnType<typeof setInterval>;
    };
    if (simulationRoom._simulationInterval !== undefined) {
      clearInterval(simulationRoom._simulationInterval);
      simulationRoom._simulationInterval = undefined;
    }
    if (this.gameSimulation?.destroy) {
      this.gameSimulation.destroy();
    }
    this.gameSimulation = null;
    this.world = null;
    this.inputValidator = null;
    this.inputValidatorActions = null;
  }
}
