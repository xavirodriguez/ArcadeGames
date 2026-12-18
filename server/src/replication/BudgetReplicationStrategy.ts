import { ReplicationStrategy, ReplicationResult } from "./ReplicationStrategy";
import { executeReplicationLoop, sendDeltaState } from "./ReplicationHelpers";
import type { ReplicationBudgetDeltaRoom, ReplicationClient, ReplicationState } from "./ReplicationContracts";

export class BudgetReplicationStrategy implements ReplicationStrategy<ReplicationBudgetDeltaRoom> {
  replicate(room: ReplicationBudgetDeltaRoom, clients: ReplicationClient[], state: ReplicationState, tick: number): ReplicationResult {
    return executeReplicationLoop({
      room,
      clients,
      state,
      tick,
      getInterestIds: (client, interest) => {
        const selfEntityId = room.playerEntities.get(client.sessionId)?.toString();
        const prioritized = room.budgetManager.prioritize(client.sessionId, interest, selfEntityId);
        return new Set(prioritized.map((e) => parseInt(e.entityId)));
      },
      serializeAndSend: (client, _isNew, interestIds) => sendDeltaState(room, client, state, tick, interestIds),
    });
  }
}
