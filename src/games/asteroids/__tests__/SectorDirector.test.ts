import { AsteroidsGame } from "@arcadekernel/games";
import { getSectorSpec } from "../../../../packages/games/src/asteroids/levels/sectorCatalog";

describe("Asteroids SectorDirectorSystem & deterministic spawns (ST-037 AC-01, AC-03, AC-05)", () => {
  it("leaves classic mode untouched when sectorId is omitted", async () => {
    const game = new AsteroidsGame({ seed: 4201, headless: true });
    await game.init();
    expect(game.world.query("SectorState").length).toBe(0);
    expect(game.world.query("Asteroid").length).toBeGreaterThan(0);
  });

  it("spawns deterministic sector asteroids, mines, and UFOs on interval", async () => {
    const run = async (seed: number, sectorId: number) => {
      const game = new AsteroidsGame({
        seed,
        headless: true,
        gameOptions: { sectorId },
      });
      await game.init();
      game.start();
      for (let t = 0; t < 120; t++) {
        game.step({ t, b: 0 });
      }
      return game.hash();
    };

    const h1 = await run(4201, 4);
    const h2 = await run(4201, 4);
    expect(h1).toBe(h2);

    const spec4 = getSectorSpec(4);
    const game4 = new AsteroidsGame({
      seed: 4201,
      headless: true,
      gameOptions: { sectorId: 4 },
    });
    await game4.init();
    expect(game4.world.query("Asteroid").length).toBe(spec4.asteroidCount);
    expect(game4.world.query("SectorMine").length).toBe(spec4.mineCount);
  });

  it("spawns a UFO when ufoChance=1 and ufoInterval ticks elapse", async () => {
    const spec = getSectorSpec(10);
    const game = new AsteroidsGame({
      seed: 777,
      headless: true,
      gameOptions: {
        sectorId: 10,
        sectorSpecs: [
          ...Array.from({ length: 9 }, (_, i) => getSectorSpec(i + 1)),
          { ...spec, ufoInterval: 1, ufoChance: 1 },
        ],
      },
    });
    await game.init();
    game.start();

    for (let t = 0; t < 65; t++) {
      game.step({ t, b: 0 });
    }

    const sector = game.world.getComponent(game.world.query("SectorState")[0]!, "SectorState");
    expect(sector?.ufosSpawned).toBeGreaterThanOrEqual(1);
    expect(game.world.query("Ufo").length).toBeGreaterThanOrEqual(1);
  });
});
