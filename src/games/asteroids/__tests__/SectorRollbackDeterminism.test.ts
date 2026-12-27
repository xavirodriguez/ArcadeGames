import { InMemoryStorageAdapter } from "@arcadekernel/gameplay-kit";
import { AsteroidsGame } from "@arcadekernel/games";
import { runWithUnlockedRandomAndMutators } from "../../../../packages/games/src/shared/configHelper";
import { readSectorProgress } from "../../../../packages/games/src/asteroids/systems/SectorProgressSystem";

describe("Asteroids sector rollback determinism & side-effect guards (ST-037 AC-05, AC-06)", () => {
  it("replays crystal score bonus and swarm split identically when world.isReSimulating is true", async () => {
    const createSectorGame = async () => {
      const game = new AsteroidsGame({
        seed: 9012,
        headless: true,
        gameOptions: { sectorId: 6 },
      });
      await game.init();
      game.start();
      return game;
    };

    const gLive = await createSectorGame();
    const gResim = await createSectorGame();

    const configureVariants = (game: AsteroidsGame) => {
      const asteroids = game.world.query("Asteroid");
      const first = asteroids[0]!;
      const second = asteroids[1]!;
      game.world.addComponent(first, {
        type: "AsteroidVariant",
        variant: "crystal",
        hp: 1,
        maxHp: 1,
        tier: 2,
      });
      game.world.addComponent(second, {
        type: "AsteroidVariant",
        variant: "swarm",
        hp: 1,
        maxHp: 1,
        tier: 3,
      });
      return { first, second };
    };

    const liveTargets = configureVariants(gLive);
    const resimTargets = configureVariants(gResim);

    const liveEffects: string[] = [];
    const resimEffects: string[] = [];
    gLive.world.getEventBus().on("sector:variant_effect", (ev) => {
      liveEffects.push((ev as { variant: string }).variant);
    });
    gResim.world.getEventBus().on("sector:variant_effect", (ev) => {
      resimEffects.push((ev as { variant: string }).variant);
    });

    runWithUnlockedRandomAndMutators(gLive.world, undefined, () => {
      gLive.world.getEventBus().emit("asteroid:destroyed", {
        entity: liveTargets.first,
        size: "medium",
        x: 200,
        y: 200,
      });
      gLive.world.getEventBus().emit("asteroid:destroyed", {
        entity: liveTargets.second,
        size: "large",
        x: 320,
        y: 240,
      });
    });

    gResim.world.isReSimulating = true;
    runWithUnlockedRandomAndMutators(gResim.world, undefined, () => {
      gResim.world.getEventBus().emit("asteroid:destroyed", {
        entity: resimTargets.first,
        size: "medium",
        x: 200,
        y: 200,
      });
      gResim.world.getEventBus().emit("asteroid:destroyed", {
        entity: resimTargets.second,
        size: "large",
        x: 320,
        y: 240,
      });
    });

    gLive.step({ t: 0, b: 0 });
    gResim.step({ t: 0, b: 0 });
    gResim.world.isReSimulating = false;

    expect(gResim.hash()).toBe(gLive.hash());
    expect(liveEffects).toEqual(["crystal", "swarm"]);
    expect(resimEffects).toEqual([]);
  });

  it("suppresses SectorStorage writes and sector:completed events during rollback resimulation", async () => {
    const storage = new InMemoryStorageAdapter();
    const game = new AsteroidsGame({
      seed: 555,
      headless: true,
      gameOptions: { sectorId: 5 },
    });
    await game.init();
    game.world.setResource("SectorStorage", storage);
    game.start();

    let completedEvents = 0;
    game.world.getEventBus().on("sector:completed", () => {
      completedEvents += 1;
    });

    const snap = game.snapshot();

    for (const a of [...game.world.query("Asteroid")]) {
      game.world.removeEntity(a);
    }
    for (const b of [...game.world.query("SectorBoss")]) {
      game.world.removeEntity(b);
    }

    game.world.isReSimulating = true;
    game.step({ t: 0, b: 0 });
    game.world.isReSimulating = false;

    await new Promise((r) => setTimeout(r, 10));
    const savedDuringResim = await readSectorProgress(storage);
    expect(savedDuringResim.completedSectors).toEqual([]);
    expect(completedEvents).toBe(0);

    game.restore(snap);
    for (const a of [...game.world.query("Asteroid")]) {
      game.world.removeEntity(a);
    }
    for (const b of [...game.world.query("SectorBoss")]) {
      game.world.removeEntity(b);
    }
    game.step({ t: 0, b: 0 });

    await new Promise((r) => setTimeout(r, 10));
    const savedLive = await readSectorProgress(storage);
    expect(savedLive.completedSectors).toContain(5);
    expect(completedEvents).toBe(1);
  });
});
