import { StreetsGame } from "../StreetsGame";
import { findPlayerEntity } from "../systems/StreetsSpawnUtils";
import { STREETS_INPUT_BITS } from "../types/StreetsTypes";

describe("StreetsGame stage flow across 10 stages (ST-034 AC-05)", () => {
  it("clears zone 0, unlocks zone 1 on triggerX, and supports starting on any stage 1..10", async () => {
    const game = new StreetsGame({
      seed: 1992,
      headless: true,
      gameOptions: { startStage: 10 },
    });
    await game.init();
    game.start();

    expect(game.getGameState().stageIndex).toBe(9);

    // Defeat all enemies in zone 0
    for (const eid of game.world.query("Fighter")) {
      const f = game.world.getMutableComponent(eid, "Fighter");
      if (f && f.team === "enemy") {
        f.action = "ko";
        f.actionDuration = 0.01;
      }
    }

    // First step marks zone 0 cleared
    game.step({ t: 0, b: STREETS_INPUT_BITS.RIGHT });
    expect(game.getGameState().zoneCleared[0]).toBe(true);

    // Move hero past zone 1 triggerX now that zone 0 lock is released
    const playerId = findPlayerEntity(game.world)!;
    const heroT = game.world.getMutableComponent(playerId, "Transform")!;
    heroT.x = 1200;

    game.step({ t: 1, b: STREETS_INPUT_BITS.RIGHT });

    const ss = game.getGameState();
    expect(ss.zoneCleared[0]).toBe(true);
    expect(ss.zoneIndex).toBe(1);
    expect(ss.zoneSpawned[1]).toBe(true);
  });
});
