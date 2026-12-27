import { z } from "zod";
import { WorldSnapshot } from "../snapshots/WorldSnapshot";

/**
 * Maximum number of actions allowed in a single InputFrame.
 * @public
 */
export const MAX_INPUT_ACTIONS = 16;
/**
 * Maximum character length allowed for an action key name.
 * @public
 */
export const MAX_ACTION_KEY_LENGTH = 32;
/**
 * Maximum character length allowed for an axis key name.
 * @public
 */
export const MAX_AXIS_KEY_LENGTH = 32;

/**
 * Represents a single tick of user input.
 * @public
 */
export const InputFrameSchema = z.object({
  /** Network protocol version. */
  protocolVersion: z.number().optional(),
  /** The simulation tick this input belongs to. */
  tick: z.number().int().nonnegative(),
  /** Wall-clock time when the input was captured. */
  timestamp: z.number().optional(),
  /** List of semantic actions active (e.g., "shoot", "thrust"). */
  actions: z.array(z.string().max(MAX_ACTION_KEY_LENGTH)).max(MAX_INPUT_ACTIONS),
  /** Continuous input values (e.g., joystick coordinates). */
  axes: z.record(z.string().max(MAX_AXIS_KEY_LENGTH), z.number())
});

/**
 * Type of a single tick of user input.
 * @public
 */
export type InputFrame = z.infer<typeof InputFrameSchema>;

/**
 * Interface representation of InputFrame for contract testing and documentation.
 * Mirrors the Zod schema structure.
 * @public
 */
export interface InputFrameInterface {
  /** Network protocol version. */
  protocolVersion?: number;
  /** The simulation tick this input belongs to. */
  tick: number;
  /** Wall-clock time when the input was captured. */
  timestamp?: number;
  /** List of semantic actions active (e.g., "shoot", "thrust"). */
  actions: string[];
  /** Continuous input values (e.g., joystick coordinates). */
  axes: Record<string, number>;
}

/**
 * Historical state of an entity used for reconciliation.
 * @public
 */
export interface PredictedState {
  /** The simulation tick for this state. */
  tick: number;
  /** Unique identifier of the entity. */
  entityId: string;
  /** Physical state at this tick. */
  state: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    angle?: number;
  };
  /** List of entity IDs active at this tick. */
  entities: string[];
}

/**
 * Captured visual state for interpolation.
 * @public
 */
export interface EntitySnapshot {
  /** The server or simulation tick this snapshot represents. */
  tick: number;
  /** World X position. */
  x: number;
  /** World Y position. */
  y: number;
  /** Rotation in radians. */
  angle?: number;
  /** Wall-clock time when the state was received or captured. */
  timestamp: number;
}

/**
 * Single tick frame payload stored within a session replay recording.
 *
 * @example
 * ```ts
 * const frame: ReplayFrame = {
 *   tick: 120,
 *   inputs: { player_1: [] },
 *   events: ["enemy:spawned"]
 * };
 * ```
 *
 * @public
 */
export interface ReplayFrame {
  /** Simulation tick number for this frame. */
  tick: number;
  /** Player inputs indexed by session/client ID. */
  inputs: Record<string, InputFrame[]>;
  /** Key events emitted during this frame. */
  events: string[];
}

/**
 * Complete recorded session replay archive data.
 *
 * @example
 * ```ts
 * const replay: ReplayData = {
 *   version: 1,
 *   roomId: "room_01",
 *   startTick: 0,
 *   endTick: 300,
 *   frames: []
 * };
 * ```
 *
 * @public
 */
export interface ReplayData {
  /** Replay schema version number. */
  version: number;
  /** Server room identifier. */
  roomId: string;
  /** Starting simulation tick. */
  startTick: number;
  /** Final ending simulation tick. */
  endTick: number;
  /** Chronological array of replay frames. */
  frames: ReplayFrame[];
}

/**
 * Full authoritative world snapshot payload sent from server to client.
 *
 * @example
 * ```ts
 * const fullPayload: FullSnapshotPayload = {
 *   kind: "full",
 *   serverTick: 250,
 *   fullWorldState: snapshot
 * };
 * ```
 *
 * @public
 */
export interface FullSnapshotPayload {
  /** Discriminator tag identifying payload as a full snapshot. */
  kind: "full";
  /** Authoritative server simulation tick. */
  serverTick: number;
  /** Complete serialized world state snapshot. */
  fullWorldState: WorldSnapshot;
  /** Optional local client session identifier. */
  localSessionId?: string;
}

/**
 * Delta world snapshot update payload sent from server to client.
 *
 * @example
 * ```ts
 * const deltaPayload: DeltaSnapshotPayload = {
 *   kind: "delta",
 *   tick: 251,
 *   delta: { tick: 251, entities: [1, 2] }
 * };
 * ```
 *
 * @public
 */
export interface DeltaSnapshotPayload {
  /** Discriminator tag identifying payload as a delta snapshot. */
  kind: "delta";
  /** Target simulation tick for this delta. */
  tick: number;
  /** Partial snapshot containing state mutations since previous baseline. */
  delta: Partial<WorldSnapshot>;
  /** Optional local client session identifier. */
  localSessionId?: string;
}

/**
 * Union type representing authoritative server network state update payloads.
 *
 * @public
 */
export type ServerUpdatePayload = FullSnapshotPayload | DeltaSnapshotPayload;

/**
 * Server→client replicated update envelope (delta and budget replication
 * modes, sent as the Colyseus `world_delta` message).
 *
 * @remarks
 * `sequence` is the monotonic per-session replication sequence this update
 * occupies in the server's emission order (see `ClientAckTracker`). The client
 * MUST acknowledge this exact sequence — never the world `stateVersion` — via
 * `SyncTickRequest.sequence`, so the server can build deltas against a baseline
 * the client confirmed receiving (ADR-013).
 *
 * @public
 */
export interface WorldDeltaMessage {
  /** Protocol version of this message (informational; validated from MP-05). */
  protocolVersion?: number;
  /** Authoritative simulation tick this update reflects. */
  tick: number;
  /** Monotonic per-session replication sequence for this update. */
  sequence: number;
  /** JSON-serialized {@link ServerUpdatePayload} (`kind: "full" | "delta"`). */
  delta: string;
}

/**
 * Client→server clock-sync + replication acknowledgment request (the Colyseus
 * `sync_tick` message).
 *
 * @remarks
 * `sequence` replaces the removed `lastAckedVersion` alias: it carries the last
 * replication sequence the client has applied, not a world state version. When
 * absent, the message is clock-sync-only (no ack).
 *
 * @public
 */
export interface SyncTickRequest {
  /** Client protocol version (informational; validated from MP-05). */
  protocolVersion?: number;
  /** Client wall-clock timestamp, echoed back for RTT estimation. */
  timestamp?: number;
  /** Last replication sequence applied by the client. Absent = no ack. */
  sequence?: number;
}

/**
 * Server→client clock-sync reply (the Colyseus `sync_tick` response sent by
 * `BaseRoom.handleSyncTickMessage`).
 *
 * @public
 */
export interface SyncTickResponse {
  /** Server protocol version. */
  protocolVersion?: number;
  /** Authoritative server simulation tick. */
  serverTick?: number;
  /** Client timestamp echoed back (or server `Date.now()` when absent/invalid). */
  timestamp?: number;
}
