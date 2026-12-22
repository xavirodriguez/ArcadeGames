import { AsteroidsRoom } from "../AsteroidsRoom";
import { type Client, CloseCode } from "@colyseus/core";
import { World, TouchInputState, type NetworkBudgetManager } from "@tiny-aster/core";
import { type InputRingBuffer } from "@tiny-aster/network";
import { AsteroidsComponentRegistry, AsteroidsEventRegistry, findPlayerSlotByPlayerId, findShipByPlayerId } from "@tiny-aster/games";
import { InputFrame } from "../NetTypes";

type AsteroidsRoomInternalAccess = AsteroidsRoom & { world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>; playerEntities: Map<string, number>; despawnPlayer(client: Client, entity?: number): void; inputBuffers: Map<string, InputRingBuffer>; cleanupClient(client: Client): void; reconnectionGraceSeconds: number; budgetManager: NetworkBudgetManager };
function getRoomInternal(room: AsteroidsRoom): AsteroidsRoomInternalAccess { return room as unknown as AsteroidsRoomInternalAccess; }
type MessageHandler = (client: Client, message: unknown) => void;
type MockClient = Pick<Client, "sessionId" | "send">;
function createMockClient(sessionId: string): Client {
  const mock: MockClient = { sessionId, send: jest.fn() };
  return mock as unknown as Client;
}

// Shared room harness: real AsteroidsRoom + real ECS bootstrap with the
// Colyseus transport surface mocked (setState/setPatchRate/setSimulationInterval/
// onMessage/broadcast). Message handlers registered via onMessage are captured
// so tests can drive onCreate → onJoin → input → update like a real room.
const messageHandlers = new Map<string, MessageHandler>();
async function createHarnessRoom(seed: number): Promise<AsteroidsRoom> {
  messageHandlers.clear();
  const newRoom = new AsteroidsRoom();
  newRoom.setState = jest.fn((state) => { newRoom.state = state; });
  newRoom.setPatchRate = jest.fn();
  newRoom.setSimulationInterval = jest.fn();
  newRoom.onMessage = jest.fn((type: unknown, callback: MessageHandler) => {
    messageHandlers.set(String(type), callback);
    return (() => {}) as unknown as ReturnType<typeof newRoom.onMessage>;
  }) as unknown as typeof newRoom.onMessage;
  newRoom.broadcast = jest.fn();
  await newRoom.onCreate({ seed });
  return newRoom;
}

describe("AsteroidsRoom authoritative input", () => {
  let room: AsteroidsRoom;
  beforeEach(async () => {
    room = await createHarnessRoom(12345);
  });
  afterEach(() => { room.onDispose(); });

  it("processes the real spawned Ship input and attributes bullets to its playerId (C1)", () => {
    const client = createMockClient("asteroids-session-1");
    room.onJoin(client, { name: 'Player One' });
    const internal = getRoomInternal(room);
    const entity = internal.playerEntities.get(client.sessionId);
    expect(entity).toBeDefined();
    if (entity === undefined) throw new Error("Room did not create the player ship");
    expect(internal.world.hasComponent(entity, "LocalPlayer")).toBe(false);
    expect(internal.world.hasComponent(entity, "Input")).toBe(false);
    expect(internal.world.getComponent(entity, "Ship")?.sessionId).toBe(client.sessionId);
    // Spawning must preserve the blueprint's shoot cooldown so the authoritative
    // input system can fire on the very next processed tick.
    expect(internal.world.getComponent(entity, "Ship")?.shootCooldownRemaining).toBe(0);

    const startHandler = messageHandlers.get("start_game");
    const inputHandler = messageHandlers.get("input");
    expect(startHandler).toBeDefined();
    expect(inputHandler).toBeDefined();
    startHandler!(client, undefined);

    // Remove the initial wave so this test isolates ship input from collision outcomes.
    for (const asteroid of internal.world.query("Asteroid")) internal.world.getCommandBuffer().removeEntity(asteroid);
    internal.world.flush();

    inputHandler!(client, { protocolVersion: 1, tick: 1, timestamp: 1, actions: ['thrust'], axes: {} } satisfies InputFrame);
    // BaseRoom ignores this argument and steps with AsteroidsRoom.fixedTimeStep (1/60 s).
    room.update(16.66);
    const velocity = internal.world.getComponent(entity, "Velocity");
    expect(velocity).toBeDefined();
    expect(velocity ? Math.hypot(velocity.vx, velocity.vy) : 0).toBeGreaterThan(0);
    expect(internal.world.hasComponent(entity, "LocalPlayer")).toBe(false);

    inputHandler!(client, { protocolVersion: 1, tick: 2, timestamp: 2, actions: ['shoot'], axes: {} } satisfies InputFrame);
    room.update(16.66);
    const bullets = internal.world.query("Bullet");
    expect(bullets).toHaveLength(1);
    // C1: bullets carry the stable gameplay playerId, never the transport sessionId.
    expect(room.getPlayerIdForSession(client.sessionId)).toBe("player-1");
    expect(internal.world.getComponent(bullets[0], "Bullet")?.ownerId).toBe("player-1");
    expect(internal.world.getComponent(bullets[0], "Bullet")?.ownerId).not.toBe(client.sessionId);
  });

  // ---- C1 identity bridge -------------------------------------------------
  function joinTwoClients(): { clientA: Client; clientB: Client; entityA: number; entityB: number } {
    const clientA = createMockClient("session-alpha");
    const clientB = createMockClient("session-beta");
    room.onJoin(clientA, { name: "Alpha" });
    room.onJoin(clientB, { name: "Beta" });
    const internal = getRoomInternal(room);
    const entityA = internal.playerEntities.get(clientA.sessionId);
    const entityB = internal.playerEntities.get(clientB.sessionId);
    if (entityA === undefined || entityB === undefined) throw new Error("room did not spawn both ships");
    return { clientA, clientB, entityA, entityB };
  }

  it("C1: assigns distinct stable playerIds, one human slot per player, ship owns exactly that player", () => {
    const { clientA, clientB, entityA, entityB } = joinTwoClients();
    const world = getRoomInternal(room).world;

    expect(room.getPlayerIdForSession(clientA.sessionId)).toBe("player-1");
    expect(room.getPlayerIdForSession(clientB.sessionId)).toBe("player-2");

    for (const [entity, playerId, sessionId] of [
      [entityA, "player-1", clientA.sessionId],
      [entityB, "player-2", clientB.sessionId]
    ] as const) {
      expect(world.getComponent(entity, "PlayerOwner")?.playerId).toBe(playerId);
      // sessionId stays transport-only on Ship (client self-tagging), never the owner identity.
      expect(world.getComponent(entity, "Ship")?.sessionId).toBe(sessionId);
      expect(findShipByPlayerId(world, playerId)).toBe(entity);

      const slot = findPlayerSlotByPlayerId(world, playerId);
      expect(slot).toBeDefined();
      if (slot === undefined) throw new Error(`missing slot for ${playerId}`);
      expect(world.getComponent(slot, "Controller")?.kind).toBe("human");
      expect(world.getComponent(slot, "Controller")).not.toHaveProperty("sessionId");
      expect(world.hasComponent(slot, "Ship")).toBe(false);
    }

    expect(world.query("PlayerIdentity")).toHaveLength(2);
  });

  it("C1: both players' bullets keep their own playerId through the authoritative room tick", () => {
    const { clientA, clientB } = joinTwoClients();
    const internal = getRoomInternal(room);

    const startHandler = messageHandlers.get("start_game");
    const inputHandler = messageHandlers.get("input");
    if (!startHandler || !inputHandler) throw new Error("room handlers not registered");
    startHandler(clientA, undefined);
    for (const asteroid of internal.world.query("Asteroid")) internal.world.getCommandBuffer().removeEntity(asteroid);
    internal.world.flush();

    const shoot = (client: Client) => inputHandler(client, {
      protocolVersion: 1, tick: 1, timestamp: 1, actions: ["shoot"], axes: {}
    } satisfies InputFrame);
    shoot(clientA);
    shoot(clientB);
    room.update(16.66);

    const owners = internal.world.query("Bullet")
      .map((b) => internal.world.getComponent(b, "Bullet")?.ownerId)
      .sort();
    expect(owners).toEqual(["player-1", "player-2"]);
  });

  it("C1: disconnect removes ship, slot and session mapping without touching the other player", () => {
    const { clientA, clientB, entityB } = joinTwoClients();
    const internal = getRoomInternal(room);
    const slotB = findPlayerSlotByPlayerId(internal.world, "player-2");
    if (slotB === undefined) throw new Error("slot B missing before disconnect");

    internal.despawnPlayer(clientB, entityB);
    internal.world.flush();

    expect(room.getPlayerIdForSession(clientB.sessionId)).toBeUndefined();
    expect(internal.world.hasEntity(entityB)).toBe(false);
    expect(internal.world.hasEntity(slotB)).toBe(false);
    expect(findPlayerSlotByPlayerId(internal.world, "player-2")).toBeUndefined();

    // Player A is untouched and still resolvable.
    expect(room.getPlayerIdForSession(clientA.sessionId)).toBe("player-1");
    expect(findPlayerSlotByPlayerId(internal.world, "player-1")).toBeDefined();
    expect(findShipByPlayerId(internal.world, "player-1")).toBeDefined();
    expect(internal.world.query("PlayerIdentity")).toHaveLength(1);
  });

  it("C1: onLeave with reconnection refused cleans up ship, slot and mapping, preserving the other player", async () => {
    const { clientA, clientB, entityA, entityB } = joinTwoClients();
    const internal = getRoomInternal(room);
    const slotB = findPlayerSlotByPlayerId(internal.world, "player-2");
    if (slotB === undefined) throw new Error("slot B missing before disconnect");

    // Real disconnect flow: BaseRoom.onLeave awaits allowReconnection and
    // runs cleanupClient -> despawnPlayer when reconnection is refused.
    room.allowReconnection = jest.fn().mockRejectedValue(new Error("reconnection window expired"));
    await room.onLeave(clientB, CloseCode.GOING_AWAY);
    internal.world.flush();

    expect(room.allowReconnection).toHaveBeenCalledWith(clientB, 10);
    expect(room.getPlayerIdForSession(clientB.sessionId)).toBeUndefined();
    expect(internal.playerEntities.has(clientB.sessionId)).toBe(false);
    expect(room.state.players.has(clientB.sessionId)).toBe(false);
    expect(internal.world.hasEntity(entityB)).toBe(false);
    expect(internal.world.hasEntity(slotB)).toBe(false);
    expect(findPlayerSlotByPlayerId(internal.world, "player-2")).toBeUndefined();

    // Player A is untouched and still resolvable.
    expect(room.getPlayerIdForSession(clientA.sessionId)).toBe("player-1");
    expect(internal.world.hasEntity(entityA)).toBe(true);
    expect(findPlayerSlotByPlayerId(internal.world, "player-1")).toBeDefined();
    expect(findShipByPlayerId(internal.world, "player-1")).toBe(entityA);
    expect(internal.world.query("PlayerIdentity")).toHaveLength(1);
  });

  it("C2: server ignores TouchInputState and applies remote input only to its own ship", async () => {
    const { clientA, clientB, entityA, entityB } = joinTwoClients();
    const internal = getRoomInternal(room);

    const startHandler = messageHandlers.get("start_game");
    const inputHandler = messageHandlers.get("input");
    if (!startHandler || !inputHandler) throw new Error("room handlers not registered");
    startHandler(clientA, undefined);
    for (const asteroid of internal.world.query("Asteroid")) internal.world.getCommandBuffer().removeEntity(asteroid);
    internal.world.flush();

    // A TouchInputState present in the SERVER world must not drive any ship:
    // touch is a local-device source bound to the local human ship only.
    const touchState = new TouchInputState();
    internal.world.setResource("TouchInputState", touchState);
    touchState.setMoveAxis(1, 0);
    touchState.setButton("shoot", true);

    const rotationA0 = internal.world.getComponent(entityA, "Transform")!.rotation;
    const rotationB0 = internal.world.getComponent(entityB, "Transform")!.rotation;

    // A thrusts through the real transport path; B sends a neutral frame so
    // its (empty) Input component exists on the server.
    inputHandler(clientA, { protocolVersion: 1, tick: 1, timestamp: 1, actions: ["thrust"], axes: {} } satisfies InputFrame);
    inputHandler(clientB, { protocolVersion: 1, tick: 1, timestamp: 1, actions: [], axes: {} } satisfies InputFrame);
    room.update(16.66);

    // Touch neither rotated either ship nor fired any bullet.
    expect(internal.world.getComponent(entityA, "Transform")!.rotation).toBe(rotationA0);
    expect(internal.world.getComponent(entityB, "Transform")!.rotation).toBe(rotationB0);
    expect(internal.world.query("Bullet")).toHaveLength(0);

    // A's own thrust applied only to A; B remains untouched.
    const velA = internal.world.getComponent(entityA, "Velocity")!;
    const velB = internal.world.getComponent(entityB, "Velocity")!;
    expect(Math.hypot(velA.vx, velA.vy)).toBeGreaterThan(0);
    expect(Math.hypot(velB.vx, velB.vy)).toBe(0);
  });
});

// ---- MP-02 input acceptance pipeline ----------------------------------------
// Regression cover for MP-A01 (duplicate frames overwriting accepted inputs) and
// policy pins for the approved PR6 acceptance semantics: out-of-order frames
// within the window are accepted, duplicates never overwrite, stale frames are
// discarded, and the lead window boundary is enforced. See
// docs/agents/mp-02-input-pipeline-execution-plan.md and ADR-012.
describe("MP-02 input pipeline consistency", () => {
  let room: AsteroidsRoom;

  function submit(client: Client, frame: InputFrame): void {
    const inputHandler = messageHandlers.get("input");
    if (!inputHandler) throw new Error("input handler not registered");
    inputHandler(client, frame);
  }

  function stored(sessionId: string, tick: number): InputFrame | undefined {
    return getRoomInternal(room).inputBuffers.get(sessionId)?.get(tick);
  }

  function startGame(client: Client): void {
    const startHandler = messageHandlers.get("start_game");
    if (!startHandler) throw new Error("start_game handler not registered");
    startHandler(client, undefined);
    // Remove the initial wave so simulation assertions isolate ship input.
    const internal = getRoomInternal(room);
    for (const asteroid of internal.world.query("Asteroid")) internal.world.getCommandBuffer().removeEntity(asteroid);
    internal.world.flush();
  }

  function spawnShip(client: Client): number {
    room.onJoin(client, { name: "MP02" });
    const entity = getRoomInternal(room).playerEntities.get(client.sessionId);
    if (entity === undefined) throw new Error("room did not spawn the ship");
    return entity;
  }

  beforeEach(async () => {
    room = await createHarnessRoom(424242);
  });

  afterEach(() => { room.onDispose(); });

  it("A: a duplicate frame never overwrites the frame already accepted for that tick (real simulation)", () => {
    const client = createMockClient("mp02-dup");
    const entity = spawnShip(client);
    startGame(client);

    submit(client, { protocolVersion: 1, tick: 1, timestamp: 1, actions: ["thrust"], axes: {} });
    // Duplicate tick with DIFFERENT content must be ignored (MP-A01 regression).
    submit(client, { protocolVersion: 1, tick: 1, timestamp: 2, actions: ["shoot"], axes: {} });

    room.update(16.66); // serverTick -> 1, applies tick 1

    const velocity = getRoomInternal(room).world.getComponent(entity, "Velocity");
    expect(velocity).toBeDefined();
    expect(velocity ? Math.hypot(velocity.vx, velocity.vy) : 0).toBeGreaterThan(0);
    expect(getRoomInternal(room).world.query("Bullet")).toHaveLength(0);
  });

  it("A2: a duplicate frame leaves the stored buffer content untouched", () => {
    const client = createMockClient("mp02-dup-buffer");

    submit(client, { protocolVersion: 1, tick: 5, timestamp: 1, actions: ["thrust"], axes: {} });
    const first = stored(client.sessionId, 5);
    expect(first).toBeDefined();

    submit(client, { protocolVersion: 1, tick: 5, timestamp: 2, actions: ["shoot"], axes: {} });
    expect(stored(client.sessionId, 5)).toEqual(first);
  });

  it("B: out-of-order frames within the window are accepted and applied at their target tick", () => {
    const client = createMockClient("mp02-ooo");
    const entity = spawnShip(client);
    startGame(client);

    // Future frame arrives first, then an earlier one (reordering on the wire).
    submit(client, { protocolVersion: 1, tick: 2, timestamp: 1, actions: ["shoot"], axes: {} });
    submit(client, { protocolVersion: 1, tick: 1, timestamp: 2, actions: ["thrust"], axes: {} });

    room.update(16.66); // tick 1 -> thrust
    const vel = getRoomInternal(room).world.getComponent(entity, "Velocity");
    expect(vel ? Math.hypot(vel.vx, vel.vy) : 0).toBeGreaterThan(0);
    expect(getRoomInternal(room).world.query("Bullet")).toHaveLength(0);

    room.update(16.66); // tick 2 -> shoot
    expect(getRoomInternal(room).world.query("Bullet")).toHaveLength(1);
  });

  it("C: a frame for an already-processed tick is discarded", () => {
    const client = createMockClient("mp02-stale");
    const entity = spawnShip(client);
    startGame(client);

    room.update(16.66); // serverTick -> 1

    submit(client, { protocolVersion: 1, tick: 1, timestamp: 1, actions: ["thrust"], axes: {} });
    expect(stored(client.sessionId, 1)).toBeUndefined();

    room.update(16.66); // serverTick -> 2; nothing applies
    const vel = getRoomInternal(room).world.getComponent(entity, "Velocity");
    expect(vel ? Math.hypot(vel.vx, vel.vy) : 0).toBe(0);
  });

  it("D: lead window boundary — serverTick+120 accepted, serverTick+121 rejected", () => {
    room.state.serverTick = 100;
    const client = createMockClient("mp02-lead");

    submit(client, { protocolVersion: 1, tick: 220, timestamp: 1, actions: ["thrust"], axes: {} });
    submit(client, { protocolVersion: 1, tick: 221, timestamp: 1, actions: ["thrust"], axes: {} });

    expect(stored(client.sessionId, 220)).toBeDefined();
    expect(stored(client.sessionId, 221)).toBeUndefined();
  });

  it("E: two clients using the same tick number keep independent buffers", () => {
    const clientA = createMockClient("mp02-iso-a");
    const clientB = createMockClient("mp02-iso-b");

    submit(clientA, { protocolVersion: 1, tick: 1, timestamp: 1, actions: ["thrust"], axes: {} });
    submit(clientB, { protocolVersion: 1, tick: 1, timestamp: 1, actions: ["shoot"], axes: {} });

    expect(stored(clientA.sessionId, 1)?.actions).toEqual(["thrust"]);
    expect(stored(clientB.sessionId, 1)?.actions).toEqual(["shoot"]);
  });

  it("F: unknown actions are filtered (drop policy pinned until MP-05)", () => {
    const client = createMockClient("mp02-filter");

    submit(client, { protocolVersion: 1, tick: 1, timestamp: 1, actions: ["thrust", "definitelyNotAnAction"], axes: {} });

    expect(stored(client.sessionId, 1)?.actions).toEqual(["thrust"]);
  });

  it("G: rejected frames do not mutate buffer state", () => {
    const client = createMockClient("mp02-nomutate");

    submit(client, { protocolVersion: 1, tick: 1, timestamp: 1, actions: ["thrust"], axes: {} });
    const before = stored(client.sessionId, 1);
    expect(before).toBeDefined();

    // Beyond the lead window: rejected, leaves everything untouched.
    submit(client, { protocolVersion: 1, tick: 500, timestamp: 1, actions: ["shoot"], axes: {} });
    expect(stored(client.sessionId, 500)).toBeUndefined();

    // Duplicate of an accepted tick: rejected, original frame intact.
    submit(client, { protocolVersion: 1, tick: 1, timestamp: 2, actions: ["shoot"], axes: {} });
    expect(stored(client.sessionId, 1)).toEqual(before);
  });
});

// ---- MP-04: reconnect spawn idempotency & final-leave cleanup --------------
// (a) MP-A07 remaining: reconnection within the grace period re-invokes onJoin
// with the same sessionId — the live entity must be reused, not duplicated.
// (b) MP-A10/Q3: fixed grace window + room-owned per-session cleanup hook.
describe("MP-04 reconnect & cleanup", () => {
  let room: AsteroidsRoom;

  beforeEach(async () => {
    room = await createHarnessRoom(555001);
  });

  afterEach(() => { room.onDispose(); });

  it("(a): reconnection within the grace period reuses the ship entity (no duplicate spawn)", async () => {
    const client = createMockClient("mp04-reconnect");
    room.onJoin(client, { name: "RC" });
    const internal = getRoomInternal(room);
    const entityBefore = internal.playerEntities.get(client.sessionId);
    expect(entityBefore).toBeDefined();
    expect(internal.world.query("Ship")).toHaveLength(1);

    // Temporary disconnect: reconnection succeeds, grace preserved.
    room.allowReconnection = jest.fn().mockResolvedValue(undefined);
    await room.onLeave(client, CloseCode.GOING_AWAY);
    expect(room.state.players.has(client.sessionId)).toBe(true);

    // Reconnect: onJoin runs again with the same sessionId.
    room.onJoin(client, { name: "RC" });

    const entityAfter = internal.playerEntities.get(client.sessionId);
    expect(entityAfter).toBe(entityBefore); // same entity, not a duplicate
    expect(entityAfter).toBeDefined();
    expect(internal.world.hasEntity(entityAfter!)).toBe(true);
    expect(internal.world.query("Ship")).toHaveLength(1);
    expect(internal.world.query("PlayerIdentity")).toHaveLength(1);
    expect(room.getPlayerIdForSession(client.sessionId)).toBe("player-1");
  });

  it("(a): respawn happens when the entity died during the disconnect", async () => {
    const client = createMockClient("mp04-died");
    room.onJoin(client, { name: "D" });
    const internal = getRoomInternal(room);
    const entityBefore = internal.playerEntities.get(client.sessionId);
    if (entityBefore === undefined) throw new Error("ship not spawned");

    // The ship is destroyed while the client is disconnected.
    internal.world.getCommandBuffer().removeEntity(entityBefore);
    internal.world.flush();

    room.allowReconnection = jest.fn().mockResolvedValue(undefined);
    await room.onLeave(client, CloseCode.GOING_AWAY);
    room.onJoin(client, { name: "D" });

    const entityAfter = internal.playerEntities.get(client.sessionId);
    expect(entityAfter).toBeDefined();
    expect(entityAfter).not.toBe(entityBefore);
    expect(internal.world.hasEntity(entityAfter!)).toBe(true);
    expect(internal.world.query("Ship")).toHaveLength(1);
  });

  it("(b): reconnection grace defaults to 10 seconds (fixed, not client-configurable)", () => {
    const internal = getRoomInternal(room);
    expect(internal.reconnectionGraceSeconds).toBe(10);
  });

  it("(b): cleanupClient releases room-owned per-session state (budget cursor)", () => {
    const client = createMockClient("mp04-budget");
    room.onJoin(client, { name: "B" });
    const internal = getRoomInternal(room);
    const removeSpy = jest.spyOn(internal.budgetManager, "removeSession");

    internal.cleanupClient(client);

    expect(removeSpy).toHaveBeenCalledWith(client.sessionId);
    removeSpy.mockRestore();
  });

  it("(b): cleanupClient is idempotent (second call is a safe no-op)", () => {
    const client = createMockClient("mp04-idem");
    room.onJoin(client, { name: "I" });
    const internal = getRoomInternal(room);

    internal.cleanupClient(client);
    expect(() => internal.cleanupClient(client)).not.toThrow();
    expect(internal.playerEntities.has(client.sessionId)).toBe(false);
  });
});
