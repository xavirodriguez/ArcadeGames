import { AsteroidsGame } from "../AsteroidsGame";
import { createAsteroid } from "../EntityFactory";
import type { AsteroidConfig } from "../types/AsteroidConfigSchema";

describe("Asteroids spawn & respawn world-size isolation", () => {
  const originalWindow = globalThis.window;
  let game: AsteroidsGame | undefined;

  afterEach(() => {
    if (game) {
      game.destroy();
      game = undefined;
    }
    if (originalWindow === undefined) {
      Reflect.deleteProperty(globalThis, "window");
    } else {
      Object.defineProperty(globalThis, "window", {
        value: originalWindow,
        configurable: true,
        writable: true,
      });
    }
  });

  it("spawns ship at world center (400, 300) when ScreenConfig is 1920x1080 and world is 800x600", async () => {
    Object.defineProperty(globalThis, "window", {
      value: {
        innerWidth: 1920,
        innerHeight: 1080,
        devicePixelRatio: 1,
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      },
      configurable: true,
      writable: true,
    });

    game = new AsteroidsGame({ headless: true });
    await game.init();

    const world = game.getWorld();
    const screen = world.getResource<{ width: number; height: number }>("ScreenConfig");
    expect(screen?.width).toBe(1920);
    expect(screen?.height).toBe(1080);

    const ships = world.query("LocalPlayer", "Transform");
    expect(ships).toHaveLength(1);
    const shipTransform = world.getComponent(ships[0], "Transform");
    expect(shipTransform?.x).toBe(400);
    expect(shipTransform?.y).toBe(300);
  });

  it("respawns ship at world center (400, 300) instead of ScreenConfig (1920, 1080) center", async () => {
    game = new AsteroidsGame({ headless: true, gameOptions: { seed: 42 } });
    await game.init();

    const world = game.getWorld();
    world.gameplayRandom.unlock();
    const existingConfig = world.getResource<AsteroidConfig>("GameConfig");
    expect(existingConfig).toBeDefined();
    world.setResource("ScreenConfig", { width: 1920, height: 1080 });
    world.setResource("GameConfig", {
      ...existingConfig,
      worldWidth: 800,
      worldHeight: 600,
    });

    const ships = world.query("LocalPlayer", "Transform");
    expect(ships).toHaveLength(1);
    const ship = ships[0];

    world.mutateComponent(ship, "Transform", (t) => {
      t.x = 120;
      t.y = 90;
    });
    const asteroid = createAsteroid({ world, x: 120, y: 90, size: "large" });

    const eventsComp = world.getComponent(ship, "CollisionEvents");
    eventsComp?.collisions.push({
      otherEntity: asteroid,
      normalX: 0,
      normalY: 0,
      depth: 0,
      contactPoints: [],
    });

    world.update(0.016);

    const transform = world.getComponent(ship, "Transform");
    expect(transform?.x).toBe(400);
    expect(transform?.y).toBe(300);
    expect(world.hasComponent(ship, "Invulnerable")).toBe(true);
    expect(game.getGameState().lives).toBe(2);
  });

  it("loses only 1 life when colliding with two overlapping asteroids in the same tick", async () => {
    game = new AsteroidsGame({ headless: true, gameOptions: { seed: 42 } });
    await game.init();

    const world = game.getWorld();
    world.gameplayRandom.unlock();
    const ships = world.query("LocalPlayer", "Transform");
    expect(ships).toHaveLength(1);
    const ship = ships[0];

    let destroyedEvents = 0;
    world.getEventBus()?.on("ship:destroyed", () => {
      destroyedEvents += 1;
    });

    world.mutateComponent(ship, "Transform", (t) => {
      t.x = 120;
      t.y = 90;
      t.dirty = true;
    });

    const asteroidA = createAsteroid({ world, x: 120, y: 90, size: "large" });
    const asteroidB = createAsteroid({ world, x: 120, y: 90, size: "large" });
    expect(asteroidA).not.toBe(asteroidB);

    world.update(0.016);
    world.getEventBus()?.flushDeferred();

    expect(game.getGameState().lives).toBe(2);
    expect(world.hasComponent(ship, "Invulnerable")).toBe(true);
    expect(destroyedEvents).toBe(1);
  });
});
