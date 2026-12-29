/**
 * React hook for managing multiplayer connectivity and state synchronization.
 *
 * This hook encapsulates the complexity of connecting to Colyseus rooms,
 * handling server messages, and notifying the React component tree of state updates.
 *
 * The network message boundaries (`sync_tick`, `world_delta`, `world_delta_bin`)
 * are validated from `unknown` with the exported type guards below, and the
 * player-input contract is the explicit {@link MultiplayerInput} interface.
 * The message handlers are extracted into factory functions with injected
 * dependencies so they can be unit-tested without a React renderer (this repo
 * has neither @testing-library nor react-test-renderer installed).
 *
 * @packageDocumentation
 */

import { useEffect, useState, useRef, useCallback } from "react";
import { ColyseusTransport } from "@arcadekernel/network-colyseus";
import type { Room } from "@colyseus/sdk";
import { type InputFrame, type ServerUpdatePayload, type WorldDeltaMessage, type SyncTickRequest, type SyncTickResponse } from "@arcadekernel/core";
import { BinaryCompression } from "@arcadekernel/core/multiplayer";

// MP-03 / ADR-013: the replication wire contracts live in @arcadekernel/core so
// server and client share one definition. The `sequence` field (replication
// ack) replaces the removed `lastAckedVersion` world-version alias.
export type { WorldDeltaMessage, SyncTickRequest, SyncTickResponse } from "@arcadekernel/core";

/**
 * Fields this hook reads from an unpacked `world_delta_bin` packet. The packet
 * itself is a packed SoA world snapshot (`BinaryCompression.pack`); `tick` and
 * `stateVersion` are optional metadata the hook defensively reads when present.
 */
export interface BinaryWorldDelta {
  /** Target simulation tick, when present in the packet. */
  tick?: number;
  /** World state version used for delta acknowledgment, when present. */
  stateVersion?: number;
}

/**
 * Parsed `world_delta` JSON payload: an arbitrary record whose optional
 * `stateVersion` metadata (when present) must be numeric to be honored.
 */
export interface ParsedWorldDelta {
  /** World state version used for delta acknowledgment. */
  stateVersion?: number;
  [key: string]: unknown;
}

/**
 * Persistent local input accumulation state: discrete semantic actions plus
 * continuous axis values, merged across `sendInput` calls.
 */
export interface PersistentInputState {
  /** Discrete actions currently held (e.g. "thrust", "shoot"). */
  actions: Set<string>;
  /** Continuous axis values (e.g. "thrust", "rotate_left", "moveX"). */
  axes: Record<string, number>;
}

/**
 * Public player-input contract accepted by {@link useMultiplayer}'s `sendInput`.
 *
 * Legacy flat fields (`thrust`, `rotateLeft`, `rotateRight`, `rotationAmount`,
 * `shoot`, `hyperspace`, `moveLeft`, `moveRight`) are converted into the
 * persistent action/axis structure; generic `actions`/`axes` are merged on top.
 */
export interface MultiplayerInput {
  /** Legacy: ship thrust flag. */
  thrust?: boolean;
  /** Legacy: rotate left flag. */
  rotateLeft?: boolean;
  /** Legacy: rotate right flag. */
  rotateRight?: boolean;
  /** Legacy: relative rotation amount (analog stick), written to `axes.rotate_x`. */
  rotationAmount?: number;
  /** Legacy: fire flag (discrete; cleared after each send). */
  shoot?: boolean;
  /** Legacy: hyperspace flag (discrete; cleared after each send). */
  hyperspace?: boolean;
  /** Legacy: move left flag (mirrored into `axes.moveX` with persistent fallback). */
  moveLeft?: boolean;
  /** Legacy: move right flag (mirrored into `axes.moveX` with persistent fallback). */
  moveRight?: boolean;
  /** Generic: extra semantic actions to add this frame. */
  actions?: Iterable<string>;
  /** Generic: axis overrides merged on top of the legacy-derived axes. */
  axes?: Readonly<Record<string, number>>;
}

/**
 * What the hook stores as `serverState`. Covers all four write paths: the
 * initial Colyseus room state, the `onStateChange` spread, JSON delta messages,
 * and unpacked binary delta packets.
 */
export type MultiplayerServerUpdate = ServerUpdatePayload | Record<string, unknown> | null;

/**
 * Minimal room surface the delta handlers need to send version acknowledgments.
 * A plain Colyseus `Room` satisfies it structurally; tests can provide a fake
 * without satisfying the full `Room` class surface.
 */
export interface DeltaAckSender {
  send(messageType: string | number, payload?: unknown): void;
}

/** Refs consumed by the `sync_tick` clock-sync handler. */
export interface SyncTickHandlerRefs {
  localTickRef: { current: number };
  serverTickRef: { current: number };
}

/** Dependencies consumed by the JSON `world_delta` handler. */
export interface WorldDeltaHandlerDeps {
  lastProcessedTickRef: { current: number };
  /** Last replication sequence applied; piggybacked on periodic sync_tick acks (MP-03). */
  lastAckedSequenceRef: { current: number };
  setServerState: (update: MultiplayerServerUpdate) => void;
  ackSender: DeltaAckSender;
}

/**
 * Dependencies consumed by the binary `world_delta_bin` handler.
 *
 * @remarks
 * No ack sender: binary mode is a filtered full-snapshot delivery without a
 * delivery-confirmation contract (MP-03 / ADR-013, decision D1).
 */
export interface WorldDeltaBinHandlerDeps {
  lastProcessedTickRef: { current: number };
  serverTickRef: { current: number };
  setServerState: (update: MultiplayerServerUpdate) => void;
}

/**
 * Boundary guard for `sync_tick` payloads. Lenient by design: any non-null
 * object passes, and the handler keeps its per-field sanitization for
 * valid-but-odd values (missing/NaN/negative fields fall back to the
 * documented defaults). Non-object payloads (including `null`) are rejected —
 * previously they would have run the fallback path and still advanced the
 * local tick estimate.
 */
export function isSyncTickMessage(value: unknown): value is SyncTickResponse {
  return typeof value === "object" && value !== null;
}

/**
 * Boundary guard for `world_delta` messages: `tick` must be a finite number,
 * `delta` a string, and `sequence` a nonnegative integer (MP-03: the
 * replication sequence is required — there is no state-version fallback).
 * Previously the handler read `data.tick` unvalidated (a non-finite tick such
 * as `NaN` would slip past the stale-tick comparison).
 */
export function isWorldDeltaMessage(value: unknown): value is WorldDeltaMessage {
  if (typeof value !== "object" || value === null) return false;
  if (!("tick" in value) || !("delta" in value) || !("sequence" in value)) return false;
  const { tick, delta, sequence } = value;
  return typeof tick === "number" && isFinite(tick) && typeof delta === "string"
    && typeof sequence === "number" && Number.isInteger(sequence) && sequence >= 0;
}

/**
 * Boundary guard for unpacked `world_delta_bin` packets: `tick`/`stateVersion`
 * are optional but must be numbers when present. Non-numeric values (e.g. a
 * string tick) now cause the packet to be skipped instead of being compared
 * against the processed-tick watermark with JavaScript coercion.
 */
export function isBinaryWorldDelta(value: unknown): value is BinaryWorldDelta {
  if (typeof value !== "object" || value === null) return false;
  if ("tick" in value) {
    const { tick } = value;
    if (tick !== undefined && typeof tick !== "number") return false;
  }
  if ("stateVersion" in value) {
    const { stateVersion } = value;
    if (stateVersion !== undefined && typeof stateVersion !== "number") return false;
  }
  return true;
}

/**
 * Boundary guard for the `JSON.parse` result of a `world_delta` payload: the
 * parsed value must be a non-null object (a record), and its `stateVersion`
 * metadata — when present — must be numeric. Previously the handler read
 * `deltaObj.stateVersion` unvalidated: non-numeric versions were written into
 * the ack ref and non-object parses (e.g. `"42"`, `"null"`) were stored as
 * deltas or threw a `TypeError` that surfaced as a parse-failure log.
 */
export function isParsedWorldDelta(value: unknown): value is ParsedWorldDelta {
  if (typeof value !== "object" || value === null) return false;
  if (!("stateVersion" in value)) return true;
  const { stateVersion } = value;
  return typeof stateVersion === "number";
}

/**
 * Narrows a hook `serverState` value to a typed {@link ServerUpdatePayload}
 * (`kind: "full" | "delta"`). Consumers whose game only accepts
 * `ServerUpdatePayload` (e.g. pong) use this guard at the call site instead of
 * passing the whole union or casting.
 */
export function isServerUpdatePayload(
  value: MultiplayerServerUpdate
): value is ServerUpdatePayload {
  if (typeof value !== "object" || value === null) return false;
  const kind: unknown = value.kind;
  return kind === "full" || kind === "delta";
}

/**
 * Narrows a hook `serverState` value to a plain record (Colyseus room state
 * spreads and JSON/binary delta updates). Consumers whose game accepts
 * `Record<string, unknown>` (e.g. flappybird) use this guard at the call site.
 */
export function isServerRecordState(
  value: MultiplayerServerUpdate
): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/**
 * Applies a player input snapshot to persistent local input state.
 *
 * Converts the legacy flat fields (thrust, rotateLeft/rotateRight,
 * rotationAmount, moveLeft/moveRight) into the generic action Set + axes Record
 * structure, then merges generic `actions`/`axes` overrides on top. Pure: no
 * network, tick, or buffer semantics — those stay in `sendInput`.
 */
export function applyMultiplayerInput(persistent: PersistentInputState, input: MultiplayerInput): void {
  // Convert legacy flat input fields into the generic Set and Record structure
  if (input.thrust !== undefined) {
    if (input.thrust) {
      persistent.actions.add("thrust");
      persistent.axes["thrust"] = 1;
    } else {
      persistent.actions.delete("thrust");
      persistent.axes["thrust"] = 0;
    }
  }
  if (input.rotateLeft !== undefined) {
    if (input.rotateLeft) {
      persistent.actions.add("rotateLeft");
      persistent.axes["rotate_left"] = 1;
    } else {
      persistent.actions.delete("rotateLeft");
      persistent.axes["rotate_left"] = 0;
    }
  }
  if (input.rotateRight !== undefined) {
    if (input.rotateRight) {
      persistent.actions.add("rotateRight");
      persistent.axes["rotate_right"] = 1;
    } else {
      persistent.actions.delete("rotateRight");
      persistent.axes["rotate_right"] = 0;
    }
  }
  if (input.rotationAmount !== undefined) {
    persistent.axes["rotate_x"] = input.rotationAmount;
  }
  if (input.shoot !== undefined) {
    if (input.shoot) {
      persistent.actions.add("shoot");
    } else {
      persistent.actions.delete("shoot");
    }
  }
  if (input.hyperspace !== undefined) {
    if (input.hyperspace) {
      persistent.actions.add("hyperspace");
    } else {
      persistent.actions.delete("hyperspace");
    }
  }

  if (input.moveLeft !== undefined || input.moveRight !== undefined) {
    const ml = input.moveLeft !== undefined ? input.moveLeft : persistent.axes["moveX"] === -1;
    const mr = input.moveRight !== undefined ? input.moveRight : persistent.axes["moveX"] === 1;
    let moveX = 0;
    if (ml) moveX -= 1;
    if (mr) moveX += 1;
    persistent.axes["moveX"] = moveX;
  }

  // Also support direct generic actions and axes parameters
  if (input.actions) {
    for (const action of input.actions) {
      persistent.actions.add(action);
    }
  }
  if (input.axes) {
    for (const [key, val] of Object.entries(input.axes)) {
      persistent.axes[key] = val;
    }
  }
}

/**
 * **Clock Synchronization & Latency Estimation.**
 *
 * Calculates the Round Trip Time (RTT) to align the local simulation tick with
 * the server. The client maintains a "lead" (temporal offset) relative to the
 * server to ensure that its input frames arrive at the backend BEFORE the
 * server attempts to process that tick.
 *
 * ### Synchronization Formula:
 * `Local Tick = Server Tick + (RTT / 2 / FrameDuration) + TICK_BUFFER`
 *
 * - **RTT / 2**: Estimated one-way latency (ms).
 * - **FrameDuration**: 16.66ms for 60 FPS target.
 * - **TICK_BUFFER**: Safety margin (2 frames) to absorb network jitter.
 *
 * The RTT is sanitized against negative values, NaN, or extreme clock-skew
 * spikes (fallback: 50ms), and the local tick never jumps backwards when
 * packets arrive out of order.
 */
export function createSyncTickHandler(refs: SyncTickHandlerRefs): (data: unknown) => void {
  return (data: unknown): void => {
    if (!isSyncTickMessage(data)) return;
    const now = Date.now();
    const rawRtt = now - (data.timestamp ?? now);
    // Sanitize RTT against negative values, NaN, or extreme clock skew spikes
    const rtt = (!isNaN(rawRtt) && isFinite(rawRtt) && rawRtt >= 0 && rawRtt <= 10000) ? rawRtt : 50;

    // 16.66ms is the duration of a 60fps frame.
    const FRAME_DURATION = 16.66;
    // Buffer of 2 frames to account for jitter.
    const TICK_BUFFER = 2;

    const validServerTick = typeof data.serverTick === "number" && !isNaN(data.serverTick) && isFinite(data.serverTick) && data.serverTick >= 0
      ? data.serverTick
      : refs.serverTickRef.current;
    const targetLocalTick = validServerTick + Math.ceil((rtt / 2) / FRAME_DURATION) + TICK_BUFFER;

    // Prevent local tick from jumping backwards if packets arrive out of order
    refs.localTickRef.current = Math.max(refs.localTickRef.current, targetLocalTick);
    if (process.env.NODE_ENV !== "production") {
      console.log(`Synced tick: server=${validServerTick}, local=${refs.localTickRef.current}, rtt=${rtt}`);
    }
  };
}

/**
 * Builds a clock-sync + piggybacked replication ack request (MP-03 / ADR-013).
 *
 * @remarks
 * Carries the last applied replication sequence so the server can recover from
 * lost delta acks even when no new `world_delta` arrives. Sent on join and on
 * the periodic clock-sync path.
 */
export function buildSyncTickRequest(lastAckedSequence: number): SyncTickRequest {
  return {
    protocolVersion: 1,
    timestamp: Date.now(),
    sequence: lastAckedSequence
  };
}

/**
 * Handles JSON-based delta state updates (`world_delta`).
 *
 * @remarks
 * Ack-on-apply (MP-03 / ADR-013): after the update is applied, the handler
 * acknowledges the message's exact replication `sequence` — never a world
 * state version. Stale ticks (`tick <= lastProcessedTick`) are skipped before
 * any parsing and are NOT acked: only applied state is confirmed.
 */
export function createWorldDeltaHandler(deps: WorldDeltaHandlerDeps): (data: unknown) => void {
  return (data: unknown): void => {
    if (!isWorldDeltaMessage(data)) return;
    if (data.tick <= deps.lastProcessedTickRef.current) return;
    try {
      const parsed: unknown = JSON.parse(data.delta);
      if (!isParsedWorldDelta(parsed)) return;
      // Forward parsed delta to avoid double parsing in the game
      deps.setServerState({ delta: parsed, tick: data.tick });

      // Keep the acked sequence monotonic; out-of-order deliveries may ack a
      // lower sequence, which the server ignores as regressive.
      if (data.sequence > deps.lastAckedSequenceRef.current) {
        deps.lastAckedSequenceRef.current = data.sequence;
      }
      deps.ackSender.send("sync_tick", {
        timestamp: Date.now(),
        sequence: data.sequence
      });
    } catch (e) {
      console.error("[useMultiplayer] Failed to parse world_delta:", e);
    }
  };
}

/**
 * Handles binary delta updates (`world_delta_bin`). The packet is a packed SoA
 * world snapshot; this hook defensively reads the optional `tick`/`stateVersion`
 * metadata when present. Non-binary payloads are skipped before unpacking.
 *
 * @remarks
 * No acknowledgment path (MP-03 / ADR-013): binary mode is a filtered
 * full-snapshot delivery without a delivery-confirmation contract.
 */
export function createWorldDeltaBinHandler(deps: WorldDeltaBinHandlerDeps): (data: unknown) => void {
  return (data: unknown): void => {
    if (!(data instanceof Uint8Array) && !(data instanceof ArrayBuffer)) return;
    try {
      const unpacked: unknown = BinaryCompression.unpack(data);
      if (!isBinaryWorldDelta(unpacked)) return;
      if (unpacked.tick !== undefined && unpacked.tick <= deps.lastProcessedTickRef.current) return;

      deps.setServerState({ delta: unpacked, tick: unpacked.tick || deps.serverTickRef.current });
    } catch (e) {
      console.error("[useMultiplayer] Failed to unpack binary delta:", e);
    }
  };
}

/**
 * Manages the network lifecycle for a game session.
 *
 * @param roomName - The name of the game room to join.
 * @param playerName - Display name for the player.
 * @param active - If false, the hook will disconnect and cleanup.
 */
export function useMultiplayer(roomName: string, playerName: string, active: boolean) {
  const [room, setRoom] = useState<Room | null>(null);
  const [connected, setConnected] = useState(false);
  const [serverState, setServerState] = useState<MultiplayerServerUpdate>(null);
  const cancelledRef = useRef(false);

  const localTickRef = useRef(0);
  const serverTickRef = useRef(0);
  const lastProcessedTickRef = useRef(0);
  const lastAckedSequenceRef = useRef(0);
  const inputBufferRef = useRef<InputFrame[]>([]);

  const persistentInputRef = useRef<PersistentInputState>({
    actions: new Set(),
    axes: {},
  });

  useEffect(() => {
    if (!active || !playerName) return;

    cancelledRef.current = false;
    const connection = new ColyseusTransport(roomName, { name: playerName });

    async function setup() {
      try {
        const endpoint = process.env.EXPO_PUBLIC_COLYSEUS_URL ?? "ws://127.0.0.1:2567";
        await connection.connect(endpoint);
        const joinedRoom = connection.getRoom();
        if (cancelledRef.current) {
          connection.disconnect();
          return;
        }

        if (!joinedRoom) return;

        setRoom(joinedRoom);
        setConnected(true);
        setServerState(joinedRoom.state);

        // Colyseus `State` is opaque for a plain Room; extract the tick fields
        // via typeof checks instead of re-annotating the callback parameter.
        joinedRoom.onStateChange((state) => {
          setServerState({ ...state }); // Spread ensures React re-renders even if object reference is reused
          const rawServerTick: unknown = state.serverTick;
          const rawLastProcessedTick: unknown = state.lastProcessedTick;
          const serverTick = typeof rawServerTick === "number" ? rawServerTick : undefined;
          const lastProcessedTick = typeof rawLastProcessedTick === "number" ? rawLastProcessedTick : undefined;
          if (serverTick) {
            serverTickRef.current = serverTick;
          }
          if (lastProcessedTick) {
            lastProcessedTickRef.current = lastProcessedTick;
            // Clear old inputs from buffer
            inputBufferRef.current = inputBufferRef.current.filter(f => f.tick > lastProcessedTick);
          }
        });

        joinedRoom.onMessage("sync_tick", createSyncTickHandler({ localTickRef, serverTickRef }));

        joinedRoom.onMessage("world_delta", createWorldDeltaHandler({
          lastProcessedTickRef,
          lastAckedSequenceRef,
          setServerState,
          ackSender: joinedRoom,
        }));

        joinedRoom.onMessage("world_delta_bin", createWorldDeltaBinHandler({
          lastProcessedTickRef,
          serverTickRef,
          setServerState,
        }));

        joinedRoom.send("sync_tick", buildSyncTickRequest(lastAckedSequenceRef.current));

        joinedRoom.onLeave((_code: number) => {
          setConnected(false);
          setRoom(null);
        });

      } catch (e) {
        console.error("Failed to connect to multiplayer room:", e);
      }
    }

    setup();

    return () => {
      cancelledRef.current = true;
      connection.disconnect();
      setConnected(false);
      setRoom(null);
    };
  }, [roomName, playerName, active]);

  const sendInput = useCallback((input: MultiplayerInput): InputFrame | null => {
    if (!room || !connected) return null;

    // Convert legacy flat input fields into the generic Set and Record structure
    applyMultiplayerInput(persistentInputRef.current, input);

    if (localTickRef.current % 10 === 0) {
        // Piggybacked replication ack: carries the last applied sequence so the
        // server recovers from lost delta acks (MP-03 / ADR-013).
        room.send("sync_tick", buildSyncTickRequest(lastAckedSequenceRef.current));
    }

    const rawLocalTick = localTickRef.current;
    const currentServerTick = serverTickRef.current;
    const fallbackTick = (typeof currentServerTick === "number" && !isNaN(currentServerTick) && isFinite(currentServerTick) && currentServerTick >= 0)
      ? currentServerTick
      : 0;

    const sanitizedLocalTick = (typeof rawLocalTick === "number" && !isNaN(rawLocalTick) && isFinite(rawLocalTick) && rawLocalTick >= 0)
      ? Math.floor(rawLocalTick)
      : fallbackTick;

    localTickRef.current = sanitizedLocalTick + 1;
    const merged = persistentInputRef.current;

    const frame: InputFrame = {
        protocolVersion: 1,
        tick: localTickRef.current,
        timestamp: Date.now(),
        actions: Array.from(merged.actions),
        axes: { ...merged.axes }
    };

    room.send("input", frame);
    inputBufferRef.current.push(frame);
    if (inputBufferRef.current.length > 120) inputBufferRef.current.shift();

    // Clear discrete/accumulated actions after sending
    persistentInputRef.current.actions.delete("shoot");
    persistentInputRef.current.actions.delete("hyperspace");

    return frame;
  }, [room, connected]);

  return {
    room,
    connected,
    serverState,
    sendInput,
    localTickRef,
    inputBufferRef,
    lastProcessedTickRef
  };
}