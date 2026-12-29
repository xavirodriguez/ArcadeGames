import { World, TransformComponent } from "@arcadekernel/core";
import { ClientAckTracker, ReplicationStateTracker, NetworkDeltaSystem, NetworkBudgetManager, InterestManagerSystem } from "@arcadekernel/core/multiplayer";
import { Schema } from "@colyseus/schema";
import { type Client } from "@colyseus/core";
import { BaseRoom } from "../../BaseRoom";
import { NetworkMetricsCollector } from "../../metrics/NetworkMetrics";
import {
  ReplicationWorld,
  ReplicationClient,
  ReplicationState,
  ReplicationRoomCore,
  ReplicationDeltaRoom,
  ReplicationBudgetRoom,
  ReplicationBinaryRoom,
  ReplicationBudgetDeltaRoom,
  requireReplicationWorld,
} from "../ReplicationContracts";
import { ReplicationStrategy } from "../ReplicationStrategy";
import { LegacyReplicationStrategy } from "../LegacyReplicationStrategy";
import { InterestReplicationStrategy } from "../InterestReplicationStrategy";
import { DeltaReplicationStrategy } from "../DeltaReplicationStrategy";
import { BudgetReplicationStrategy } from "../BudgetReplicationStrategy";
import { BinaryReplicationStrategy } from "../BinaryReplicationStrategy";

const TICK = 42;

interface MockShipComponent {
  type: "Ship";
  sessionId: string;
}

interface MockAsteroidComponent {
  type: "Asteroid";
  size: string;
}

interface MockHealthComponent {
  type: "Health";
  current: number;
  max: number;
}

function makeTransform(x: number, y: number): TransformComponent {
  return {
    type: "Transform",
    x, y,
    rotation: 0, scaleX: 1, scaleY: 1,
    worldX: x, worldY: y, worldRotation: 0, worldScaleX: 1, worldScaleY: 1,
    dirty: false
  };
}

/**
 * World fixture shared by the strategy tests:
 * - P1: player ship (sessionId "client-1") + Transform  -> in every interest set
 * - A:  asteroid + Transform                            -> in every interest set
 * - M:  health marker WITHOUT Transform                 -> NOT in any interest set
 * - P2: player ship (sessionId "client-2") + Transform  -> in every interest set
 *
 * `InterestManagerSystem` fills the "DetailedInterestMap" resource: both
 * clients see P1, A and P2; the Transform-less marker M is never interesting,
 * which is what existing-client filtering must drop.
 */
function makeInterestWorld(): {
  world: World;
  playerEntity: number;
  asteroidEntity: number;
  markerEntity: number;
  secondPlayerEntity: number;
} {
  const world = new World();
  const interestSystem = new InterestManagerSystem();
  interestSystem.onRegister(world);

  const playerEntity = world.createEntity();
  world.addComponent(playerEntity, { type: "Ship", sessionId: "client-1" } as MockShipComponent);
  world.addComponent(playerEntity, makeTransform(0, 0));

  const asteroidEntity = world.createEntity();
  world.addComponent(asteroidEntity, { type: "Asteroid", size: "large" } as MockAsteroidComponent);
  world.addComponent(asteroidEntity, makeTransform(100, 0));

  const markerEntity = world.createEntity();
  world.addComponent(markerEntity, { type: "Health", current: 50, max: 100 } as MockHealthComponent);

  const secondPlayerEntity = world.createEntity();
  world.addComponent(secondPlayerEntity, { type: "Ship", sessionId: "client-2" } as MockShipComponent);
  world.addComponent(secondPlayerEntity, makeTransform(50, 0));

  interestSystem.update(world, 0.016);

  return { world, playerEntity, asteroidEntity, markerEntity, secondPlayerEntity };
}

/** Shared replication internals; `world` + `newClients` complete the room per strategy. */
function makeRoomInternals(playerEntity: number, secondPlayerEntity: number) {
  return {
    ackTracker: new ClientAckTracker(),
    deltaSystem: new NetworkDeltaSystem(new ReplicationStateTracker()),
    playerEntities: new Map([
      ["client-1", playerEntity],
      ["client-2", secondPlayerEntity],
    ]),
    budgetManager: new NetworkBudgetManager(),
  };
}

function makeMockClient(sessionId: string) {
  return { sessionId, send: jest.fn() };
}

describe("ReplicationContracts", () => {
  let metricsCollector: NetworkMetricsCollector | null = null;

  afterEach(() => {
    metricsCollector?.destroy();
    metricsCollector = null;
  });

  describe("strategy replication surface", () => {
    it("LegacyReplicationStrategy writes fullWorldState, sends nothing, and filters nothing", () => {
      const { world } = makeInterestWorld();
      const room: ReplicationRoomCore = { world, newClients: new Set(["client-1"]) };
      const state: ReplicationState = { protocolVersion: 1 };
      const client = makeMockClient("client-1");

      const res = new LegacyReplicationStrategy().replicate(room, [client], state, TICK);

      expect(client.send).not.toHaveBeenCalled();
      expect(state.fullWorldState).toBeDefined();
      expect(res.totalBytesSentThisTick).toBe(state.fullWorldState?.length ?? -1);
      expect(res.totalBytesSentThisTick).toBeGreaterThan(0);
      expect(res.totalSerializationMs).toBeGreaterThanOrEqual(0);
      expect(res.totalEntitiesFiltered).toBe(0);
      // Legacy does not consume the newClients set.
      expect(room.newClients.has("client-1")).toBe(true);
    });

    it("InterestReplicationStrategy sends world_delta for new and existing clients and drops newClients after first replication", () => {
      const { world, playerEntity, asteroidEntity, markerEntity, secondPlayerEntity } = makeInterestWorld();
      const room: ReplicationRoomCore = { world, newClients: new Set(["client-1"]) };
      const state: ReplicationState = { protocolVersion: 1 };
      const newClient = makeMockClient("client-1");
      const existingClient = makeMockClient("client-2");

      const res = new InterestReplicationStrategy().replicate(room, [newClient, existingClient], state, TICK);

      expect(newClient.send).toHaveBeenCalledTimes(1);
      expect(existingClient.send).toHaveBeenCalledTimes(1);
      expect(newClient.send).toHaveBeenCalledWith("world_delta", expect.objectContaining({
        protocolVersion: 1,
        tick: TICK,
        delta: expect.any(String),
      }));
      expect(existingClient.send).toHaveBeenCalledWith("world_delta", expect.objectContaining({
        protocolVersion: 1,
        tick: TICK,
        delta: expect.any(String),
      }));

      // New client receives the unfiltered snapshot; existing client is filtered
      // to its interest set (the Transform-less marker drops out).
      const newClientDelta = JSON.parse(newClient.send.mock.calls[0][1].delta);
      expect(newClientDelta).toEqual(expect.objectContaining({
        entities: [playerEntity, asteroidEntity, markerEntity, secondPlayerEntity],
      }));
      const existingClientDelta = JSON.parse(existingClient.send.mock.calls[0][1].delta);
      expect(existingClientDelta).toEqual(expect.objectContaining({
        entities: [playerEntity, asteroidEntity, secondPlayerEntity],
      }));

      // totalEntitiesFiltered = (4 - 3) for client-1 + (4 - 3) for client-2 = 2.
      expect(res.totalEntitiesFiltered).toBe(2);
      expect(res.totalBytesSentThisTick).toBeGreaterThan(0);
      expect(res.totalSerializationMs).toBeGreaterThanOrEqual(0);

      // New clients are consumed after the first replication.
      expect(room.newClients.has("client-1")).toBe(false);
      expect(room.newClients.size).toBe(0);
    });

    it("DeltaReplicationStrategy sends world_delta (full snapshot for unseen sessions) and consumes newClients", () => {
      const { world, playerEntity, secondPlayerEntity } = makeInterestWorld();
      const room: ReplicationDeltaRoom = {
        world,
        newClients: new Set(["client-1"]),
        ...makeRoomInternals(playerEntity, secondPlayerEntity),
      };
      const state: ReplicationState = { protocolVersion: 1 };
      const newClient = makeMockClient("client-1");
      const existingClient = makeMockClient("client-2");

      const res = new DeltaReplicationStrategy().replicate(room, [newClient, existingClient], state, TICK);

      expect(newClient.send).toHaveBeenCalledTimes(1);
      expect(existingClient.send).toHaveBeenCalledTimes(1);
      expect(newClient.send).toHaveBeenCalledWith("world_delta", expect.objectContaining({
        protocolVersion: 1,
        tick: TICK,
        delta: expect.any(String),
      }));
      expect(existingClient.send).toHaveBeenCalledWith("world_delta", expect.objectContaining({
        protocolVersion: 1,
        tick: TICK,
        delta: expect.any(String),
      }));

      // Unseen sessions have no acked baseline, so the delta system forces a full payload.
      const newClientPayload = JSON.parse(newClient.send.mock.calls[0][1].delta);
      expect(newClientPayload).toEqual(expect.objectContaining({ kind: "full" }));

      // Both clients have 3-of-4 entities interesting: (4 - 3) + (4 - 3) = 2.
      expect(res.totalEntitiesFiltered).toBe(2);
      expect(res.totalBytesSentThisTick).toBeGreaterThan(0);
      expect(res.totalSerializationMs).toBeGreaterThanOrEqual(0);
      expect(room.newClients.has("client-1")).toBe(false);
    });

    it("BudgetReplicationStrategy sends world_delta through the delta path and consumes newClients", () => {
      const { world, playerEntity, secondPlayerEntity } = makeInterestWorld();
      const room: ReplicationBudgetDeltaRoom = {
        world,
        newClients: new Set(["client-1"]),
        ...makeRoomInternals(playerEntity, secondPlayerEntity),
      };
      const state: ReplicationState = { protocolVersion: 1 };
      const newClient = makeMockClient("client-1");
      const existingClient = makeMockClient("client-2");

      const res = new BudgetReplicationStrategy().replicate(room, [newClient, existingClient], state, TICK);

      expect(newClient.send).toHaveBeenCalledTimes(1);
      expect(existingClient.send).toHaveBeenCalledTimes(1);
      expect(newClient.send).toHaveBeenCalledWith("world_delta", expect.objectContaining({
        protocolVersion: 1,
        tick: TICK,
        delta: expect.any(String),
      }));
      expect(existingClient.send).toHaveBeenCalledWith("world_delta", expect.objectContaining({
        protocolVersion: 1,
        tick: TICK,
        delta: expect.any(String),
      }));

      // Both prioritized interest sets hold 3 entities: (4 - 3) + (4 - 3) = 2.
      expect(res.totalEntitiesFiltered).toBe(2);
      expect(res.totalBytesSentThisTick).toBeGreaterThan(0);
      expect(res.totalSerializationMs).toBeGreaterThanOrEqual(0);
      expect(room.newClients.has("client-1")).toBe(false);
    });

    it("BinaryReplicationStrategy sends world_delta_bin, records compression samples, and consumes newClients", () => {
      const { world, playerEntity, secondPlayerEntity } = makeInterestWorld();
      metricsCollector = new NetworkMetricsCollector();
      const recordCompressionSpy = jest.spyOn(metricsCollector, "recordCompression");
      const room: ReplicationBinaryRoom = {
        world,
        newClients: new Set(["client-1"]),
        ...makeRoomInternals(playerEntity, secondPlayerEntity),
        networkMetrics: metricsCollector,
      };
      const state: ReplicationState = { protocolVersion: 1 };
      const newClient = makeMockClient("client-1");
      const existingClient = makeMockClient("client-2");

      // tick 120 triggers the once-every-120-ticks AoS compression sampling.
      const res = new BinaryReplicationStrategy().replicate(room, [newClient, existingClient], state, 120);

      expect(newClient.send).toHaveBeenCalledTimes(1);
      expect(existingClient.send).toHaveBeenCalledTimes(1);
      expect(newClient.send).toHaveBeenCalledWith("world_delta_bin", expect.any(Uint8Array));
      expect(existingClient.send).toHaveBeenCalledWith("world_delta_bin", expect.any(Uint8Array));

      expect(res.totalEntitiesFiltered).toBe(2);
      expect(res.totalBytesSentThisTick).toBeGreaterThan(0);
      expect(res.totalSerializationMs).toBeGreaterThanOrEqual(0);
      expect(room.newClients.has("client-1")).toBe(false);

      // One compression sample per client at tick % 120 === 0.
      expect(recordCompressionSpy).toHaveBeenCalledTimes(2);
    });
  });

  describe("requireReplicationWorld", () => {
    it("throws a descriptive error for a room without a simulation world", () => {
      const roomWithoutWorld: ReplicationRoomCore = { world: null, newClients: new Set<string>() };
      expect(() => requireReplicationWorld(roomWithoutWorld)).toThrow(
        "[replication] Strategy invoked on a room without a simulation world"
      );
    });

    it("returns the world for a room that has one", () => {
      const world = new World();
      const room: ReplicationRoomCore = { world, newClients: new Set<string>() };
      expect(requireReplicationWorld(room)).toBe(world);
    });

    it("strategies invoked directly on a world-less room surface the descriptive error instead of a TypeError", () => {
      const roomWithoutWorld: ReplicationRoomCore = { world: null, newClients: new Set<string>() };
      const legacy = new LegacyReplicationStrategy();
      expect(() => legacy.replicate(roomWithoutWorld, [], { protocolVersion: 1 }, 1)).toThrow(
        "[replication] Strategy invoked on a room without a simulation world"
      );
    });
  });

  describe("BaseRoom.replicate guards", () => {
    class ContractTestRoom extends BaseRoom {
      public invokeReplicate(): void {
        this.replicate();
      }

      public setReplicationStrategyForTest(strategy: ReplicationStrategy): void {
        this.replicationStrategy = strategy;
      }

      protected async setupSimulation(_options: unknown): Promise<void> {
        // Intentionally leaves the room world-less for guard tests.
      }

      protected spawnPlayer(): void {}

      protected despawnPlayer(): void {}

      protected syncWorldToSchema(): void {}
    }

    it("early-returns without invoking the strategy when the room has no world", () => {
      const room = new ContractTestRoom();
      const spy = jest.fn();
      room.setReplicationStrategyForTest({ replicate: spy });

      room.invokeReplicate();

      expect(spy).not.toHaveBeenCalled();
    });

    it("early-returns without invoking the strategy when the room has no typed state", () => {
      const room = new ContractTestRoom();
      const spy = jest.fn();
      room.setReplicationStrategyForTest({ replicate: spy });
      room.world = new World();

      room.invokeReplicate();

      expect(spy).not.toHaveBeenCalled();
    });

    it("invokes the strategy with the room, clients, state and tick once world and state exist", () => {
      const room = new ContractTestRoom();
      const spy = jest.fn();
      room.setReplicationStrategyForTest({ replicate: spy });
      room.world = new World();
      room.setState(new Schema());

      room.invokeReplicate();

      expect(spy).toHaveBeenCalledTimes(1);
      const call = spy.mock.calls[0];
      expect(call[0]).toBe(room);
      // Room clients arrive as an (empty) Colyseus ClientArray.
      expect(call[1]).toHaveLength(0);
      expect(call[3]).toBe(0);
    });
  });
});

// ---------------------------------------------------------------------------
// Type-level compile checks (no ts-expect-error): the positive assertions fail
// to compile if the contracts grow fields the real rooms don't provide; the
// negative assertions fail to compile if any contract is loosened (e.g. `any`
// fields or everything-optional) such that a narrower room becomes assignable
// to a wider one.
// ---------------------------------------------------------------------------
type Expect<T extends true> = T;
type IsAssignable<T, U> = [T] extends [U] ? true : false;
type NotAssignable<T, U> = IsAssignable<T, U> extends false ? true : false;

interface HandWrittenFullRoom {
  world: ReplicationWorld | null;
  newClients: Set<string>;
  ackTracker: ClientAckTracker;
  deltaSystem: NetworkDeltaSystem;
  playerEntities: Map<string, number>;
  budgetManager: NetworkBudgetManager;
  networkMetrics: NetworkMetricsCollector;
}

// Positive: a fully-formed room satisfies every strategy contract.
type _PositiveCore = Expect<IsAssignable<HandWrittenFullRoom, ReplicationRoomCore>>;
type _PositiveDelta = Expect<IsAssignable<HandWrittenFullRoom, ReplicationDeltaRoom>>;
type _PositiveBudget = Expect<IsAssignable<HandWrittenFullRoom, ReplicationBudgetRoom>>;
type _PositiveBudgetDelta = Expect<IsAssignable<HandWrittenFullRoom, ReplicationBudgetDeltaRoom>>;
type _PositiveBinary = Expect<IsAssignable<HandWrittenFullRoom, ReplicationBinaryRoom>>;

// Negative: narrower rooms must NOT satisfy wider contracts.
type _NegativeCoreToDelta = Expect<NotAssignable<ReplicationRoomCore, ReplicationDeltaRoom>>;
type _NegativeCoreToBudget = Expect<NotAssignable<ReplicationRoomCore, ReplicationBudgetRoom>>;
type _NegativeCoreToBinary = Expect<NotAssignable<ReplicationRoomCore, ReplicationBinaryRoom>>;
type _NegativeBudgetToDelta = Expect<NotAssignable<ReplicationBudgetRoom, ReplicationDeltaRoom>>;
type _NegativeBudgetToBinary = Expect<NotAssignable<ReplicationBudgetRoom, ReplicationBinaryRoom>>;
type _NegativeDeltaToBinary = Expect<NotAssignable<ReplicationDeltaRoom, ReplicationBinaryRoom>>;

// Colyseus Client satisfies the replication client contract (its send() accepts
// a string event name plus an arbitrary payload).
type _ClientSatisfiesReplicationClient = Expect<IsAssignable<Client, ReplicationClient>>;
