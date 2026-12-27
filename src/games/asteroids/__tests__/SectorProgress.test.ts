import { InMemoryStorageAdapter } from "@arcadekernel/gameplay-kit";
import { AsteroidsGame } from "@arcadekernel/games";
import { readSectorProgress } from "../../../../packages/games/src/asteroids/systems/SectorProgressSystem";

describe("Asteroids SectorProgressSystem & snapshot round-trip (ST-037 AC-04, AC-06)", () => {
  it("spawns boss for sector 5, persists unlock via StorageAdapter on clear, and supports snapshot round-trip", async () => {
    const storage = new InMemoryStorageAdapter();
    const game = new AsteroidsGame({
      seed: 555,
      headless: true,
      gameOptions: { sectorId: 5 },
    });
    await game.init();
    game.world.setResource("SectorStorage", storage);
    game.start();

    const bossIds = game.world.query("SectorBoss");
    expect(bossIds.length).toBe(1);
    const boss = game.world.getComponent(bossIds[0]!, "SectorBoss");
    expect(boss?.name).toBe("Fragata Corsaria");
    expect(boss?.hp).toBe(14);

    const snap = game.snapshot();
    const hash = game.hash();
    const game2 = new AsteroidsGame({
      seed: 555,
      headless: true,
      gameOptions: { sectorId: 5 },
    });
    await game2.init();
    game2.start();
    game2.restore(snap);
    expect(game2.hash()).toBe(hash);

    for (const a of [...game.world.query("Asteroid")]) {
      game.world.removeEntity(a);
    }
    for (const b of [...game.world.query("SectorBoss")]) {
      game.world.removeEntity(b);
    }

    game.step({ t: 0, b: 0 });

    const sector = game.world.getComponent(game.world.query("SectorState")[0]!, "SectorState");
    expect(sector?.completed).toBe(true);
    await new Promise((r) => setTimeout(r, 10));
    const saved = await readSectorProgress(storage);
    expect(saved.completedSectors).toContain(5);
    expect(saved.unlocks).toContain("Cañón Triple");
  });
});
