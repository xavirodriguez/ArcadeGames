import { AsteroidsRoom } from "../AsteroidsRoom";
import { type Client, CloseCode } from "@colyseus/core";
import { World, TouchInputState } from "@tiny-aster/core";
import { AsteroidsComponentRegistry, AsteroidsEventRegistry, findPlayerSlotByPlayerId, findShipByPlayerId } from "../../../src/games/asteroids";
import { InputFrame } from "../NetTypes";

type AsteroidsRoomInternalAccess = AsteroidsRoom & { world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>; playerEntities: Map<string, number>; despawnPlayer(client: Client, entity?: number): void };
function getRoomInternal(room: AsteroidsRoom): AsteroidsRoomInternalAccess { return room as unknown as AsteroidsRoomInternalAccess; }
type MessageHandler = (client: Client, message: unknown) => void;
type MockClient = Pick<Client, "sessionId" | "send">;
function createMockClient(sessionId: string): Client {
  const mock: MockClient = { sessionId, send: jest.fn() };
  return mock as unknown as Client;
}

describe("AsteroidsRoom authoritative input", () => {
  let room: AsteroidsRoom;
  const messageHandlers = new Map<string, MessageHandler>();
  beforeEach(async () => {
    messageHandlers.clear();
    room = new AsteroidsRoom();
    room.setState = jest.fn((state) => { room.state = state; });
    room.setPatchRate = jest.fn();
    room.setSimulationInterval = jest.fn();
    room.onMessage = jest.fn((type: unknown, callback: MessageHandler) => {
      messageHandlers.set(String(type), callback);
      return (() => {}) as unknown as ReturnType<typeof room.onMessage>;
    }) as unknown as typeof room.onMessage;
    room.broadcast = jest.fn();
    await room.onCreate({ seed: 12345 });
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
