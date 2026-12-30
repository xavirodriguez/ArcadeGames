import { WorldSnapshot } from "../snapshots/WorldSnapshot";
import { CompactInputFrame } from "../input/InputFrame";

/**
 * Declares what level of snapshot restoration a {@link Simulation} supports.
 * - `"bootstrap-only"`: `snapshot()` captures initial seed/configuration only; mid-run seek/rollback is unsupported.
 * - `"full-checkpoint"`: `snapshot()` / `restore()` support arbitrary mid-run checkpoints and rollback.
 * @public
 */
export type SnapshotCapability = "bootstrap-only" | "full-checkpoint";

/**
 * Contract representing a pure, deterministic game simulation decoupled from presentation and platform layers.
 *
 * @remarks
 * A simulation's state evolution is a pure function of its initial state, seed, and sequence of input frames.
 * Generic parameters default to `WorldSnapshot` and `CompactInputFrame` so existing ECS games remain unchanged
 * while non-ECS or hybrid simulations can supply domain snapshot and input types without casts.
 *
 * @public
 */
export interface Simulation<
  TSnapshot = WorldSnapshot,
  TFrame = CompactInputFrame
> {
  /**
   * Declares whether `snapshot()`/`restore()` support full checkpoints or initial bootstrap only.
   * Defaults to `"full-checkpoint"` when omitted on legacy ECS simulations.
   */
  readonly snapshotMode?: SnapshotCapability;
  /**
   * The current fixed simulation tick counter.
   */
  readonly tick: number;

  /**
   * High-level state representation of the simulation.
   */
  readonly state: unknown;

  /**
   * Advances the simulation by exactly one fixed timestep tick using the provided input frame.
   *
   * @param input - Compact input frame containing action bitmasks and inputs for this tick.
   */
  step(input: TFrame): void;

  /**
   * Captures the current full state of the simulation as a serializable snapshot.
   *
   * @returns A serializable snapshot value.
   */
  snapshot(): TSnapshot;

  /**
   * Restores the simulation state from a previously captured snapshot.
   *
   * @param snapshot - The snapshot object to restore into the simulation.
   */
  restore(snapshot: TSnapshot): void;

  /**
   * Generates a deterministic hash string representing the exact state of the simulation.
   *
   * @returns Hexadecimal string representation of the state hash.
   */
  hash(): string;

  /**
   * Applies server state update payload to world entities and immediately flushes queued command buffer mutations.
   *
   * @param update - Server state payload containing entities or resources.
   */
  applyServerStateUpdate?(update: TSnapshot | { resources?: Record<string, unknown> }): void;
}
