import { Room as ColyseusRoom, type Client, CloseCode } from "@colyseus/core";
import { Schema } from "@colyseus/schema";
import { z } from "zod";
import { InputFrame } from "@tiny-aster/network";
import { InputValidator } from "@tiny-aster/core";
import { InputRingBuffer } from "@tiny-aster/network";
import { MAX_INPUT_ACTIONS, MAX_ACTION_KEY_LENGTH, MAX_AXIS_KEY_LENGTH } from "@tiny-aster/core";
import { ClientAckTracker, World, ComponentRegistry, EventRegistry } from "@tiny-aster/core";
import { ReplicationStrategy } from "./replication/ReplicationStrategy";

const GenericRoom = ColyseusRoom as unknown as { new <T extends Schema = Schema>(): ColyseusRoom<{ state: T }> };

export const BaseRoomOptionsSchema = z.object({
  seed: z.number().int().optional(),
  replicationMode: z.enum(['legacy', 'interest', 'delta', 'budget', 'binary']).optional()
});

export const BaseJoinOptionsSchema = z.object({
  name: z.string().max(32).optional()
});

/**
 * InputFrame schema composed from the canonical @tiny-aster/core/network InputFrameSchema,
 * re-exporting the same length constraints so BaseRoom validation is identical to the
 * core structural schema without duplicating the zod definitions.
 */
export const BaseInputFrameSchema = z.object({
  protocolVersion: z.number().optional(),
  tick: z.number().int().nonnegative(),
  timestamp: z.number().optional(),
  actions: z.array(z.string().max(32)).max(16),
  axes: z.record(z.string().max(32), z.number())
});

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
 * Minimal contract for incoming tick synchronisation messages.
 * @public
 */
export interface SyncTickData {
  lastAckedVersion?: number;
  sequence?: number;
  timestamp?: number;
}

export abstract class BaseRoom<
  TState extends Schema = Schema,
  TComponents extends ComponentRegistry = ComponentRegistry,
  TEvents extends EventRegistry = EventRegistry
> extends GenericRoom<TState> {
  protected fixedTimeStep = 16.66;
  /**
   * Maximum number of ticks a client may run ahead of the authoritative server
   * tick when buffering predictive input frames. Clients legitimately submit
   * frames ahead of the server, so the InputValidator leap guard must allow the
   * buffering window instead of the default per-frame delta (10). 120 ticks is
   * ~2 s at 60 Hz and matches the per-client input buffer bound.
   */
  protected maxInputTickLead = 120;
  protected inputBuffers: Map<string, InputFrame[]> = new Map();
  protected inputBuffer: InputRingBuffer = new InputRingBuffer(2048);
  protected clientTickHistory: Map<string, number> = new Map();
  protected clientAcks = new Map<string, number>();
  protected newClients = new Set<string>();
  protected playerEntities = new Map<string, number>();
  protected ackTracker = new ClientAckTracker();
  protected gameSimulation: ISimulationEngine | null = null;
  protected world: World<TComponents, TEvents> | null = null;
  protected replicationStrategy?: ReplicationStrategy;
  protected allowedActions: string[] = [];

  /**
   * Helper getter providing typed access to room state fields.
   */
  protected get roomState(): (TState & BaseRoomState) | undefined {
    return this.state as (TState & BaseRoomState) | undefined;
  }

  /**
   * Abstract hook to initialize game simulation and ECS world.
   */
  protected abstract setupSimulation(options: unknown): Promise<{ world: World<TComponents, TEvents>; gameSimulation: ISimulationEngine } | void> | { world: World<TComponents, TEvents>; gameSimulation: ISimulationEngine } | void;

  /**
   * Abstract hook to spawn a player entity and return its entity ID or state representation.
   */
  protected abstract spawnPlayer(client: Client, validOptions: unknown): number | void;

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

    this.onMessage("sync_tick", (client: Client, data: SyncTickData) => {
      this.handleSyncTickMessage(client, data);
    });
  }

  protected handleInputMessage(client: Client, frame: unknown): void {
    // 1. Structural validation via Zod schema
    const parsedFrame = BaseInputFrameSchema.safeParse(frame);
    if (!parsedFrame.success) {
      console.warn(`[${this.constructor.name}] Malformed input frame from ${client.sessionId}`);
      return;
    }

    const rawFrame = parsedFrame.data as InputFrame;
    const currentServerTick = this.roomState?.serverTick ?? 0;

    // 2. Sanitize axes bounds FIRST (cap to [-1, 1]) so semantic validation sees
    //    the same clamped values that will be stored and simulated.
    const sanitizedAxes: Record<string, number> = {};
    if (rawFrame.axes) {
      const axisEntries = Object.entries(rawFrame.axes);
      if (axisEntries.length <= 16) {
        for (const [key, rawVal] of axisEntries) {
          const val = Number(rawVal);
          if (!isNaN(val) && isFinite(val)) {
            sanitizedAxes[key] = Math.max(-1, Math.min(1, val));
          }
        }
      }
    }

    // 3. Filter allowed actions BEFORE semantic validation so unknown/cheat
    //    actions are dropped rather than causing the whole frame to be rejected.
    const filteredActions = this.allowedActions.length > 0
      ? rawFrame.actions.filter(a => this.allowedActions.includes(a))
      : rawFrame.actions;

    // 4. Construct sanitized frame
    const protocolVer = typeof rawFrame.protocolVersion === "number" && !isNaN(rawFrame.protocolVersion) && rawFrame.protocolVersion > 0
      ? rawFrame.protocolVersion
      : 1;

    const sanitizedFrame: InputFrame = {
      protocolVersion: protocolVer,
      tick: rawFrame.tick,
      timestamp: (typeof rawFrame.timestamp === "number" && !isNaN(rawFrame.timestamp) && rawFrame.timestamp > 0)
        ? rawFrame.timestamp
        : Date.now(),
      actions: filteredActions,
      axes: sanitizedAxes
    };

    // 5. Semantic validation via InputValidator on the sanitized frame. Tick
    //    progression/leap checks are applied against the room's buffering window
    //    rather than the validator's stricter per-frame default.
    if (!InputValidator.validateFrame(sanitizedFrame, currentServerTick, this.maxInputTickLead)) {
      console.warn(`[${this.constructor.name}] Semantic validation failed for input from ${client.sessionId}`);
      return;
    }

    // 6. Store via InputRingBuffer (new canonical storage; capacity 2048)
    this.inputBuffer.set(sanitizedFrame);

    // 7. Also maintain per-client inputBuffers map for backward compatibility
    let clientBuffer = this.inputBuffers.get(client.sessionId);
    if (!clientBuffer) {
      clientBuffer = [];
      this.inputBuffers.set(client.sessionId, clientBuffer);
    }
    // Dedup: only push if tick is new for this client
    if (!clientBuffer.some(f => f.tick === sanitizedFrame.tick)) {
      clientBuffer.push(sanitizedFrame);
      // Keep buffer bounded (original limit was ~120, ring buffer is 2048)
      if (clientBuffer.length > 120) {
        clientBuffer.shift();
      }
    }

    // 8. Per-client tick deduplication using ring buffer + history
    const lastClientTick = this.clientTickHistory.get(client.sessionId) ?? -Infinity;
    if (rawFrame.tick <= lastClientTick) {
      return; // Duplicate or out-of-order tick from this client
    }
    this.clientTickHistory.set(client.sessionId, rawFrame.tick);

    // 9. Keep client tick history bounded (max 120 entries)
    if (this.clientTickHistory.size > 120) {
      const keys = Array.from(this.clientTickHistory.keys());
      for (let i = 0; i < this.clientTickHistory.size - 120; i++) {
        this.clientTickHistory.delete(keys[i]);
      }
    }
  }

  protected handleSyncTickMessage(client: Client, data: SyncTickData): void {
    const currentServerTick = this.roomState?.serverTick ?? 0;
    const protocolVersion = this.roomState?.protocolVersion ?? 1;

    if (data?.lastAckedVersion !== undefined) {
      this.clientAcks.set(client.sessionId, data.lastAckedVersion);
    }
    if (data?.sequence !== undefined) {
      this.ackTracker.recordAck(client.sessionId, data.sequence, currentServerTick);
    }

    client.send("sync_tick", {
      protocolVersion,
      serverTick: currentServerTick,
      timestamp: (typeof data?.timestamp === "number" && !isNaN(data.timestamp) && isFinite(data.timestamp) && data.timestamp > 0) ? data.timestamp : Date.now()
    });
  }

  onJoin(client: Client, options: unknown): void {
    const parsedOptions = BaseJoinOptionsSchema.safeParse(options);
    const validOptions = parsedOptions.success ? parsedOptions.data : {};

    this.inputBuffers.set(client.sessionId, []);
    this.newClients.add(client.sessionId);

    const entity = this.spawnPlayer(client, validOptions);
    if (typeof entity === "number") {
      this.playerEntities.set(client.sessionId, entity);
    }
  }

  async onLeave(client: Client, code: number): Promise<void> {
    // Freeze/clear active input buffer on disconnect so ghost inputs aren't applied during reconnection wait
    this.inputBuffers.set(client.sessionId, []);
    try {
      if (code === CloseCode.CONSENTED) {
        throw new Error("consented leave");
      }
      await this.allowReconnection(client, 10);
    } catch {
      this.cleanupClient(client);
    }
  }

  protected cleanupClient(client: Client): void {
    const entity = this.playerEntities.get(client.sessionId);
    this.despawnPlayer(client, entity);

    const state = this.roomState;
    if (state && 'players' in state && state.players) {
      state.players.delete(client.sessionId);
    }

    this.playerEntities.delete(client.sessionId);
    this.inputBuffers.delete(client.sessionId);
    this.clientAcks.delete(client.sessionId);
    this.newClients.delete(client.sessionId);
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
        const frame = buffer.find(f => f.tick === currentTick);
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
    if (this.replicationStrategy) {
      const currentTick = this.roomState?.serverTick ?? 0;
      this.replicationStrategy.replicate(this, this.clients, this.state, currentTick);
    }
  }

  protected cleanupProcessedInputs(): void {
    const currentTick = this.roomState?.serverTick;
    if (currentTick === undefined) return;

    // Per-client: keep frames with tick > current server tick
    this.inputBuffers.forEach((buffer, sessionId) => {
      this.inputBuffers.set(sessionId, buffer.filter(f => f.tick > currentTick));
    });
  }

  onDispose(): void {
    this.playerEntities.clear();
    this.inputBuffer.clear();
    this.inputBuffers.clear();
    this.clientAcks.clear();
    this.newClients.clear();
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
  }
}
