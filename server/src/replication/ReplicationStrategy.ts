import type { ReplicationClient, ReplicationRoomCore, ReplicationState } from "./ReplicationContracts";

export interface ReplicationResult {
  totalBytesSentThisTick: number;
  totalSerializationMs: number;
  totalEntitiesFiltered: number;
}

/**
 * Interface representing a network state replication strategy.
 *
 * @remarks
 * The room generic defaults to `ReplicationRoomCore` so a room can hold a
 * single `replicationStrategy?: ReplicationStrategy` field for strategies
 * with narrower room requirements (e.g. `ReplicationDeltaRoom`). The method
 * syntax declaration keeps method-parameter bivariance, which is what makes
 * `ReplicationStrategy<ReplicationDeltaRoom>` (and the other narrow forms)
 * assignable to this default shape. Do not convert `replicate` to property
 * syntax: under `strictFunctionTypes` that would break those assignments.
 * @public
 */
export interface ReplicationStrategy<TRoom extends ReplicationRoomCore = ReplicationRoomCore> {
  replicate(room: TRoom, clients: ReplicationClient[], state: ReplicationState, tick: number): ReplicationResult;
}
