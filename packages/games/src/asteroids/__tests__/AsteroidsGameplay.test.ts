import { World, computeShipPhysics, InvulnerableComponent, MovementSystem, SpatialCullingSystem } from "@arcadekernel/core";
import { CollisionLayers, BENEFICIAL_MUTATORS } from "@arcadekernel/gameplay-kit";
import { AsteroidsGame } from "../AsteroidsGame";
import { createShip, createAsteroid, createBullet, fragmentAsteroid, spawnAsteroidWave } from "../EntityFactory";
import { BulletPool } from "../EntityPool";
import { AsteroidsComponentRegistry, AsteroidsEventRegistry, AsteroidsBlueprintMap } from "../types/AsteroidRegistry";
import { AsteroidConfig } from "../types/AsteroidConfigSchema";

describe("Asteroids Gameplay, Physics & Collision Systems", () => {
  let game: AsteroidsGame;
  let world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry, AsteroidsBlueprintMap>;

  beforeEach(async () => {
    game = new AsteroidsGame({ headless: true, seed: 12345 });
    await game.init();
    world = game.getWorld();
    world.gameplayRandom.unlock(); // Unlock for testing convenience

    // Clear all initially spawned entities to prevent collision flakiness in tests
    const initialAsteroids = world.query("Asteroid");
    for (const entity of initialAsteroids) {
      world.getCommandBuffer().removeEntity(entity);
    }
    const initialShips = world.query("Ship");
    for (const entity of initialShips) {
      world.getCommandBuffer().removeEntity(entity);
    }
    world.getCommandBuffer().flush(world); // Flush command buffer síncronamente sin bloquear gameplayRandom
  });

  afterEach(() => {
    game.destroy();
  });

  describe("AsteroidInputSystem Shooting", () => {
    it("should allow shooting multiple times with appropriate cooldown", () => {
      // Create a player ship first
      const shipEntity = createShip({ world, x: 100, y: 100 });
      // Spawn a placeholder asteroid far away to prevent wave spawning
      createAsteroid({ world, x: 700, y: 700, size: "large" });

      world.addComponent(shipEntity, { type: "LocalPlayer" });
      world.addComponent(shipEntity, {
          type: "Input",
          actions: ["shoot"],
          axes: {}
      });
      // C2 canonical path: HumanInputSystem overwrites the Input component from
      // device state each tick; drive shoot through setInputState (keyboard fusion).
      game.setInputState({ shoot: true });
      world.flush();

      // Find the local player ship
      const ships = world.query("LocalPlayer", "Ship", "Input");
      expect(ships.length).toBe(1);

      // Update once - should spawn a bullet
      world.update(0.016);
      world.flush();

      let bullets = world.query("Bullet");
      expect(bullets.length).toBe(1);

      // Verify cooldown is set
      const shipComp = world.getComponent(shipEntity, "Ship");
      expect(shipComp?.shootCooldownRemaining).toBeGreaterThanOrEqual(0.2);

      // Update multiple times to decrement cooldown (0.25 seconds / 0.016 ~ 16 frames)
      // Since shoot = true is held, it should automatically fire a second bullet once cooldown <= 0
      for (let i = 0; i < 20; i++) {
        world.update(0.016);
        world.flush();
      }

      // Should have successfully spawned the second bullet automatically
      bullets = world.query("Bullet");
      expect(bullets.length).toBe(2);
    });

    it("should align bullet rotation with ship rotation even if ship has non-zero velocity", () => {
      // Create ship and set its rotation and velocity
      const shipEntity = createShip({ world, x: 100, y: 100 });
      world.addComponent(shipEntity, { type: "LocalPlayer" });
      world.addComponent(shipEntity, {
          type: "Input",
          actions: ["shoot"],
          axes: {}
      });
      // C2 canonical path (see above): direct component writes are overwritten by HumanInputSystem.
      game.setInputState({ shoot: true });

      world.mutateComponent(shipEntity, "Transform", (t) => {
        t.rotation = Math.PI / 4; // 45 degrees
      });
      world.mutateComponent(shipEntity, "Velocity", (v) => {
        v.vx = 200; // Ship is moving fast horizontally
        v.vy = 0;
      });

      world.flush();

      // Clear shoot cooldown
      world.mutateComponent(shipEntity, "Ship", (s) => {
        s.shootCooldownRemaining = 0;
      });

      // Update once - should spawn a bullet
      world.update(0.016);
      world.flush();

      const bullets = world.query("Bullet");
      expect(bullets.length).toBe(1);

      const bulletTransform = world.getComponent(bullets[0], "Transform");
      expect(bulletTransform?.rotation).toBeCloseTo(Math.PI / 4, 5); // Must match transform.rotation (45 deg)

      // Bullet velocity does not inherit ship velocity; direction matches ship angle directly
      const bulletVelocity = world.getComponent(bullets[0], "Velocity");
      expect(bulletVelocity).toBeDefined();
      if (bulletVelocity) {
        const expectedAtan2 = Math.atan2(bulletVelocity.vy, bulletVelocity.vx);
        expect(bulletTransform?.rotation).toBeCloseTo(expectedAtan2, 5);
      }
    });

    it("should keep bullets moving after they leave the expanded viewport", () => {
      const bullet = createBullet({
        world,
        x: 899,
        y: 300,
        vx: 300,
        vy: 0,
        ttl: 3
      });
      world.flush();

      const culling = new SpatialCullingSystem({ margin: 100 });
      const movement = new MovementSystem();

      // The first step moves the bullet beyond the viewport's right edge (800 + 100 margin).
      culling.update(world, 0.016);
      movement.update(world, 0.1);

      const movedTransform = world.getMutableComponent(bullet, "Transform");
      expect(movedTransform).toBeDefined();
      if (!movedTransform) return;
      expect(movedTransform.x).toBeGreaterThan(900);

      // Match the root transform cache refresh performed by HierarchySystem in the game schedule.
      movedTransform.worldX = movedTransform.x;
      movedTransform.worldY = movedTransform.y;

      culling.update(world, 0.016);
      expect(world.getResource<number[]>("SpatialCullingCandidates")).toContain(bullet);

      const positionBeforeSecondStep = movedTransform.x;
      movement.update(world, 0.1);

      expect(world.getComponent(bullet, "Transform")?.x).toBeCloseTo(positionBeforeSecondStep + 30, 5);
    });

    it("should set render.rotation to 0 on bullets so rotation is not doubled", () => {
      const angle = -Math.PI / 6; // -30 degrees

      // 1. Bullet created via blueprint / factory
      const bulletBp = createBullet({ world, x: 100, y: 100, rotation: angle, speed: 300 });
      const bpTransform = world.getComponent(bulletBp, "Transform");
      const bpRender = world.getComponent(bulletBp, "Render");

      expect(bpTransform?.rotation).toBeCloseTo(angle, 5);
      expect(bpRender?.rotation).toBe(0);
      const effectiveBpRotation = (bpTransform?.rotation ?? 0) + (bpRender?.rotation ?? 0);
      expect(effectiveBpRotation).toBeCloseTo(angle, 5);

      // 2. Bullet created via BulletPool
      const pool = new BulletPool();
      world.setResource("BulletPool", pool);
      const bulletPooled = createBullet({ world, x: 100, y: 100, rotation: angle, speed: 300 });

      const poolTransform = world.getComponent(bulletPooled, "Transform");
      const poolRender = world.getComponent(bulletPooled, "Render");

      expect(poolTransform?.rotation).toBeCloseTo(angle, 5);
      expect(poolRender?.rotation).toBe(0);
      const effectivePoolRotation = (poolTransform?.rotation ?? 0) + (poolRender?.rotation ?? 0);
      expect(effectivePoolRotation).toBeCloseTo(angle, 5);
    });
  });

  describe("computeShipPhysics", () => {
    it("should correctly rotate ship clockwise and counter-clockwise", () => {
      const transform = { rotation: 0 };
      const velocity = { vx: 0, vy: 0 };
      const config = { SHIP_THRUST: 150, SHIP_ROTATION_SPEED: 4.0, SHIP_FRICTION: 0.5 };

      // Rotate Right
      let result = computeShipPhysics(transform, velocity, { actions: ["rotateRight"], axes: {} }, config, 0.1);
      expect(result.rotation).toBeCloseTo(0.4, 4);

      // Rotate Left
      result = computeShipPhysics(transform, velocity, { actions: ["rotateLeft"], axes: {} }, config, 0.1);
      expect(result.rotation).toBeCloseTo(-0.4, 4);
    });

    it("should apply thrust based on ship rotation and handle friction", () => {
      const transform = { rotation: 0 }; // cos(0) = 1, sin(0) = 0
      const velocity = { vx: 0, vy: 0 };
      const config = { SHIP_THRUST: 100, SHIP_ROTATION_SPEED: 4.0, SHIP_FRICTION: 1.0 };

      // Apply thrust for 0.1 seconds
      const result = computeShipPhysics(transform, velocity, { actions: ["thrust"], axes: {} }, config, 0.1);
      // ax = cos(0)*100 = 100. vx_pre = ax*0.1 = 10. vx_post = 10 * (1 - 1.0*0.1) = 9
      expect(result.vx).toBeCloseTo(9, 4);
      expect(result.vy).toBe(0);
    });
  });

  describe("EntityFactory & Pools", () => {
    it("should create a ship with all required components", () => {
      const ship = createShip({ world, x: 100, y: 200 });
      expect(world.hasEntity(ship)).toBe(true);
      expect(world.getComponent(ship, "Transform")).toBeDefined();
      expect(world.getComponent(ship, "Velocity")).toBeDefined();
      expect(world.getComponent(ship, "Render")).toBeDefined();
      expect(world.getComponent(ship, "Health")).toBeDefined();
      expect(world.getComponent(ship, "Collider")).toBeDefined();
      expect(world.getComponent(ship, "CollisionEvents")).toBeDefined();
      expect(world.getComponent(ship, "Boundary")).toBeDefined();
    });

    it("should set entity boundary dimensions from GameConfig worldWidth/worldHeight instead of ScreenConfig", () => {
      world.setResource("ScreenConfig", { width: 1920, height: 1080 });
      world.setResource("GameConfig", { worldWidth: 800, worldHeight: 600 });

      const ship = createShip({ world, x: 400, y: 300 });
      const asteroid = createAsteroid({ world, x: 200, y: 200, size: "large" });

      const shipBoundary = world.getComponent(ship, "Boundary");
      const asteroidBoundary = world.getComponent(asteroid, "Boundary");

      expect(shipBoundary?.width).toBe(800);
      expect(shipBoundary?.height).toBe(600);
      expect(asteroidBoundary?.width).toBe(800);
      expect(asteroidBoundary?.height).toBe(600);
    });

    it("should create a bullet with appropriate TTL and Collider components", () => {
      const bullet = createBullet({ world, x: 100, y: 200, vx: 50, vy: -50, ownerId: "local-0" });
      expect(world.hasEntity(bullet)).toBe(true);

      const ttl = world.getComponent(bullet, "TTL");
      expect(ttl).toBeDefined();
      expect(ttl?.remaining).toBe(2.0); // default BULLET_TTL from AsteroidConfigSchema is 2.0

      const collider = world.getComponent(bullet, "Collider");
      expect(collider).toBeDefined();
      expect(collider?.layer).toBe(CollisionLayers.PROJECTILE);
      expect(collider?.mask).toBe(CollisionLayers.ENEMY);
    });

    it("should safely terminate spawnAsteroidWave without hanging when screen area is small", () => {
      world.setResource("ScreenConfig", { width: 200, height: 200 });
      // Small screen center is (100, 100), max distance to any corner is ~141px (< 150px).
      // spawnAsteroidWave should hit MAX_SPAWN_ATTEMPTS = 20 and terminate safely.
      const startTime = Date.now();
      spawnAsteroidWave(world, 1);
      const duration = Date.now() - startTime;

      expect(duration).toBeLessThan(1000);
      const asteroids = world.query("Asteroid");
      expect(asteroids.length).toBeGreaterThan(0);
    });

    it("should NOT attach Collectible component to asteroids in deathmatch mode", () => {
      const asteroid = createAsteroid({ world, x: 100, y: 100, size: "large" });
      const hasCollectible = world.hasComponent(asteroid, "Collectible");
      expect(hasCollectible).toBe(false);
    });

    it("should enforce MAX_ASTEROIDS entity cap during repeated fragmentation", () => {
      world.setResource("GameConfig", { MAX_ASTEROIDS: 10, FRAGMENT_IMPULSE_SPEED: 80 } as AsteroidConfig);

      // Spawn 8 large asteroids
      for (let i = 0; i < 8; i++) {
        createAsteroid({ world, x: i * 20, y: i * 20, size: "large" });
      }

      const initialAsteroids = world.query("Asteroid");
      expect(initialAsteroids.length).toBe(8);

      // Attempt to fragment all 8 large asteroids (would produce 16 medium asteroids without cap)
      for (const parent of initialAsteroids) {
        fragmentAsteroid(world, parent);
      }

      // Converted/fragmented total should not exceed 10
      const totalAsteroids = world.query("Asteroid");
      expect(totalAsteroids.length).toBeLessThanOrEqual(10);
    });

    it("should fragment a large asteroid into two medium asteroids deterministically", () => {
      const largeAsteroid = createAsteroid({ world, x: 100, y: 100, size: "large" });

      // Trigger fragmentation
      fragmentAsteroid(world, largeAsteroid);

      // Verify two medium asteroids were created
      const asteroids = world.query("Asteroid");
      const mediumAsteroids = asteroids.filter(id => {
        const a = world.getComponent(id, "Asteroid");
        return a?.size === "medium";
      });

      expect(mediumAsteroids.length).toBe(2);
      // Clean up parent
      world.getCommandBuffer().removeEntity(largeAsteroid);
    });
  });

  describe("AsteroidCollisionSystem & Invulnerability", () => {
    it("should resolve bullet and asteroid collisions by destroying the bullet and splitting the asteroid", () => {
      const bullet = createBullet({ world, x: 100, y: 100, vx: 0, vy: 0 });
      const asteroid = createAsteroid({ world, x: 100, y: 100, size: "large" });

      // Simulate Collision event
      const eventsComp = world.getComponent(bullet, "CollisionEvents");
      eventsComp?.collisions.push({
        otherEntity: asteroid,
        normalX: 0,
        normalY: 0,
        depth: 0,
        contactPoints: []
      });

      // Update world (runs collision and gameState systems)
      world.update(0.016);

      // Commands execution is deferred, verify they are requested for removal
      expect(world.hasEntity(bullet)).toBe(false);
      expect(world.hasEntity(asteroid)).toBe(false);

      // Verify score is updated
      const state = game.getGameState();
      expect(state.score).toBe(20); // 20 points for large asteroid
    });

    it("should ignore lethal ship-asteroid collisions if ship is invulnerable", () => {
      const ship = createShip({ world, x: 100, y: 100 });
      const asteroid = createAsteroid({ world, x: 100, y: 100, size: "large" });

      // Make ship invulnerable
      world.addComponent(ship, {
        type: "Invulnerable",
        remaining: 3.0
      } as InvulnerableComponent);

      // Add collision event to ship
      const eventsComp = world.getComponent(ship, "CollisionEvents");
      eventsComp?.collisions.push({
        otherEntity: asteroid,
        normalX: 0,
        normalY: 0,
        depth: 0,
        contactPoints: []
      });

      // Update
      world.update(0.016);

      // Ship should NOT be destroyed and its lives should still be intact
      expect(world.hasEntity(ship)).toBe(true);
      const state = game.getGameState();
      expect(state.lives).toBe(3); // lives remain 3
    });

    it("should decrement life and respawn ship when hit by asteroid without invulnerability", () => {
      const ship = createShip({ world, x: 100, y: 100 });
      const asteroid = createAsteroid({ world, x: 100, y: 100, size: "large" });

      // Verify ship is NOT invulnerable initially
      expect(world.hasComponent(ship, "Invulnerable")).toBe(false);

      // Add collision event to ship
      const eventsComp = world.getComponent(ship, "CollisionEvents");
      eventsComp?.collisions.push({
        otherEntity: asteroid,
        normalX: 0,
        normalY: 0,
        depth: 0,
        contactPoints: []
      });

      // Update
      world.update(0.016);

      // Ship should be moved to center and be marked as invulnerable
      const transform = world.getComponent(ship, "Transform");
      const screen = world.getResource<{ width: number; height: number }>("ScreenConfig") || { width: 800, height: 600 };
      expect(transform?.x).toBe(screen.width / 2);
      expect(transform?.y).toBe(screen.height / 2);

      expect(world.hasComponent(ship, "Invulnerable")).toBe(true);

      const state = game.getGameState();
      expect(state.lives).toBe(2); // lives decremented from 3 to 2
    });
  });

  describe("AsteroidGameStateSystem", () => {
    it("should advance level and spawn next wave when all asteroids are cleared", () => {
      // Clear initially spawned asteroids
      const initialAsteroids = world.query("Asteroid");
      for (const entity of initialAsteroids) {
        world.getCommandBuffer().removeEntity(entity);
      }

      // Tick world to process deferred removals
      world.update(0.016);
      // Tick again to detect 0 asteroids and spawn next wave
      world.update(0.016);

      // Verify level advanced and next wave is spawned
      const state = game.getGameState();
      expect(state.level).toBe(2);

      const config = world.getResource<AsteroidConfig>("GameConfig");
      const expectedWaveSize = (config?.INITIAL_ASTEROID_COUNT ?? 0) + (2 - 1);
      const newAsteroids = world.query("Asteroid");
      // Level 2 spawns INITIAL_ASTEROID_COUNT + (level - 1) large asteroids.
      expect(newAsteroids.length).toBe(expectedWaveSize);
    });
  });

  describe("Asteroids Combo System Logic", () => {
    it("should initialize with 0 combo and 1x multiplier", () => {
      const ship = createShip({ world, x: 500, y: 500 });
      world.flush();

      const comboComp = world.getComponent(ship, "Combo");
      expect(comboComp).toBeDefined();
      expect(comboComp?.combo).toBe(0);
      expect(comboComp?.multiplier).toBe(1);

      const state = game.getGameState();
      expect(state.combo).toBe(0);
      expect(state.multiplier).toBe(1);
    });

    it("should increment combo and multiply score on asteroid destruction", () => {
      const ship = createShip({ world, x: 500, y: 500 });
      const bullet = createBullet({ world, x: 100, y: 100, vx: 0, vy: 0, ownerId: "local-0" });
      const asteroid = createAsteroid({ world, x: 100, y: 100, size: "small" }); // small worth 100 points
      world.flush();

      // Trigger bullet-asteroid collision
      const eventsComp = world.getComponent(bullet, "CollisionEvents");
      eventsComp?.collisions.push({
        otherEntity: asteroid,
        normalX: 0,
        normalY: 0,
        depth: 0,
        contactPoints: []
      });

      world.update(0.016);
      world.flush();

      // Combo component should have combo = 1, multiplier = 1 (1 + floor(1/5) = 1)
      const comboComp = world.getComponent(ship, "Combo");
      expect(comboComp?.combo).toBe(1);
      expect(comboComp?.multiplier).toBe(1);

      // Score should have updated by points * multiplier (100 * 1 = 100)
      const state = game.getGameState();
      expect(state.score).toBe(100);
      expect(state.combo).toBe(1);
      expect(state.multiplier).toBe(1);
    });

    it("should cap multiplier at MAX_MULTIPLIER", () => {
      const ship = createShip({ world, x: 500, y: 500 });
      world.flush();

      // Manually set combo to 50 (multiplier would be 1 + floor(50/5) = 11, capped at 10)
      world.mutateComponent(ship, "Combo", (c) => {
        c.combo = 50;
      });

      const bullet = createBullet({ world, x: 100, y: 100, vx: 0, vy: 0, ownerId: "local-0" });
      const asteroid = createAsteroid({ world, x: 100, y: 100, size: "small" }); // small worth 100 points
      world.flush();

      const eventsComp = world.getComponent(bullet, "CollisionEvents");
      eventsComp?.collisions.push({
        otherEntity: asteroid,
        normalX: 0,
        normalY: 0,
        depth: 0,
        contactPoints: []
      });

      world.update(0.016);
      world.flush();

      const comboComp = world.getComponent(ship, "Combo");
      expect(comboComp?.combo).toBe(51);
      expect(comboComp?.multiplier).toBe(10); // Capped at 10

      // Score gained is 100 * 10 = 1000
      const state = game.getGameState();
      expect(state.score).toBe(1000);
    });

    it("should decay combo over time", () => {
      const ship = createShip({ world, x: 500, y: 500 });
      world.flush();

      // Set some combo
      world.mutateComponent(ship, "Combo", (c) => {
        c.combo = 10;
        c.multiplier = 3;
        c.timerRemaining = 0.05; // 50ms remaining
      });

      // Update world by 0.1s (greater than remaining 0.05s)
      world.update(0.1);
      world.flush();

      const comboComp = world.getComponent(ship, "Combo");
      expect(comboComp?.combo).toBe(0);
      expect(comboComp?.multiplier).toBe(1);
    });

    it("should reset combo on life loss", () => {
      const ship = createShip({ world, x: 100, y: 100 });
      const asteroid = createAsteroid({ world, x: 100, y: 100, size: "large" });
      world.flush();

      // Set some combo on ship
      world.mutateComponent(ship, "Combo", (c) => {
        c.combo = 15;
        c.multiplier = 4;
        c.timerRemaining = 2.0;
      });

      // Trigger ship-asteroid collision
      const eventsComp = world.getComponent(ship, "CollisionEvents");
      eventsComp?.collisions.push({
        otherEntity: asteroid,
        normalX: 0,
        normalY: 0,
        depth: 0,
        contactPoints: []
      });

      world.update(0.016);
      world.flush();

      // Ship lives decremented, combo reset to 0
      const state = game.getGameState();
      expect(state.lives).toBe(2);
      expect(state.combo).toBe(0);
      expect(state.multiplier).toBe(1);

      const comboComp = world.getComponent(ship, "Combo");
      expect(comboComp?.combo).toBe(0);
      expect(comboComp?.multiplier).toBe(1);
    });
  });

  describe("Asteroids Redesigned Hyperspace Logic", () => {
    it("should maintain a single preview singularity entity ID across charging frames (AST-007)", () => {
      const ship = createShip({ world, x: 100, y: 100 });
      world.addComponent(ship, { type: "LocalPlayer" });
      // Prevent random hyperspace destinations from colliding with the wave-guard asteroid
      // and triggering a center respawn on the teleport tick.
      world.addComponent(ship, { type: "Invulnerable", remaining: 10 });
      world.addComponent(ship, {
        type: "Input",
        actions: ["hyperspace"],
        axes: {}
      });
      // C2 canonical path: drive hyperspace through setInputState (keyboard fusion).
      game.setInputState({ hyperspace: true });
      createAsteroid({ world, x: 700, y: 700, size: "large" });
      world.flush();

      // Frame 1: start prep
      world.update(0.016);
      world.flush();

      const shipComp1 = world.getComponent(ship, "Ship");
      const initialPreviewId = shipComp1?.hyperspacePreviewEntityId;
      expect(initialPreviewId).toBeDefined();

      // Run 10 subsequent frames during prep
      for (let i = 0; i < 10; i++) {
        world.update(0.016);
        world.flush();
        const currentShipComp = world.getComponent(ship, "Ship");
        expect(currentShipComp?.hyperspacePreviewEntityId).toBe(initialPreviewId);
      }
    });

    it("should charge hyperspace while holding key and render a transient preview singularity", () => {
      const ship = createShip({ world, x: 100, y: 100 });
      world.addComponent(ship, { type: "LocalPlayer" });
      // Prevent random hyperspace destinations from colliding with the wave-guard asteroid
      // and triggering a center respawn on the teleport tick.
      world.addComponent(ship, { type: "Invulnerable", remaining: 10 });
      world.addComponent(ship, {
        type: "Input",
        actions: ["hyperspace"],
        axes: {}
      });
      // C2 canonical path: drive hyperspace through setInputState (keyboard fusion).
      game.setInputState({ hyperspace: true });
      // Spawn a placeholder asteroid far away to prevent wave spawning
      createAsteroid({ world, x: 700, y: 700, size: "large" });
      world.flush();

      // Update 1 frame to trigger preparation
      world.update(0.016);
      world.flush();

      const shipComp = world.getComponent(ship, "Ship");
      expect(shipComp?.hyperspacePrepTime).toBeCloseTo(0.5, 4); // 0.5 on start
      expect(shipComp?.hyperspacePreviewX).toBeDefined();
      expect(shipComp?.hyperspacePreviewY).toBeDefined();

      // Verify that a visual preview entity has been created
      const renders = world.query("Render");
      const preview = renders.find(r => {
        const rc = world.getComponent(r, "Render");
        return rc?.shape === "singularity";
      });
      expect(preview).toBeDefined();

      const previewTrans = world.getComponent(preview!, "Transform");
      expect(previewTrans?.x).toBe(shipComp?.hyperspacePreviewX);
      expect(previewTrans?.y).toBe(shipComp?.hyperspacePreviewY);
    });

    it("should cancel hyperspace charging if key is released", () => {
      const ship = createShip({ world, x: 100, y: 100 });
      world.addComponent(ship, { type: "LocalPlayer" });
      // Prevent random hyperspace destinations from colliding with the wave-guard asteroid
      // and triggering a center respawn on the teleport tick.
      world.addComponent(ship, { type: "Invulnerable", remaining: 10 });
      world.addComponent(ship, {
        type: "Input",
        actions: ["hyperspace"],
        axes: {}
      });
      // C2 canonical path: drive hyperspace through setInputState (keyboard fusion).
      game.setInputState({ hyperspace: true });
      createAsteroid({ world, x: 700, y: 700, size: "large" });
      world.flush();

      // Charge for 1 frame
      world.update(0.016);
      world.flush();

      let shipComp = world.getComponent(ship, "Ship");
      expect(shipComp?.hyperspacePrepTime).toBeGreaterThan(0);

      // Release key (canonical path: clear hyperspace from the keyboard device state)
      game.setInputState({ hyperspace: false });

      world.update(0.016);
      world.flush();

      shipComp = world.getComponent(ship, "Ship");
      expect(shipComp?.hyperspacePrepTime).toBe(0);
      expect(shipComp?.hyperspacePreviewX).toBeUndefined();
    });

    it("should remove hyperspace preview singularity entity when charge completes", () => {
      const ship = createShip({ world, x: 100, y: 100 });
      world.addComponent(ship, { type: "LocalPlayer" });
      // Prevent random hyperspace destinations from colliding with the wave-guard asteroid
      // and triggering a center respawn on the teleport tick.
      world.addComponent(ship, { type: "Invulnerable", remaining: 10 });
      world.addComponent(ship, {
        type: "Input",
        actions: ["hyperspace"],
        axes: {}
      });
      // C2 canonical path: drive hyperspace through setInputState (keyboard fusion).
      game.setInputState({ hyperspace: true });
      createAsteroid({ world, x: 700, y: 700, size: "large" });
      world.flush();

      // Frame 1: starts charging and creates preview entity
      world.update(0.016);
      world.flush();

      let renders = world.query("Render");
      let preview = renders.find(r => {
        const rc = world.getComponent(r, "Render");
        return rc?.shape === "singularity";
      });
      expect(preview).toBeDefined();

      // Charge remaining frames until completion
      for (let i = 0; i < 35; i++) {
        world.update(0.016);
        world.flush();
      }

      // Preview entity must be removed from world
      renders = world.query("Render");
      preview = renders.find(r => {
        const rc = world.getComponent(r, "Render");
        return rc?.shape === "singularity";
      });
      expect(preview).toBeUndefined();
    });

    it("should teleport ship and apply cooldown when charge completes", () => {
      const ship = createShip({ world, x: 100, y: 100 });
      world.addComponent(ship, { type: "LocalPlayer" });
      // Prevent random hyperspace destinations from colliding with the wave-guard asteroid
      // and triggering a center respawn on the teleport tick.
      world.addComponent(ship, { type: "Invulnerable", remaining: 10 });
      world.addComponent(ship, {
        type: "Input",
        actions: ["hyperspace"],
        axes: {}
      });
      // C2 canonical path: drive hyperspace through setInputState (keyboard fusion).
      game.setInputState({ hyperspace: true });
      createAsteroid({ world, x: 700, y: 700, size: "large" });
      world.flush();

      // Charge for 1 frame to lock destination coordinates
      world.update(0.016);
      world.flush();

      const shipComp = world.getComponent(ship, "Ship");
      const targetX = shipComp?.hyperspacePreviewX;
      const targetY = shipComp?.hyperspacePreviewY;

      // Charge remaining frames (~31 frames for 0.5s prep time)
      for (let i = 0; i < 32; i++) {
        world.update(0.016);
        world.flush();
      }

      // Teleport complete! Transform matches destination, Velocity is zero, Cooldown is set
      const transform = world.getComponent(ship, "Transform");
      expect(transform?.x).toBe(targetX);
      expect(transform?.y).toBe(targetY);

      const velocity = world.getComponent(ship, "Velocity");
      expect(velocity?.vx).toBe(0);
      expect(velocity?.vy).toBe(0);

      const updatedShipComp = world.getComponent(ship, "Ship");
      expect(updatedShipComp?.hyperspaceCooldownRemaining).toBeGreaterThan(4.5);
      expect(updatedShipComp?.hyperspacePrepTime).toBe(0);
    });
  });

  describe("Asteroids Meta beneficial mutators", () => {
    it("should apply hyper_drift mutator: double thrust and set low friction", () => {
      // Mock GameConfig resource
      const initialConfig = { SHIP_THRUST: 150, FRICTION: 0.99 };
      world.setResource("GameConfig", initialConfig);

      BENEFICIAL_MUTATORS.hyper_drift.apply(world);

      const updatedConfig = world.getResource<AsteroidConfig & { FRICTION?: number }>("GameConfig");
      expect(updatedConfig?.SHIP_THRUST).toBe(300);
      expect(updatedConfig?.FRICTION).toBe(0.95);
    });

    it("should apply bouncing_bullets mutator and spawn bullets with bouncing boundaries", () => {
      const initialConfig = { BULLET_BOUNDARY_BEHAVIOR: "wrap" };
      world.setResource("GameConfig", initialConfig);

      BENEFICIAL_MUTATORS.bouncing_bullets.apply(world);

      const updatedConfig = world.getResource<AsteroidConfig & { BULLET_BOUNDARY_BEHAVIOR?: string }>("GameConfig");
      expect(updatedConfig?.BULLET_BOUNDARY_BEHAVIOR).toBe("bounce");

      // Spawn bullet, should have a Boundary component with mode = bounce
      const bullet = createBullet({ world, x: 100, y: 100, vx: 50, vy: 50 });
      world.flush();

      const boundary = world.getComponent(bullet, "Boundary");
      expect(boundary).toBeDefined();
      expect(boundary?.mode).toBe("bounce");
    });

    it("should fire bouncing pooled bullets during World.update() without direct structural mutation", () => {
      world.setResource("BulletPool", new BulletPool());
      world.setResource("GameConfig", {
        BULLET_BOUNDARY_BEHAVIOR: "wrap",
        BULLET_SPEED: 300,
        BULLET_TTL: 2.0,
        SHIP_SHOOT_COOLDOWN: 0.25
      });
      BENEFICIAL_MUTATORS.bouncing_bullets.apply(world);

      const shipEntity = createShip({ world, x: 100, y: 100 });
      world.addComponent(shipEntity, { type: "LocalPlayer" });
      world.addComponent(shipEntity, {
        type: "Input",
        actions: ["shoot"],
        axes: {}
      });
      // C2 canonical path (see above): drive shoot through setInputState.
      game.setInputState({ shoot: true });
      world.mutateComponent(shipEntity, "Ship", (s) => {
        s.shootCooldownRemaining = 0;
      });
      world.flush();

      expect(() => {
        world.update(0.016);
        world.flush();
      }).not.toThrow();

      const bullets = world.query("Bullet");
      expect(bullets.length).toBe(1);
      const boundary = world.getComponent(bullets[0], "Boundary");
      expect(boundary).toBeDefined();
      expect(boundary?.mode).toBe("bounce");
    });
  });
});
