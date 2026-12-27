import { World } from "@arcadekernel/core";
import { AsteroidsGame } from "../AsteroidsGame";
import { createAsteroid } from "../EntityFactory";
import { keplersGhostStoryGraph } from "../story/KeplersGhostGraph";
import { AsteroidsComponentRegistry, AsteroidsEventRegistry } from "../types/AsteroidRegistry";

/**
 * Typed pooled-component contract (type-debt phase 3).
 *
 * The `AsteroidPool` initializer attaches a `CollectibleComponent` (now typed via
 * the core `CollectibleComponent` interface — no `as Component` recovery casts) to
 * story-mode asteroids, and leaves non-story asteroids without one. These tests pin
 * the exact runtime shape so the type-level cleanup cannot silently drift the
 * emitted component. `createAsteroid` delegates to the registered `AsteroidPool`,
 * so acquisition runs the pool initializer under test.
 */
describe("AsteroidPool Collectible contract", () => {
  let game: AsteroidsGame;
  let world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>;

  afterEach(() => {
    game.destroy();
  });

  describe("story mode", () => {
    beforeEach(async () => {
      game = new AsteroidsGame({
        headless: true,
        gameOptions: {
          mode: "story",
          storyGraph: keplersGhostStoryGraph
        }
      });
      await game.init();
      world = game.getWorld();
      world.gameplayRandom.unlock();
    });

    it("attaches Collectible with the exact runtime shape on pool acquisition", () => {
      const asteroid = createAsteroid({ world, x: 100, y: 200, size: "large" });
      world.flush();

      const collectible = world.getComponent(asteroid, "Collectible");
      expect(collectible).toBeDefined();
      expect(collectible?.type).toBe("Collectible");
      expect(collectible?.kind).toBe("story_fragment");
      expect(collectible?.value).toBe(1);
      expect(collectible?.persistent).toBe(true);
      expect(collectible?.collectOnce).toBe(true);
      expect(collectible?.id).toBe("asteroid_fragment_large_100_200");
    });

    it("derives the Collectible id from the size/x/y acquisition params", () => {
      const asteroid = createAsteroid({ world, x: 42, y: 1337, size: "small" });
      world.flush();

      const collectible = world.getComponent(asteroid, "Collectible");
      expect(collectible?.id).toBe("asteroid_fragment_small_42_1337");
    });
  });

  describe("deathmatch (non-story) mode", () => {
    beforeEach(async () => {
      game = new AsteroidsGame({ headless: true });
      await game.init();
      world = game.getWorld();
      world.gameplayRandom.unlock();
    });

    it("does not attach Collectible on pool acquisition", () => {
      const asteroid = createAsteroid({ world, x: 100, y: 200, size: "large" });
      world.flush();

      expect(world.hasComponent(asteroid, "Collectible")).toBe(false);
    });
  });
});