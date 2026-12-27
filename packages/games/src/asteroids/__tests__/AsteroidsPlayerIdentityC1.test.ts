import { World, EventBus, System, SystemPhase } from "@arcadekernel/core";
import { AsteroidsGame } from "../AsteroidsGame";
import { AsteroidsComponentRegistry, AsteroidsEventRegistry } from "../types/AsteroidRegistry";
import {
  createPlayerSlot,
  findPlayerSlotByPlayerId,
  findShipByPlayerId
} from "../PlayerIdentity";
import { createShip, createBullet, registerAsteroidsBlueprints } from "../EntityFactory";
import { AsteroidCollisionSystem } from "../systems/AsteroidCollisionSystem";
import { LOCAL_HUMAN_PLAYER_ID } from "../types/AsteroidTypes";

const TRANSFORM_AT = (x: number, y: number) => ({
  type: "Transform" as const,
  x, y, rotation: 0, scaleX: 1, scaleY: 1,
  worldX: x, worldY: y, worldRotation: 0, worldScaleX: 1, worldScaleY: 1, dirty: false
});

describe("Asteroids C1 player identity", () => {
  describe("single-player bootstrap (compatibility)", () => {
    let game: AsteroidsGame;
    afterEach(() => { game.destroy(); });

    it("creates exactly one human slot owning the only ship and its bullets carry local-0", async () => {
      game = new AsteroidsGame({ headless: true, gameOptions: { seed: 4242 } });
      await game.init();
      const world = game.getWorld();

      const slots = world.query("PlayerIdentity");
      expect(slots).toHaveLength(1);
      expect(world.getComponent(slots[0], "PlayerIdentity")?.playerId).toBe(LOCAL_HUMAN_PLAYER_ID);
      expect(world.getComponent(slots[0], "Controller")?.kind).toBe("human");
      expect(world.getComponent(slots[0], "Controller")).not.toHaveProperty("sessionId");

      const ships = world.query("Ship");
      expect(ships).toHaveLength(1);
      expect(world.getComponent(ships[0], "PlayerOwner")?.playerId).toBe(LOCAL_HUMAN_PLAYER_ID);
      expect(findShipByPlayerId(world, LOCAL_HUMAN_PLAYER_ID)).toBe(ships[0]);
      expect(findShipByPlayerId(world, "player-404")).toBeUndefined();

      // Human ship fires through the real input system and keeps the playerId.
      // C2 canonical path: HumanInputSystem overwrites the Input component from
      // device state each tick, so drive shoot via setInputState.
      game.setInputState({ shoot: true });
      world.update(1 / 60);
      world.flush();
      const bullets = world.query("Bullet");
      expect(bullets).toHaveLength(1);
      expect(world.getComponent(bullets[0], "Bullet")?.ownerId).toBe(LOCAL_HUMAN_PLAYER_ID);
    });

    it("destroying the ship does not destroy its slot; snapshot/restore preserves identity", async () => {
      game = new AsteroidsGame({ headless: true, gameOptions: { seed: 777 } });
      await game.init();
      const world = game.getWorld();
      const slot = findPlayerSlotByPlayerId(world, LOCAL_HUMAN_PLAYER_ID);
      const ship = findShipByPlayerId(world, LOCAL_HUMAN_PLAYER_ID);
      expect(slot).toBeDefined();
      expect(ship).toBeDefined();
      if (slot === undefined || ship === undefined) throw new Error("bootstrap identity missing");

      const snapshot = world.snapshot();
      world.getCommandBuffer().removeEntity(ship);
      world.flush();
      expect(world.hasEntity(ship)).toBe(false);
      expect(world.getComponent(slot, "PlayerIdentity")?.playerId).toBe(LOCAL_HUMAN_PLAYER_ID);
      expect(findShipByPlayerId(world, LOCAL_HUMAN_PLAYER_ID)).toBeUndefined();

      world.restore(snapshot);
      expect(findPlayerSlotByPlayerId(world, LOCAL_HUMAN_PLAYER_ID)).toBe(slot);
      expect(findShipByPlayerId(world, LOCAL_HUMAN_PLAYER_ID)).toBe(ship);
      expect(world.getComponent(ship, "PlayerOwner")?.playerId).toBe(LOCAL_HUMAN_PLAYER_ID);
    });
  });

  describe("two owned ships in one World (server routing)", () => {
    let game: AsteroidsGame;
    afterEach(() => { game.destroy(); });

    async function makeTwoShipWorld(): Promise<{ world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>; shipA: number; shipB: number }> {
      game = new AsteroidsGame({ headless: true, gameOptions: { seed: 99 } });
      await game.init();
      const world = game.getWorld();
      for (const ent of [...world.query("Asteroid"), ...world.query("Ship")]) {
        world.getCommandBuffer().removeEntity(ent);
      }
      world.flush();
      world.setResource("NetworkRole", "server");

      createPlayerSlot(world, { playerId: "player-1", kind: "human" });
      createPlayerSlot(world, { playerId: "player-2", kind: "human" });
      const shipA = createShip({ world, x: 100, y: 100, playerId: "player-1", sessionId: "sess-a" });
      const shipB = createShip({ world, x: 300, y: 100, playerId: "player-2", sessionId: "sess-b" });
      for (const ship of [shipA, shipB]) {
        world.addComponent(ship, { type: "Input", actions: ["shoot"], axes: {} });
      }
      world.flush();
      return { world, shipA, shipB };
    }

    it("distinct playerIds, one owner per ship, distinct bullet owners, sessionId never used as ownerId", async () => {
      const { world, shipA, shipB } = await makeTwoShipWorld();
      expect(world.getComponent(shipA, "PlayerOwner")?.playerId).toBe("player-1");
      expect(world.getComponent(shipB, "PlayerOwner")?.playerId).toBe("player-2");
      expect(findShipByPlayerId(world, "player-1")).toBe(shipA);
      expect(findShipByPlayerId(world, "player-2")).toBe(shipB);
      // Transport data stays on Ship (replicated for client self-tagging) but is not identity.
      expect(world.getComponent(shipA, "Ship")?.sessionId).toBe("sess-a");

      world.update(1 / 60);
      world.flush();
      const owners = world.query("Bullet")
        .map((b) => world.getComponent(b, "Bullet")?.ownerId)
        .sort();
      expect(owners).toEqual(["player-1", "player-2"]);
      expect(owners).not.toContain("sess-a");
      expect(owners).not.toContain("player");
    });

    it("a ship without PlayerOwner does not fire anonymous bullets", async () => {
      const { world, shipA, shipB } = await makeTwoShipWorld();
      world.removeComponent(shipB, "PlayerOwner");
      world.update(1 / 60);
      world.flush();
      const owners = world.query("Bullet").map((b) => world.getComponent(b, "Bullet")?.ownerId);
      expect(owners).toEqual(["player-1"]);
      expect(world.getComponent(shipB, "Ship")?.shootCooldownRemaining).toBe(0);
      expect(world.getComponent(shipA, "Ship")?.shootCooldownRemaining).toBeGreaterThan(0);
    });
  });

  describe("collision attribution by playerId (real World + collision system)", () => {
    function makeCollisionWorld(): {
      world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>;
      collisionSystem: AsteroidCollisionSystem;
      ship1: number; ship2: number; stateEntity: number;
    } {
      const world = new World<AsteroidsComponentRegistry, AsteroidsEventRegistry>();
      const eventBus = new EventBus<AsteroidsEventRegistry>();
      world.setResource("EventBus", eventBus);
      world.gameplayRandom.unlock();
      registerAsteroidsBlueprints(world);
      const stateEntity = world.createEntity();
      world.addComponent(stateEntity, { type: "GameState", score: 0, level: 1, lives: 3, isGameOver: false });

      const mkShip = (x: number, playerId: string, sessionId: string): number => {
        const ship = world.createEntity();
        world.addComponent(ship, { type: "Ship", sessionId, shootCooldownRemaining: 0 });
        world.addComponent(ship, { type: "PlayerOwner", playerId });
        world.addComponent(ship, TRANSFORM_AT(x, 100));
        return ship;
      };
      const ship1 = mkShip(100, "player-1", "sess-1");
      const ship2 = mkShip(500, "player-2", "sess-2");
      return { world, collisionSystem: new AsteroidCollisionSystem(), ship1, ship2, stateEntity };
    }

    function collideBulletWithAsteroid(
      world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>,
      ownerId: string
    ): void {
      const bullet = createBullet({ world, x: 10, y: 10, rotation: 0, speed: 100, ownerId });
      const asteroid = world.createEntity();
      world.addComponent(asteroid, { type: "Asteroid", size: "medium" });
      world.addComponent(asteroid, TRANSFORM_AT(10, 10));
      const link = (entity: number, otherEntity: number) => world.addComponent(entity, {
        type: "CollisionEvents",
        collisions: [{ otherEntity, normalX: 0, normalY: 0, depth: 0, contactPoints: [] }],
        activeTriggers: [], triggersEntered: [], triggersExited: []
      });
      link(bullet, asteroid);
      link(asteroid, bullet);
    }

    it("bullet of player-2 awards PlayerScore to ship2 only", () => {
      const { world, collisionSystem, ship1, ship2, stateEntity } = makeCollisionWorld();
      collideBulletWithAsteroid(world, "player-2");
      collisionSystem.update(world, 0.016);
      world.flush();
      expect(world.getComponent(ship2, "PlayerScore")?.score).toBe(50);
      expect(world.getComponent(ship1, "PlayerScore")).toBeUndefined();
      expect(world.getComponent(stateEntity, "GameState")?.score).toBe(50);
    });

    it("a sessionId as ownerId resolves to nobody (sessionId is not gameplay identity)", () => {
      const { world, collisionSystem, ship1, ship2, stateEntity } = makeCollisionWorld();
      collideBulletWithAsteroid(world, "sess-1");
      collisionSystem.update(world, 0.016);
      world.flush();
      expect(world.getComponent(ship1, "PlayerScore")).toBeUndefined();
      expect(world.getComponent(ship2, "PlayerScore")).toBeUndefined();
      // Team score still advances exactly once (existing behaviour preserved).
      expect(world.getComponent(stateEntity, "GameState")?.score).toBe(50);
    });
  });

  it("createPlayerSlot rejects an empty playerId at the boundary", () => {
    const world = new World<AsteroidsComponentRegistry, AsteroidsEventRegistry>();
    expect(() => createPlayerSlot(world, { playerId: "", kind: "human" })).toThrow(/non-empty playerId/);
  });

  it("createPlayerSlot rejects a duplicate playerId in the same World", () => {
    const world = new World<AsteroidsComponentRegistry, AsteroidsEventRegistry>();
    const slot = createPlayerSlot(world, { playerId: "player-1", kind: "human" });
    expect(() => createPlayerSlot(world, { playerId: "player-1", kind: "human" })).toThrow(/duplicate playerId/);
    // The rejected call must not have created a second slot.
    expect(world.query("PlayerIdentity")).toEqual([slot]);
    // A different playerId in the same World is still allowed.
    const other = createPlayerSlot(world, { playerId: "player-2", kind: "human" });
    expect(world.query("PlayerIdentity")).toEqual([slot, other]);
  });

  it("createPlayerSlot rejects a duplicate playerId queued during World.update (deferred creation)", () => {
    const world = new World<AsteroidsComponentRegistry, AsteroidsEventRegistry>();
    let caught: unknown;
    class SpawnSlotSystem extends System<AsteroidsComponentRegistry, AsteroidsEventRegistry> {
      public update(w: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>): void {
        createPlayerSlot(w, { playerId: "player-1", kind: "human" });
        try {
          createPlayerSlot(w, { playerId: "player-1", kind: "human" });
        } catch (err) {
          caught = err;
        }
      }
    }
    world.addSystem(new SpawnSlotSystem(), { phase: SystemPhase.Simulation });

    world.update(1 / 60);

    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).toMatch(/duplicate playerId/);
    // Only the first (deferred) creation materializes after the flush.
    expect(world.query("PlayerIdentity")).toHaveLength(1);
  });
});
