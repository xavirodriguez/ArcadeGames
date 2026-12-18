import { ReplicationStrategy, ReplicationResult } from "./ReplicationStrategy";
import type { ReplicationClient, ReplicationRoomCore, ReplicationState } from "./ReplicationContracts";
import { requireReplicationWorld } from "./ReplicationContracts";

export class LegacyReplicationStrategy implements ReplicationStrategy<ReplicationRoomCore> {
  replicate(room: ReplicationRoomCore, clients: ReplicationClient[], state: ReplicationState, tick: number): ReplicationResult {
    const fullSerializationStart = Date.now();
    const snapshot = requireReplicationWorld(room).snapshot();
    const serialized = JSON.stringify(snapshot);
    const totalSerializationMs = Date.now() - fullSerializationStart;
    state.fullWorldState = serialized;
    const totalBytesSentThisTick = serialized.length;

    return {
      totalBytesSentThisTick,
      totalSerializationMs,
      totalEntitiesFiltered: 0,
    };
  }
}
