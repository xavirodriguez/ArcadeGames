import { BaseGame } from "@arcadekernel/core";
import { ShogunGame } from "../ShogunGame";
import { ShogunInputSystem } from "../systems/ShogunInputSystem";
import { ShogunPhysicsSystem } from "../systems/ShogunPhysicsSystem";
import { ShogunFugitiveSystem } from "../systems/ShogunFugitiveSystem";
import { ShogunTrafficSystem } from "../systems/ShogunTrafficSystem";
import { ShogunRaceRulesSystem } from "../systems/ShogunRaceRulesSystem";
import { SHOGUN_INPUT_BITS } from "../types/ShogunTypes";

describe("ShogunGame registration & config (ST-033 AC-01, AC-06)", () => {
  it("extends BaseGame and preserves studio default config", async () => {
    const game = new ShogunGame({ seed: 1600, headless: true });
    expect(game).toBeInstanceOf(BaseGame);
    await game.init();

    const cfg = game.getConfig();
    expect(cfg).toEqual({
      maxSpeed: 8800,
      trafficDensity: 1,
      fugitiveSpeed: 6400,
      curveFactor: 1,
      startBiome: 0,
      timeScale: 1,
    });
  });

  it("registers all Shogun systems in expected SystemPhases", async () => {
    const game = new ShogunGame({ seed: 1600, headless: true });
    await game.init();

    const systems = game.world.schedule.getSystems();

    expect(systems.some((s) => s instanceof ShogunInputSystem)).toBe(true);
    expect(systems.some((s) => s instanceof ShogunPhysicsSystem)).toBe(true);
    expect(systems.some((s) => s instanceof ShogunFugitiveSystem)).toBe(true);
    expect(systems.some((s) => s instanceof ShogunTrafficSystem)).toBe(true);
    expect(systems.some((s) => s instanceof ShogunRaceRulesSystem)).toBe(true);
  });

  it("decrements tick timer and advances playerZ on accelerate input", async () => {
    const game = new ShogunGame({ seed: 1600, headless: true });
    await game.init();
    game.start();

    const initial = game.getGameState();
    expect(initial.timeLeftTicks).toBe(4680);

    for (let t = 0; t < 60; t++) {
      game.step({ t, b: SHOGUN_INPUT_BITS.ACCELERATE });
    }

    const after = game.getGameState();
    expect(after.timeLeftTicks).toBe(4620);
    expect(after.playerZ).toBeGreaterThan(initial.playerZ);
    expect(after.speed).toBeGreaterThan(initial.speed);
  });
});
