import { AsteroidsGame } from "@arcadekernel/games";
import { runWithUnlockedRandomAndMutators } from "../../../../packages/games/src/shared/configHelper";
import { absorbMetalAsteroidHit } from "../../../../packages/games/src/asteroids/systems/AsteroidVariantSystem";

describe("Asteroids AsteroidVariantSystem (ST-037 AC-02)", () => {
  it("handles metal armor absorption and swarm split", async () => {
    const game = new AsteroidsGame({
      seed: 123,
      headless: true,
      gameOptions: { sectorId: 6 },
    });
    await game.init();
    game.start();

    const asteroids = game.world.query("Asteroid");
    const target = asteroids[0]!;

    game.world.addComponent(target, {
      type: "AsteroidVariant",
      variant: "metal",
      hp: 2,
      maxHp: 2,
      tier: 3,
    });
    expect(absorbMetalAsteroidHit(game.world, target)).toBe(true);
    expect(absorbMetalAsteroidHit(game.world, target)).toBe(false);

    game.world.addComponent(target, {
      type: "AsteroidVariant",
      variant: "swarm",
      hp: 1,
      maxHp: 1,
      tier: 3,
    });
    const beforeCount = game.world.query("Asteroid").length;
    runWithUnlockedRandomAndMutators(game.world, undefined, () => {
      game.world.getEventBus().emit("asteroid:destroyed", {
        entity: target,
        size: "large",
        x: 300,
        y: 300,
      });
    });
    game.step({ t: 0, b: 0 });
    expect(game.world.query("Asteroid").length).toBeGreaterThanOrEqual(beforeCount + 2);
  });
});
