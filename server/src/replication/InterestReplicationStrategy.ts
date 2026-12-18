import { ReplicationStrategy, ReplicationResult } from "./ReplicationStrategy";
import { executeReplicationLoop } from "./ReplicationHelpers";
import type { ReplicationClient, ReplicationRoomCore, ReplicationState } from "./ReplicationContracts";
import { requireReplicationWorld } from "./ReplicationContracts";

export class InterestReplicationStrategy implements ReplicationStrategy<ReplicationRoomCore> {
  replicate(room: ReplicationRoomCore, clients: ReplicationClient[], state: ReplicationState, tick: number): ReplicationResult {
    return executeReplicationLoop({
      room,
      clients,
      state,
      tick,
      getInterestIds: (_client, interest) => new Set(interest.map((e) => parseInt(e.entityId))),
      serializeAndSend: (client, isNew, interestIds) => {
        const serializationStart = Date.now();

        const snapshot = requireReplicationWorld(room).snapshot();
        if (!isNew) {
          snapshot.entities = snapshot.entities.filter((id: number) => interestIds.has(id));
          // Interest replication transmits AoS snapshots (SoA snapshots are only
          // produced when the "UseSoASnapshots" world resource is set, which the
          // interest mode never enables). The isSoA guard keeps the AoS-only
          // filtering type-safe against the WorldSnapshot union.
          if (!snapshot.isSoA) {
            for (const type in snapshot.componentData) {
              for (const id in snapshot.componentData[type]) {
                if (!interestIds.has(parseInt(id))) {
                  delete snapshot.componentData[type][id];
                }
              }
            }
          }
        }

        const serialized = JSON.stringify(snapshot);
        const serializationMs = Date.now() - serializationStart;

        client.send("world_delta", {
          protocolVersion: state.protocolVersion,
          tick: tick,
          delta: serialized,
        });

        return { serializationMs, bytesSent: serialized.length };
      },
    });
  }
}
