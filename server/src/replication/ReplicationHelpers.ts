import { ReplicationResult } from "./ReplicationStrategy";
import type { WorldDeltaMessage } from "@arcadekernel/core";
import type {
  ReplicationClient,
  ReplicationDeltaRoom,
  ReplicationInterestEntity,
  ReplicationRoomCore,
  ReplicationState,
} from "./ReplicationContracts";
import { requireReplicationWorld } from "./ReplicationContracts";

export interface ReplicationClientContext {
  client: ReplicationClient;
  interestIds: Set<number>;
  isNew: boolean;
}

export interface CommonReplicationOptions {
  room: ReplicationRoomCore;
  clients: ReplicationClient[];
  state: ReplicationState;
  tick: number;
  getInterestIds: (client: ReplicationClient, interest: ReplicationInterestEntity[]) => Set<number>;
  serializeAndSend: (client: ReplicationClient, isNew: boolean, interestIds: Set<number>) => { serializationMs: number; bytesSent: number };
}

export function executeReplicationLoop(options: CommonReplicationOptions): ReplicationResult {
  const { room, clients, getInterestIds, serializeAndSend } = options;

  let totalBytesSentThisTick = 0;
  let totalSerializationMs = 0;
  let totalEntitiesFiltered = 0;
  const world = requireReplicationWorld(room);
  const totalEntitiesInWorld = world.entities.length;

  const detailedInterestMap = world.getResource<Map<string, ReplicationInterestEntity[]>>("DetailedInterestMap");

  clients.forEach((client: ReplicationClient) => {
    const isNew = room.newClients.has(client.sessionId);
    const interest = detailedInterestMap?.get(client.sessionId) || [];
    const interestIds = getInterestIds(client, interest);

    totalEntitiesFiltered += (totalEntitiesInWorld - interestIds.size);

    const { serializationMs, bytesSent } = serializeAndSend(client, isNew, interestIds);
    totalSerializationMs += serializationMs;
    totalBytesSentThisTick += bytesSent;

    if (isNew) {
      room.newClients.delete(client.sessionId);
    }
  });

  return {
    totalBytesSentThisTick,
    totalSerializationMs,
    totalEntitiesFiltered,
  };
}

export function sendDeltaState(
  room: ReplicationDeltaRoom,
  client: ReplicationClient,
  state: ReplicationState,
  tick: number,
  interestIds: Set<number>
): { serializationMs: number; bytesSent: number } {
  const serializationStart = Date.now();

  const sequence = room.ackTracker.nextSequence(client.sessionId);
  const baselineAck = room.ackTracker.getLastAckedSequence(client.sessionId);
  const idleTime = room.ackTracker.getIdleTime(client.sessionId);
  const forceFull = idleTime > 3000 || baselineAck === 0;

  const deltaPacket = room.deltaSystem.generateDelta(
    requireReplicationWorld(room),
    client.sessionId,
    sequence,
    baselineAck,
    interestIds,
    forceFull
  );

  const serialized = JSON.stringify(deltaPacket);
  const serializationMs = Date.now() - serializationStart;

  // MP-03 / ADR-013: the wire message carries the replication sequence so the
  // client can acknowledge the exact update it applied. The ack must reference
  // this sequence — never the world state version.
  client.send("world_delta", {
    protocolVersion: state.protocolVersion,
    tick: tick,
    sequence: sequence,
    delta: serialized,
  } satisfies WorldDeltaMessage);

  return { serializationMs, bytesSent: serialized.length };
}
