import { BaseGame } from "@arcadekernel/core";
import { StreetsGame } from "../StreetsGame";
import { StreetsCombatRulesSystem } from "../systems/StreetsCombatRulesSystem";
import { StreetsEnemyAISystem } from "../systems/StreetsEnemyAISystem";
import { StreetsFighterSystem } from "../systems/StreetsFighterSystem";
import { StreetsInputSystem } from "../systems/StreetsInputSystem";
import { StreetsStageFlowSystem } from "../systems/StreetsStageFlowSystem";
import { STREETS_INPUT_BITS } from "../types/StreetsTypes";

describe("StreetsGame registration & config (ST-034 AC-01, AC-07)", () => {
  it("extends BaseGame and preserves studio default config", async () => {
    const game = new StreetsGame({ seed: 1992, headless: true });
    expect(game).toBeInstanceOf(BaseGame);
    await game.init();

    expect(game.getConfig()).toEqual({
      playerSpeed: 215,
      damageMult: 1,
      enemySpeed: 110,
      enemyHpMult: 1,
      timeScale: 1,
      startStage: 1,
    });
  });

  it("registers all Streets systems", async () => {
    const game = new StreetsGame({ seed: 1992, headless: true });
    await game.init();

    const systems = game.world.schedule.getSystems();
    expect(systems.some((s) => s instanceof StreetsInputSystem)).toBe(true);
    expect(systems.some((s) => s instanceof StreetsFighterSystem)).toBe(true);
    expect(systems.some((s) => s instanceof StreetsEnemyAISystem)).toBe(true);
    expect(systems.some((s) => s instanceof StreetsCombatRulesSystem)).toBe(true);
    expect(systems.some((s) => s instanceof StreetsStageFlowSystem)).toBe(true);
  });

  it("advances player position and combo attacks on input", async () => {
    const game = new StreetsGame({ seed: 1992, headless: true });
    await game.init();
    game.start();

    for (let t = 0; t < 30; t++) {
      game.step({ t, b: STREETS_INPUT_BITS.RIGHT });
    }
    game.step({ t: 30, b: STREETS_INPUT_BITS.ATTACK });

    const fighters = game.world.query("Fighter");
    const hero = fighters
      .map((id) => game.world.getComponent(id, "Fighter"))
      .find((f) => f?.team === "player");
    expect(hero?.action).toBe("attack");
    expect(hero?.attackKind).toBe("jab");
  });
});
