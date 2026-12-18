import { ReplicationStrategy, ReplicationResult } from "./ReplicationStrategy";
import { executeReplicationLoop, sendDeltaState } from "./ReplicationHelpers";
import type { ReplicationClient, ReplicationDeltaRoom, ReplicationState } from "./ReplicationContracts";

export class DeltaReplicationStrategy implements ReplicationStrategy<ReplicationDeltaRoom> {
  replicate(room: ReplicationDeltaRoom, clients: ReplicationClient[], state: ReplicationState, tick: number): ReplicationResult {
    return executeReplicationLoop({
      room,
      clients,
      state,
      tick,
      getInterestIds: (_client, interest) => new Set(interest.map((e) => parseInt(e.entityId))),
      serializeAndSend: (client, _isNew, interestIds) => sendDeltaState(room, client, state, tick, interestIds),
    });
  }
}
