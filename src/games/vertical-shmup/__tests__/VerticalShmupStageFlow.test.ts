import { VerticalShmupGame } from "../VerticalShmupGame";
import { createEnemy } from "../EntityFactory";
import { parseShmupStageConfig, SHMUP_BOSS_RESULT_RESOURCE } from "../types/ShmupStageSchema";
import stage1Raw from "../config/stage-1.json";

const SHORT_STAGE = {
  stageId: "stage-test",
  sections: [
    { id: "A", durationTicks: 10, waveTableRef: "test-a" },
    { id: "B", durationTicks: 20, waveTableRef: "test-b", midBossGate: true },
    { id: "C", durationTicks: 10, waveTableRef: "test-c" }
  ],
  boss: { ref: "test-boss", warningTicks: 5 },
  timeoutPolicy: { bossTimeoutTicks: 600 }
};

const SHORT_STAGE_NO_GATE = {
  ...SHORT_STAGE,
  stageId: "stage-test-open",
  sections: [
    { id: "A", durationTicks: 10, waveTableRef: "test-a" },
    { id: "B", durationTicks: 10, waveTableRef: "test-b", midBossGate: false },
    { id: "C", durationTicks: 10, waveTableRef: "test-c" }
  ]
};

describe("VerticalShmup Stage 1 flow (ST-091A)", () => {
  const games: VerticalShmupGame[] = [];

  afterEach(() => {
    for (const game of games.splice(0)) {
      game.destroy();
    }
  });

  async function createGame(gameOptions: Record<string, unknown>): Promise<VerticalShmupGame> {
    const game = new VerticalShmupGame({ headless: true, manualLoop: true, gameOptions });
    games.push(game);
    await game.init();
    return game;
  }

  function runTicks(game: VerticalShmupGame, ticks: number): void {
    for (let i = 0; i < ticks; i++) {
      game.update(1 / 60);
    }
  }

  function stageState(game: VerticalShmupGame) {
    const state = game.world.getSingleton("ShmupGameState");
    if (!state) throw new Error("Expected ShmupGameState singleton");
    return state;
  }

  function systemNames(game: VerticalShmupGame): string[] {
    return game.world.schedule.getSystems().map((system) => system.constructor.name);
  }

  describe("AC-01: system registration", () => {
    it("registers StageRuntimeSystem and excludes the endless spawner in slice mode", async () => {
      const game = await createGame({ seed: 1, sliceMode: true });
      const names = systemNames(game);
      expect(names).toContain("StageRuntimeSystem");
      expect(names).not.toContain("ShmupSpawnSystem");
      expect(stageState(game)).toMatchObject({
        stageId: "stage-1",
        stageSection: "A",
        stageTick: 0,
        sectionTick: 0,
        stageResult: null
      });
    });

    it("keeps the endless spawner and no stage runtime when sliceMode is absent", async () => {
      const game = await createGame({ seed: 1 });
      const names = systemNames(game);
      expect(names).toContain("ShmupSpawnSystem");
      expect(names).not.toContain("StageRuntimeSystem");
      expect(stageState(game).stageSection).toBeUndefined();
    });

    it("fails fast at load when the stage schema is invalid", async () => {
      const invalid = new VerticalShmupGame({
        headless: true,
        manualLoop: true,
        gameOptions: {
          seed: 1,
          sliceMode: true,
          stageConfig: { ...SHORT_STAGE, sections: [...SHORT_STAGE.sections].reverse() }
        }
      });
      await expect(invalid.init()).rejects.toThrow();
      // The game never finished initializing; destroy only releases partial state.
      try {
        invalid.destroy();
      } catch {
        // Partial-init cleanup: nothing was started, so there is nothing to release.
      }
    });

    it("validates the bundled Stage 1 schema and rejects malformed definitions", () => {
      const stage = parseShmupStageConfig(stage1Raw);
      expect(stage.stageId).toBe("stage-1");
      expect(stage.sections.map((section) => section.id)).toEqual(["A", "B", "C"]);
      expect(stage.sections[1].midBossGate).toBe(true);

      expect(() => parseShmupStageConfig({ ...SHORT_STAGE, stageId: "" })).toThrow();
      expect(() =>
        parseShmupStageConfig({
          ...SHORT_STAGE,
          sections: [
            { id: "A", durationTicks: 0, waveTableRef: "test-a" },
            SHORT_STAGE.sections[1],
            SHORT_STAGE.sections[2]
          ]
        })
      ).toThrow();
      expect(() =>
        parseShmupStageConfig({ ...SHORT_STAGE, boss: { ref: "", warningTicks: 5 } })
      ).toThrow();
      expect(() => parseShmupStageConfig(null)).toThrow();
    });
  });

  describe("AC-02: deterministic section advancement", () => {
    it("advances A->B exactly once at the scheduled tick for seeds 1..10", async () => {
      for (let seed = 1; seed <= 10; seed++) {
        const game = await createGame({ seed, sliceMode: true, stageConfig: SHORT_STAGE });
        const transitions: Array<{ section: string; stageTick: number }> = [];
        game.world.getEventBus()?.on("shmup:stage_section", (event) => {
          transitions.push(event);
        });

        runTicks(game, 9);
        expect(stageState(game)).toMatchObject({ stageSection: "A", stageTick: 9 });
        expect(transitions).toEqual([]);

        runTicks(game, 1);
        expect(stageState(game)).toMatchObject({ stageSection: "B", stageTick: 10, sectionTick: 0 });
        expect(transitions).toEqual([{ section: "B", stageTick: 10 }]);

        runTicks(game, 5);
        expect(transitions).toHaveLength(1);
      }
    });

    it("holds section B at the mid-boss gate until the mid-boss is resolved", async () => {
      const game = await createGame({ seed: 3, sliceMode: true, stageConfig: SHORT_STAGE });
      runTicks(game, 10);
      expect(stageState(game).stageSection).toBe("B");

      // Past B's 20-tick budget, but the gate is unresolved: no advancement.
      runTicks(game, 25);
      expect(stageState(game)).toMatchObject({ stageSection: "B", midBossResolved: false });

      // Observing the mid-boss alone does not open the gate.
      const midBoss = createEnemy(game.world, 360, 100, "boss", 1);
      runTicks(game, 1);
      expect(stageState(game)).toMatchObject({ stageSection: "B", midBossSeen: true, midBossResolved: false });

      // Once the mid-boss is gone, the gate resolves and B advances on the next tick.
      game.world.reclaimEntity(midBoss);
      game.world.getCommandBuffer().flush(game.world);
      runTicks(game, 1);
      expect(stageState(game)).toMatchObject({ stageSection: "C", midBossResolved: true });
    });

    it("enters WARNING then BOSS, spawns the boss, and consumes CAPTURED / TIMEOUT results", async () => {
      const game = await createGame({ seed: 5, sliceMode: true, stageConfig: SHORT_STAGE_NO_GATE });
      const warnings: Array<{ section: string; stageTick: number; warningTicks: number }> = [];
      const entries: Array<{ bossRef: string; stageTick: number }> = [];
      const clears: Array<{ result: string; stageTick: number }> = [];
      game.world.getEventBus()?.on("shmup:boss_warning", (event) => warnings.push(event));
      game.world.getEventBus()?.on("shmup:boss_entry", (event) => entries.push(event));
      game.world.getEventBus()?.on("shmup:stage_clear", (event) => clears.push(event));

      runTicks(game, 30);
      expect(stageState(game).stageSection).toBe("WARNING");
      expect(warnings).toEqual([{ section: "WARNING", stageTick: 30, warningTicks: 5 }]);

      runTicks(game, 4);
      expect(stageState(game).stageSection).toBe("WARNING");

      runTicks(game, 1);
      expect(stageState(game)).toMatchObject({ stageSection: "BOSS", stageResult: null });
      expect(entries).toEqual([{ bossRef: "test-boss", stageTick: 35 }]);
      const bossAlive = game.world
        .query("ShmupEnemy")
        .some((entity) => game.world.getComponent(entity, "ShmupEnemy")?.archetype === "boss");
      expect(bossAlive).toBe(true);

      // Pending boss result: the stage stays in BOSS unresolved.
      runTicks(game, 10);
      expect(stageState(game)).toMatchObject({ stageSection: "BOSS", stageResult: null });
      expect(clears).toEqual([]);

      game.world.setResource(SHMUP_BOSS_RESULT_RESOURCE, "CAPTURED");
      runTicks(game, 1);
      expect(stageState(game)).toMatchObject({ stageSection: "CLEAR", stageResult: "CAPTURED" });
      expect(clears).toEqual([{ result: "CAPTURED", stageTick: 46 }]);

      const timeoutGame = await createGame({ seed: 5, sliceMode: true, stageConfig: SHORT_STAGE_NO_GATE });
      runTicks(timeoutGame, 35);
      expect(stageState(timeoutGame).stageSection).toBe("BOSS");
      timeoutGame.world.setResource(SHMUP_BOSS_RESULT_RESOURCE, "TIMEOUT");
      runTicks(timeoutGame, 1);
      expect(stageState(timeoutGame)).toMatchObject({ stageSection: "CLEAR", stageResult: "TIMEOUT" });
    });

    it("advances the bundled Stage 1 from A to B at tick 180", async () => {
      const game = await createGame({ seed: 2, sliceMode: true });
      runTicks(game, 179);
      expect(stageState(game)).toMatchObject({ stageSection: "A", stageTick: 179 });
      runTicks(game, 1);
      expect(stageState(game)).toMatchObject({ stageSection: "B", stageTick: 180, sectionTick: 0 });
    });

    it("keeps stage fields snapshot-safe across a restore round-trip", async () => {
      const game = await createGame({ seed: 7, sliceMode: true, stageConfig: SHORT_STAGE });
      runTicks(game, 15);
      const snapshot = game.snapshot();
      const hashAtSnapshot = game.hash();
      const captured = { ...stageState(game) };

      runTicks(game, 30);
      expect(stageState(game).stageTick).toBeGreaterThan(captured.stageTick ?? 0);

      game.restore(snapshot);
      expect(stageState(game)).toMatchObject({
        stageId: captured.stageId,
        stageSection: captured.stageSection,
        stageTick: captured.stageTick,
        sectionTick: captured.sectionTick,
        stageResult: captured.stageResult,
        midBossSeen: captured.midBossSeen,
        midBossResolved: captured.midBossResolved
      });
      expect(game.hash()).toBe(hashAtSnapshot);
    });

    it("rewinds the boss-result resource on restore so a restored BOSS section does not re-clear (ADR-001)", async () => {
      const game = await createGame({ seed: 5, sliceMode: true, stageConfig: SHORT_STAGE_NO_GATE });
      runTicks(game, 35);
      expect(stageState(game)).toMatchObject({ stageSection: "BOSS", stageResult: null });
      expect(game.world.getResource(SHMUP_BOSS_RESULT_RESOURCE)).toBeUndefined();
      expect(game.world.isSnapshotResourceRegistered(SHMUP_BOSS_RESULT_RESOURCE)).toBe(true);

      const snapshot = game.snapshot();
      const hashAtSnapshot = game.hash();

      game.world.setResource(SHMUP_BOSS_RESULT_RESOURCE, "CAPTURED");
      runTicks(game, 1);
      expect(stageState(game)).toMatchObject({ stageSection: "CLEAR", stageResult: "CAPTURED" });

      game.restore(snapshot);
      expect(game.world.getResource(SHMUP_BOSS_RESULT_RESOURCE)).toBeUndefined();
      expect(game.hash()).toBe(hashAtSnapshot);
      expect(stageState(game)).toMatchObject({ stageSection: "BOSS", stageResult: null });

      runTicks(game, 1);
      expect(stageState(game)).toMatchObject({ stageSection: "BOSS", stageResult: null });
    });
  });

  describe("AC-03: 10 seeds x 600 ticks reproduce identical hashes", () => {
    it("produces identical final hashes across repeat runs for seeds 1..10", async () => {
      const runStaged600 = async (seed: number): Promise<string> => {
        const game = await createGame({ seed, sliceMode: true });
        runTicks(game, 600);
        return game.hash();
      };

      const firstRun: string[] = [];
      for (let seed = 1; seed <= 10; seed++) {
        firstRun.push(await runStaged600(seed));
      }

      const secondRun: string[] = [];
      for (let seed = 1; seed <= 10; seed++) {
        secondRun.push(await runStaged600(seed));
      }

      expect(secondRun).toEqual(firstRun);
      for (const hash of firstRun) {
        expect(hash).toMatch(/^[0-9a-f]{8}$/);
      }
    }, 120_000);
  });
});
