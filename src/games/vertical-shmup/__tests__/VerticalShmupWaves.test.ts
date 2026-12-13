import { VerticalShmupGame } from "../VerticalShmupGame";
import { createPlayerBullet } from "../EntityFactory";
import type { PlayerBulletPool } from "../EntityPool";
import {
  countAuthoredCarriers,
  deriveStageSpawnSeed,
  parseShmupStage1WavesConfig
} from "../types/ShmupWavesSchema";
import { parseShmupStageConfig } from "../types/ShmupStageSchema";
import stageRaw from "../config/stage-1.json";
import stage1WavesRaw from "../config/stage1-waves.json";

interface MutableFormation {
  id: string;
  section: string;
  tick: number;
  archetype: string;
  kind: string;
  count: number;
  carrierCount: number;
}

interface MutableWaves {
  stageId: string;
  formations: MutableFormation[];
  midBoss: { id: string; section: string; tick: number; hp: number; patternCount: number };
}

const SHORT_STAGE = {
  stageId: "stage-test-waves",
  sections: [
    { id: "A", durationTicks: 10, waveTableRef: "test-a" },
    { id: "B", durationTicks: 30, waveTableRef: "test-b", midBossGate: true },
    { id: "C", durationTicks: 10, waveTableRef: "test-c" }
  ],
  boss: { ref: "test-boss", warningTicks: 5 },
  timeoutPolicy: { bossTimeoutTicks: 600 }
};

/** Bundled table with carrier slots redistributed to hit an exact authored total. */
function wavesWithCarrierTotal(total: number): MutableWaves {
  const raw: MutableWaves = JSON.parse(JSON.stringify(stage1WavesRaw));
  let remaining = total;
  for (const formation of raw.formations) {
    const assigned = Math.min(formation.count, Math.max(0, remaining));
    formation.carrierCount = assigned;
    remaining -= assigned;
  }
  return raw;
}

/** Bundled table retimed onto the short test stage budgets. */
function shortWaves(): MutableWaves {
  const raw: MutableWaves = JSON.parse(JSON.stringify(stage1WavesRaw));
  const ticksBySection: Record<string, number[]> = {
    A: [0, 2, 4, 6],
    B: [0, 3, 6, 9, 12],
    C: [0, 2, 4, 6, 8]
  };
  for (const formation of raw.formations) {
    formation.tick = ticksBySection[formation.section]?.shift() ?? 0;
  }
  raw.midBoss.tick = 15;
  return raw;
}

describe("VerticalShmup Stage 1 waves (ST-093A)", () => {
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
    for (let i = 0; i < ticks; i += 1) game.update(1 / 60);
  }

  function stageState(game: VerticalShmupGame) {
    const state = game.world.getSingleton("ShmupGameState");
    if (!state) throw new Error("Expected ShmupGameState singleton");
    return state;
  }

  function requirePlayer(game: VerticalShmupGame): number {
    const player = game.world.query("ShmupPlayer", "Transform")[0];
    if (player === undefined) throw new Error("Expected initialized vertical-shmup player");
    return player;
  }

  function makePlayerInvulnerable(game: VerticalShmupGame): void {
    const player = requirePlayer(game);
    game.world.mutateComponent(player, "Health", (health) => {
      health.invulnerableRemaining = 9999;
    });
  }

  function directorEnemies(game: VerticalShmupGame): number[] {
    return game.world
      .query("ShmupEnemy")
      .filter((entity) => game.world.getComponent(entity, "ShmupEnemy")?.spawnId !== undefined)
      .sort((a, b) => {
        const spawnA = game.world.getComponent(a, "ShmupEnemy")?.spawnId ?? 0;
        const spawnB = game.world.getComponent(b, "ShmupEnemy")?.spawnId ?? 0;
        return spawnA - spawnB;
      });
  }

  function bossEntities(game: VerticalShmupGame): number[] {
    return game.world
      .query("ShmupEnemy")
      .filter((entity) => game.world.getComponent(entity, "ShmupEnemy")?.archetype === "boss");
  }

  describe("AC-01/AC-02: wave table schema", () => {
    it("validates the bundled Stage 1 table: 14 formations across A/B/C, ticks inside the bundled budgets", () => {
      const waves = parseShmupStage1WavesConfig(stage1WavesRaw);
      const stage = parseShmupStageConfig(stageRaw);

      expect(waves.formations).toHaveLength(14);
      expect(waves.formations.filter((f) => f.section === "A")).toHaveLength(4);
      expect(waves.formations.filter((f) => f.section === "B")).toHaveLength(5);
      expect(waves.formations.filter((f) => f.section === "C")).toHaveLength(5);

      for (const formation of waves.formations) {
        const section = stage.sections.find((s) => s.id === formation.section);
        if (!section) throw new Error(`Missing section ${formation.section}`);
        expect(formation.tick).toBeLessThan(section.durationTicks);
      }
      expect(waves.midBoss).toMatchObject({ section: "B", tick: 180, hp: 350, patternCount: 2 });
      expect(waves.midBoss.tick).toBeLessThan(stage.sections[1].durationTicks);

      const carriers = countAuthoredCarriers(waves);
      expect(carriers).toBeGreaterThanOrEqual(36);
      expect(carriers).toBeLessThanOrEqual(40);
    });

    it("rejects malformed formation entries with a field-level failure", () => {
      const badKind = wavesWithCarrierTotal(38);
      badKind.formations[0].kind = "death-ray";
      expect(() => parseShmupStage1WavesConfig(badKind)).toThrow();

      const badTick = wavesWithCarrierTotal(38);
      badTick.formations[0].tick = -1;
      expect(() => parseShmupStage1WavesConfig(badTick)).toThrow();

      const overCarrier = wavesWithCarrierTotal(38);
      overCarrier.formations[0].carrierCount = overCarrier.formations[0].count + 1;
      expect(() => parseShmupStage1WavesConfig(overCarrier)).toThrow();

      const duplicate = wavesWithCarrierTotal(38);
      duplicate.formations[1].id = duplicate.formations[0].id;
      expect(() => parseShmupStage1WavesConfig(duplicate)).toThrow();

      expect(() => parseShmupStage1WavesConfig(null)).toThrow();
      expect(() => parseShmupStage1WavesConfig({ stageId: "stage-1" })).toThrow();
    });

    it("rejects carrier totals of 35 and 41, accepts 36-40", () => {
      expect(() => parseShmupStage1WavesConfig(wavesWithCarrierTotal(35))).toThrow(/carriers must sum to 36-40/);
      expect(() => parseShmupStage1WavesConfig(wavesWithCarrierTotal(41))).toThrow(/carriers must sum to 36-40/);

      for (const total of [36, 38, 40]) {
        const waves = parseShmupStage1WavesConfig(wavesWithCarrierTotal(total));
        expect(countAuthoredCarriers(waves)).toBe(total);
      }
    });

    it("derives identical sub-seeds per (stageSeed, spawnId, purpose) and distinct streams per spawn", () => {
      expect(deriveStageSpawnSeed(42, 7, "spawn-x")).toBe(deriveStageSpawnSeed(42, 7, "spawn-x"));
      expect(deriveStageSpawnSeed(42, 7, "spawn-x")).not.toBe(deriveStageSpawnSeed(42, 8, "spawn-x"));
      expect(deriveStageSpawnSeed(42, 7, "spawn-x")).not.toBe(deriveStageSpawnSeed(42, 7, "bullet-pattern"));
      expect(deriveStageSpawnSeed(42, 7, "spawn-x")).not.toBe(deriveStageSpawnSeed(43, 7, "spawn-x"));
    });
  });

  describe("registration: director only in slice mode", () => {
    it("registers StageWaveDirectorSystem + ShmupPowerPickupSystem in slice mode, endless spawner otherwise", async () => {
      const slice = await createGame({ seed: 1, sliceMode: true });
      const sliceNames = slice.world.schedule.getSystems().map((system) => system.constructor.name);
      expect(sliceNames).toContain("StageWaveDirectorSystem");
      expect(sliceNames).toContain("ShmupPowerPickupSystem");
      expect(sliceNames).not.toContain("ShmupSpawnSystem");

      const endless = await createGame({ seed: 1 });
      const endlessNames = endless.world.schedule.getSystems().map((system) => system.constructor.name);
      expect(endlessNames).toContain("ShmupSpawnSystem");
      expect(endlessNames).not.toContain("StageWaveDirectorSystem");
      expect(endlessNames).not.toContain("ShmupPowerPickupSystem");
    });
  });

  describe("AC-04: kill-order-independent spawn determinism", () => {
    async function runKillOrder(reverse: boolean) {
      const game = await createGame({
        seed: 1234,
        sliceMode: true,
        stageConfig: SHORT_STAGE,
        wavesConfig: shortWaves()
      });
      makePlayerInvulnerable(game);

      // Tick 1: director observes sectionTick 0 and fires formation A1.
      runTicks(game, 1);
      const firstWave = directorEnemies(game);
      expect(firstWave).toHaveLength(5);
      const killOrder = reverse ? [...firstWave].reverse() : [...firstWave];

      // Remove the first-wave enemies in opposite orders between ticks (no
      // simulation time passes between kills, so both runs share identical
      // tick counts when later formations spawn).
      for (const entity of killOrder) {
        game.world.reclaimEntity(entity);
        game.world.getCommandBuffer().flush(game.world);
      }

      // Fixed checkpoint still inside section A (budget 10 ticks).
      while ((stageState(game).stageTick ?? 0) < 9) game.update(1 / 60);

      return directorEnemies(game)
        .filter((entity) => (game.world.getComponent(entity, "ShmupEnemy")?.spawnId ?? 0) >= 5)
        .map((entity) => {
          const enemy = game.world.getComponent(entity, "ShmupEnemy");
          const pattern = game.world.getComponent(entity, "BulletPattern");
          const transform = game.world.getComponent(entity, "Transform");
          return {
            spawnId: enemy?.spawnId,
            archetype: enemy?.archetype,
            isCarrier: enemy?.isCarrier === true,
            patternSeed: pattern?.patternSeed,
            x: transform?.x,
            y: transform?.y
          };
        });
    }

    it("produces identical subsequent spawn schedules when enemies are killed in different orders", async () => {
      const ascending = await runKillOrder(false);
      const descending = await runKillOrder(true);

      expect(ascending.length).toBeGreaterThan(0);
      // spawnIds continue contiguously from the first formation regardless of kill order.
      expect(ascending.map((entry) => entry.spawnId)).toEqual(ascending.map((_, i) => 5 + i));
      expect(descending).toEqual(ascending);
    }, 60_000);
  });

  describe("AC-03: mid-boss at the end of section B", () => {
    it("spawns organically late in B, holds the gate past budget, runs 2 patterns, and advances to C on combat death", async () => {
      const game = await createGame({ seed: 7, sliceMode: true });
      makePlayerInvulnerable(game);
      const world = game.world;
      const pool = world.getResource<PlayerBulletPool>("PlayerBulletPool");
      if (!pool) throw new Error("Expected player bullet pool");

      // Bundled budgets: A=180t, B=240t; mid-boss scheduled at B tick 180 and
      // observed by the stage runtime on the following tick.
      runTicks(game, 362);
      expect(stageState(game)).toMatchObject({ stageSection: "B", midBossSeen: true, midBossResolved: false });

      const bosses = bossEntities(game);
      expect(bosses).toHaveLength(1);
      const boss = bosses[0];
      const health = world.getComponent(boss, "Health");
      if (!health) throw new Error("Expected mid-boss health");
      expect(health.max).toBe(350);
      expect(health.max).toBeGreaterThanOrEqual(300);
      expect(health.max).toBeLessThanOrEqual(400);
      expect(world.getComponent(boss, "BossPhase")).toMatchObject({ phase: 1, maxPhase: 2 });
      expect(world.getComponent(boss, "BulletPattern")?.config).toMatchObject({ kind: "ring", bulletCount: 8 });
      expect(world.getComponent(boss, "ShmupEnemy")?.spawnId).toBeDefined();

      // Past B's 240-tick budget the gate still holds while the mid-boss lives.
      runTicks(game, 60);
      expect(stageState(game).stageSection).toBe("B");

      // Real combat pipeline: pooled player bullets overlapping the boss are
      // resolved by CollisionSystem2D + CombatSystem (1 damage per bullet).
      const shootBoss = (volley: number): void => {
        const transform = world.getComponent(boss, "Transform");
        if (!transform) return;
        for (let i = 0; i < volley; i += 1) {
          createPlayerBullet(world, transform.x, transform.y + 10, pool);
        }
      };
      const shootUntil = (done: () => boolean): void => {
        for (let i = 0; i < 600 && !done(); i += 1) {
          if (i % 100 === 0) makePlayerInvulnerable(game);
          shootBoss(10);
          game.update(1 / 60);
        }
        // Let the boss-phase system observe the latest damage on a fresh tick.
        runTicks(game, 2);
      };

      // Phase 1 -> 2 at <=66% HP: second pattern (spiral of 8).
      shootUntil(() => (world.getComponent(boss, "Health")?.current ?? Number.POSITIVE_INFINITY) <= 231);
      expect(world.isAlive(boss)).toBe(true);
      expect(world.getComponent(boss, "BossPhase")).toMatchObject({ phase: 2, maxPhase: 2 });
      expect(world.getComponent(boss, "BulletPattern")?.config).toMatchObject({ kind: "spiral", bulletCount: 8 });

      // Deep damage never reaches a third pattern: the mid-boss owns exactly 2.
      shootUntil(() => (world.getComponent(boss, "Health")?.current ?? Number.POSITIVE_INFINITY) <= 100);
      expect(world.isAlive(boss)).toBe(true);
      expect(world.getComponent(boss, "BossPhase")).toMatchObject({ phase: 2, maxPhase: 2 });
      expect(world.getComponent(boss, "BulletPattern")?.config).toMatchObject({ kind: "spiral", bulletCount: 8 });
      expect(stageState(game).stageSection).toBe("B");

      // Combat death releases the ST-091A gate organically: stage advances to C
      // (allow ticks for the boss-death hit-stop freeze to expire first).
      shootUntil(() => bossEntities(game).length === 0);
      expect(bossEntities(game)).toHaveLength(0);
      for (let i = 0; i < 180 && stageState(game).stageSection !== "C"; i += 1) {
        game.update(1 / 60);
      }
      expect(stageState(game)).toMatchObject({ stageSection: "C", midBossSeen: true, midBossResolved: true });
    }, 120_000);
  });

  describe("AC-02: authored carriers drop +1P pickups collected by the player", () => {
    it("kills a carrier through combat, drops a pickup, and grants +1 power on collection", async () => {
      const game = await createGame({
        seed: 99,
        sliceMode: true,
        stageConfig: SHORT_STAGE,
        wavesConfig: shortWaves()
      });
      makePlayerInvulnerable(game);
      const world = game.world;
      const player = requirePlayer(game);
      const pool = world.getResource<PlayerBulletPool>("PlayerBulletPool");
      if (!pool) throw new Error("Expected player bullet pool");

      const pickupsSeen: Array<{ amount: number; powerCount: number }> = [];
      world.getEventBus()?.on("shmup:power_pickup", (event) => pickupsSeen.push(event));

      runTicks(game, 1);
      const carriers = directorEnemies(game).filter(
        (entity) => world.getComponent(entity, "ShmupEnemy")?.isCarrier === true
      );
      expect(carriers.length).toBeGreaterThan(0);
      const carrier = carriers[0];

      // Kill the carrier with a real pooled player bullet through combat.
      let dropped = false;
      for (let i = 0; i < 120 && !dropped; i += 1) {
        const carrierTransform = world.getComponent(carrier, "Transform");
        if (!carrierTransform) break;
        createPlayerBullet(world, carrierTransform.x, carrierTransform.y + 30, pool);
        game.update(1 / 60);
        dropped = world.query("ShmupPowerPickup", "Transform").length > 0;
      }
      expect(world.isAlive(carrier)).toBe(false);
      expect(dropped).toBe(true);

      const pickup = world.query("ShmupPowerPickup", "Transform")[0];
      expect(world.getComponent(pickup, "ShmupPowerPickup")).toMatchObject({ amount: 1 });

      // Move the player onto the pickup as it drifts down into the playfield
      // (the carrier death also triggers hit-stop freeze for a few ticks, and
      // the player boundary clamps y >= PLAYER_SIZE): collection then grants
      // exactly +1P through the ST-092A seam.
      const powerBefore = world.getComponent(player, "ShmupPower")?.powerCount ?? 0;
      expect(world.getComponent(pickup, "Transform")).toBeDefined();
      for (let i = 0; i < 300 && world.query("ShmupPowerPickup", "Transform").length > 0; i += 1) {
        const currentPickup = world.query("ShmupPowerPickup", "Transform")[0];
        const pickupTransform = currentPickup === undefined ? undefined : world.getComponent(currentPickup, "Transform");
        const playerTransform = world.getMutableComponent(player, "Transform");
        if (pickupTransform && playerTransform && pickupTransform.y >= 48) {
          playerTransform.x = pickupTransform.x;
          playerTransform.y = pickupTransform.y;
          playerTransform.dirty = true;
        }
        game.update(1 / 60);
      }

      expect(world.getComponent(player, "ShmupPower")?.powerCount).toBe(powerBefore + 1);
      expect(world.query("ShmupPowerPickup", "Transform")).toHaveLength(0);
      expect(pickupsSeen).toContainEqual({ amount: 1, powerCount: powerBefore + 1 });
    }, 60_000);
  });
});
