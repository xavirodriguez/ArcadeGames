import type {
  World,
  ComponentRegistry,
  EventRegistry,
} from "@arcadekernel/core";
import type {
  ClientAckTracker,
  NetworkDeltaSystem,
  NetworkBudgetManager,
} from "@arcadekernel/core/multiplayer";
import type { NetworkMetricsCollector } from "../metrics/NetworkMetrics";

/**
 * Canonical world surface replicated to clients.
 *
 * @remarks
 * This is intentionally the canonical `World` type from `@arcadekernel/core`
 * rather than a hand-rolled structural subset: `SnapshotSerializer.snapshot`
 * and `NetworkDeltaSystem.generateDelta` both take the concrete `World` class
 * as a parameter, so a minimal subset would force casts at those boundaries.
 * Every real room world (`World<TComponents, TEvents>` where
 * `TComponents extends ComponentRegistry`) is assignable to
 * `World<ComponentRegistry, EventRegistry>`; this is verified by assignment
 * in `ReplicationContracts.test.ts`, not by guessing.
 * @public
 */
export type ReplicationWorld = World<ComponentRegistry, EventRegistry>;

/**
 * Client surface used by replication strategies. Colyseus `Client` instances
 * satisfy this contract (its `send` accepts a string event name plus an
 * arbitrary payload).
 * @public
 */
export interface ReplicationClient {
  sessionId: string;
  send: (event: string, payload: unknown) => void;
}

/**
 * Structural subset of a `DetailedInterestMap` interest entry.
 *
 * @remarks
 * The producer (`InterestManagerSystem` in `@arcadekernel/core`) writes
 * `Map<string, Array<{ entityId: string; distance?: number }>>`; entity ids
 * are consumed via `parseInt(e.entityId)`, so `entityId` behaves like a
 * numeric string. `distance` is intentionally omitted: no strategy reads it.
 * @public
 */
export interface ReplicationInterestEntity {
  entityId: string;
}

/**
 * Minimal state view used by strategies.
 *
 * @remarks
 * `protocolVersion` is read by the delta payloads; `fullWorldState` is
 * written by `LegacyReplicationStrategy` and is a real Schema field of
 * `server/src/schema/GameState.ts` (`@type("string") fullWorldState: string`).
 * @public
 */
export interface ReplicationState {
  protocolVersion?: number;
  fullWorldState?: string;
}

/**
 * Room contract satisfied by every room that can run a replication strategy.
 * Structural, so test mocks and `BaseRoom` subclasses satisfy it. `world` is
 * nullable (a room without simulation setup); strategies must go through
 * {@link requireReplicationWorld} instead of assuming non-null.
 * @public
 */
export interface ReplicationRoomCore {
  world: ReplicationWorld | null;
  newClients: Set<string>;
}

/**
 * Room contract for delta-based strategies: needs the ack tracker and the
 * canonical `NetworkDeltaSystem` (whose `generateDelta(world: World<ComponentRegistry, EventRegistry>, ...)`
 * matches {@link ReplicationWorld} exactly).
 * @public
 */
export interface ReplicationDeltaRoom extends ReplicationRoomCore {
  ackTracker: ClientAckTracker;
  deltaSystem: NetworkDeltaSystem;
}

/**
 * Room contract for budget-limited strategies.
 * @public
 */
export interface ReplicationBudgetRoom extends ReplicationRoomCore {
  playerEntities: Map<string, number>;
  budgetManager: NetworkBudgetManager;
}

/**
 * Room contract for the binary strategy: adds compression metrics.
 * @public
 */
export interface ReplicationBinaryRoom extends ReplicationBudgetRoom {
  networkMetrics: NetworkMetricsCollector;
}

/**
 * Room contract for budget-limited strategies that send through the delta
 * path (`sendDeltaState`): combines the budget fields with the delta sender's
 * ack tracker and delta system. `BudgetReplicationStrategy` genuinely reads
 * all of them at runtime, so the composition is the honest call-site shape.
 * @public
 */
export interface ReplicationBudgetDeltaRoom extends ReplicationBudgetRoom, ReplicationDeltaRoom {}

/**
 * Typed narrowing helper for strategy code that touches `room.world`.
 * Throws a descriptive error instead of letting a null world surface as a
 * cryptic `TypeError` deep inside a strategy.
 * @public
 */
export function requireReplicationWorld(room: ReplicationRoomCore): ReplicationWorld {
  const world = room.world;
  if (!world) {
    throw new Error("[replication] Strategy invoked on a room without a simulation world");
  }
  return world;
}
