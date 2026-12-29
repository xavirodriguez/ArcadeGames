/**
 * @packageDocumentation
 * Multiplayer/replication systems backed by optional `msgpackr` serialization.
 *
 * Kept outside `@arcadekernel/core` root and `@arcadekernel/core/simulation` so
 * offline / React Native / Hermes consumers never need a `msgpackr` shim.
 */
export {
  ReplicationStateTracker,
  ClientAckTracker,
  NetworkDeltaSystem,
  MAX_ENTITIES_PER_TICK,
  NetworkBudgetManager,
  BinaryCompression,
  InterestManagerSystem
} from "./network/MultiplayerSystems";
