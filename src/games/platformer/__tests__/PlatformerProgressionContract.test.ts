import { RunState } from "@arcadekernel/core";
import { PlatformerGame } from "../PlatformerGame";
import { PLATFORMER_CAMPAIGN_LEVELS, resolvePlatformerLevelSequence } from "../levels/LevelCatalog";

describe("Platformer Option 2 Multi-Level Progression & Contract", () => {
  it("resolves classic, individual levels 01-04, locomotion, and 4-level campaign sequences", () => {
    expect(PLATFORMER_CAMPAIGN_LEVELS).toHaveLength(4);
    expect(resolvePlatformerLevelSequence("classic").map((l) => l.id)).toEqual(["level-01"]);
    expect(resolvePlatformerLevelSequence("level-02").map((l) => l.id)).toEqual(["level-02"]);
    expect(resolvePlatformerLevelSequence("level-03").map((l) => l.id)).toEqual(["level-03"]);
    expect(resolvePlatformerLevelSequence("level-04").map((l) => l.id)).toEqual(["level-04"]);
    expect(resolvePlatformerLevelSequence("locomotion").map((l) => l.id)).toEqual(["locomotion"]);
    expect(resolvePlatformerLevelSequence("campaign").map((l) => l.id)).toEqual([
      "level-01",
      "level-02",
      "level-03",
      "level-04"
    ]);
  });

  it("advances through campaign levels 1 -> 4 with stage_cleared and emits level:completed + game:over only on final goal", async () => {
    const game = new PlatformerGame({ seed: 41873, gameOptions: { levelSet: "campaign" } });
    await game.init();

    const bus = game.getEventBus();
    const stageCleared: number[] = [];
    const levelCompleted: number[] = [];
    const gameOverPayloads: Array<Record<string, unknown>> = [];

    bus.on("platformer:stage_cleared", (payload: unknown) => {
      stageCleared.push((payload as { level: number }).level);
    });
    bus.on("level:completed", (payload: unknown) => {
      levelCompleted.push((payload as { level: number }).level);
    });
    bus.on("game:over", (payload: unknown) => {
      gameOverPayloads.push(payload as Record<string, unknown>);
    });

    try {
      expect(game.getGameState().level).toBe(1);
      expect(game.getGameState().totalLevels).toBe(4);
      expect(game.getGameState().isVictory).toBe(false);

      // Simulate banking a temporal collectible on level 1 and activating a checkpoint
      const runState = game.getWorld().getResource<RunState>("RunState")!;
      runState.collectedTemporalIds.push("frag_intro_1");
      runState.activeCheckpoint = "cp_midway";

      // Advance levels 1, 2, 3 by placing player at the goal
      for (let expectedLevel = 1; expectedLevel <= 3; expectedLevel++) {
        const world = game.getWorld();
        const goalEntity = world.query("LevelGoal")[0];
        const playerEntity = world.query("PlatformerInput")[0];
        const goalTrans = world.getComponent(goalEntity, "Transform")!;

        world.mutateComponent(playerEntity, "Transform", (t) => {
          t.x = goalTrans.x;
          t.y = goalTrans.y;
          t.worldX = goalTrans.x;
          t.worldY = goalTrans.y;
        });

        game.update(1 / 60);

        const nextState = game.getGameState();
        expect(nextState.level).toBe(expectedLevel + 1);
        expect(nextState.isGameOver).toBe(false);
        expect(nextState.isVictory).toBe(false);
        expect(levelCompleted).toEqual([]);
        expect(gameOverPayloads).toEqual([]);

        // Verify viewport dimensions stay locked to 800x600 across level reloads
        const cfg = game.getWorld().getResource<{ viewportWidth?: number; viewportHeight?: number }>("GameConfig");
        expect(cfg?.viewportWidth).toBe(800);
        expect(cfg?.viewportHeight).toBe(600);
      }

      expect(stageCleared).toEqual([1, 2, 3]);
      // Temporal score from level 1 (10 pts) stays banked across transitions and checkpoint resets
      expect(game.getGameState().score).toBe(10);
      expect(game.getWorld().getResource<RunState>("RunState")?.activeCheckpoint).toBeNull();

      // Complete final level 4
      const finalWorld = game.getWorld();
      const finalGoal = finalWorld.query("LevelGoal")[0];
      const finalPlayer = finalWorld.query("PlatformerInput")[0];
      const finalGoalTrans = finalWorld.getComponent(finalGoal, "Transform")!;

      finalWorld.mutateComponent(finalPlayer, "Transform", (t) => {
        t.x = finalGoalTrans.x;
        t.y = finalGoalTrans.y;
        t.worldX = finalGoalTrans.x;
        t.worldY = finalGoalTrans.y;
      });

      game.update(1 / 60);

      expect(levelCompleted).toEqual([4]);
      expect(gameOverPayloads).toHaveLength(1);
      expect(gameOverPayloads[0].completed).toBe(true);
      expect(gameOverPayloads[0].isVictory).toBe(true);
      expect(game.isGameOver()).toBe(true);
      expect(game.getGameState().isVictory).toBe(true);

      const miniResult = game.getMiniGameResult({ runId: "run_test", gameId: "platformer" });
      expect(miniResult.completed).toBe(true);
      expect(miniResult.score).toBe(10);
    } finally {
      game.destroy();
    }
  });

  it("ends with game:over (isVictory=false) and no level:completed when all lives are lost", async () => {
    const game = new PlatformerGame({ seed: 41873, gameOptions: { levelSet: "classic" } });
    await game.init();

    const bus = game.getEventBus();
    const levelCompleted: unknown[] = [];
    const gameOverPayloads: Array<Record<string, unknown>> = [];

    bus.on("level:completed", (payload: unknown) => levelCompleted.push(payload));
    bus.on("game:over", (payload: unknown) => gameOverPayloads.push(payload as Record<string, unknown>));

    try {
      const world = game.getWorld();
      const runState = world.getResource<RunState>("RunState")!;
      runState.lives = 1;

      const playerEntity = world.query("PlatformerInput")[0];
      world.mutateComponent(playerEntity, "Health", (h) => {
        h.current = 0;
      });

      game.update(1 / 60);

      expect(game.isGameOver()).toBe(true);
      expect(game.getGameState().isVictory).toBe(false);
      expect(game.getGameState().lives).toBe(0);
      expect(levelCompleted).toHaveLength(0);
      expect(gameOverPayloads).toHaveLength(1);
      expect(gameOverPayloads[0].completed).toBe(false);
      expect(gameOverPayloads[0].isVictory).toBe(false);

      const miniResult = game.getMiniGameResult({ runId: "run_loss", gameId: "platformer" });
      expect(miniResult.completed).toBe(false);
    } finally {
      game.destroy();
    }
  });
});
