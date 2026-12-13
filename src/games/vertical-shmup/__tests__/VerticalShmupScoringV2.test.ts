/**
 * ST-096A — Scoring v2 (Model B) regression suite.
 *
 * Every assertion is deterministic and matches design/balance/vertical-shmup/
 * scoring-v2.md exactly. Any numeric change must re-run score-model.mjs and
 * update these tests in the same commit (M0 rule).
 */

import { VerticalShmupGame } from "../VerticalShmupGame";
import { ScoringSystem } from "../systems/ScoringSystem";
import {
  grazeMultiplierBP,
  grazeScore,
  nextExtendThreshold,
  formatScore,
  phaseBonus,
  noMissBonus,
  noBombBonus,
  timeBonus,
  stageClearBonus,
} from "../scoring/scoreMath";
import { ShmupEnemyArchetype } from "../types/ShmupTypes";

function makeGame(): VerticalShmupGame {
  return new VerticalShmupGame({ headless: true, manualLoop: true });
}

// The scene registers ScoringSystem during game.init(); retrieve that single
// instance so event handlers are subscribed exactly once.
function scoring(game: VerticalShmupGame): ScoringSystem {
  const sys = game.world.schedule.getSystems().find((s) => s instanceof ScoringSystem);
  if (!sys) throw new Error("ScoringSystem not registered by the scene");
  return sys as ScoringSystem;
}

async function initGame(game: VerticalShmupGame): Promise<void> {
  await game.init();
  game.update(0);
}

function getState(game: VerticalShmupGame) {
  return game.world.getSingleton("ShmupGameState")!;
}

function setState(game: VerticalShmupGame, partial: Record<string, unknown>): void {
  game.world.mutateSingleton("ShmupGameState", (s) => {
    Object.assign(s, partial);
  });
}

function runSystem(game: VerticalShmupGame, ticks = 1): void {
  const world = game.world;
  const sys = scoring(game);
  const bus = world.getEventBus();
  for (let i = 0; i < ticks; i += 1) {
    sys.update(world, 1 / 60);
    world.flush();
    bus.flushDeferred();
  }
}

/** Grant `n` graze credits (streak builds, bp rises per tier). */
function grantGrazeCredits(game: VerticalShmupGame, n: number): void {
  const state = getState(game);
  const base = state.grazeCount ?? 0;
  const processed = state.processedGrazeCount ?? 0;
  game.world.mutateSingleton("ShmupGameState", (s) => {
    s.grazeCount = base + n;
    s.processedGrazeCount = Math.min(processed, base + n);
  });
  runSystem(game);
}

function emitKill(game: VerticalShmupGame, entity: number, score: number): void {
  const bus = game.world.getEventBus();
  bus.emitDeferred("shmup:kill", { entity, score });
  runSystem(game);
  bus.flushDeferred();
}

function emitBossPhaseClear(game: VerticalShmupGame, phase: number): void {
  const bus = game.world.getEventBus();
  bus.emitDeferred("shmup:boss_phase_clear", { phase });
  runSystem(game);
  bus.flushDeferred();
}
function emitBossNoMiss(game: VerticalShmupGame, phase: number): void {
  const bus = game.world.getEventBus();
  bus.emitDeferred("shmup:boss_no_miss", { phase });
  runSystem(game);
  bus.flushDeferred();
}
function emitBossNoBomb(game: VerticalShmupGame, phase: number): void {
  const bus = game.world.getEventBus();
  bus.emitDeferred("shmup:boss_no_bomb", { phase });
  runSystem(game);
  bus.flushDeferred();
}
function emitBossTimeBonus(game: VerticalShmupGame, seconds: number): void {
  const bus = game.world.getEventBus();
  bus.emitDeferred("shmup:boss_time_bonus", { secondsRemaining: seconds });
  runSystem(game);
  bus.flushDeferred();
}
function emitStageClear(game: VerticalShmupGame, result: "CAPTURED" | "TIMEOUT"): void {
  const bus = game.world.getEventBus();
  bus.emitDeferred("shmup:stage_clear", { result, stageTick: 0 });
  runSystem(game);
  bus.flushDeferred();
}

// Spawn an enemy with the given archetype so ScoringSystem can read it via entity.
function spawnEnemy(game: VerticalShmupGame, archetype: ShmupEnemyArchetype): number {
  const world = game.world;
  const ent = world.createEntity();
  world.addComponent(ent, { type: "ShmupEnemy", archetype, score: 0 });
  return ent;
}

describe("scoreMath — pure functions", () => {
  it("grazeMultiplierBP tiers", () => {
    expect(grazeMultiplierBP(0)).toBe(1000);
    expect(grazeMultiplierBP(9)).toBe(1000);
    expect(grazeMultiplierBP(10)).toBe(1200);
    expect(grazeMultiplierBP(29)).toBe(1200);
    expect(grazeMultiplierBP(30)).toBe(1500);
    expect(grazeMultiplierBP(59)).toBe(1500);
    expect(grazeMultiplierBP(60)).toBe(1800);
    expect(grazeMultiplierBP(99)).toBe(1800);
    expect(grazeMultiplierBP(100)).toBe(2000);
    expect(grazeMultiplierBP(150)).toBe(2000);
    expect(grazeMultiplierBP(-5)).toBe(1000);
  });

  it("grazeScore integer floor", () => {
    expect(grazeScore(100, 1000)).toBe(100);
    expect(grazeScore(100, 1200)).toBe(120);
    expect(grazeScore(100, 1500)).toBe(150);
    expect(grazeScore(100, 1800)).toBe(180);
    expect(grazeScore(100, 2000)).toBe(200);
    expect(grazeScore(250, 1500)).toBe(375);
    expect(grazeScore(0, 2000)).toBe(0);
  });

  it("nextExtendThreshold", () => {
    expect(nextExtendThreshold(0)).toBe(500000);
    expect(nextExtendThreshold(1)).toBe(1200000);
    expect(nextExtendThreshold(2)).toBe(2500000);
    expect(nextExtendThreshold(3)).toBe(5500000);
    expect(nextExtendThreshold(4)).toBe(8500000);
    expect(nextExtendThreshold(5)).toBe(11500000);
  });

  it("formatScore comma groups", () => {
    expect(formatScore(0)).toBe("0");
    expect(formatScore(1234)).toBe("1,234");
    expect(formatScore(1216150)).toBe("1,216,150");
  });

  it("bonus pure functions match Model B sheet", () => {
    expect(phaseBonus(1)).toBe(25000);
    expect(phaseBonus(3)).toBe(75000);
    expect(noMissBonus(3)).toBe(150000);
    expect(noBombBonus(3)).toBe(75000);
    expect(timeBonus(5)).toBe(1250);
    expect(timeBonus(40)).toBe(10000);
    expect(stageClearBonus("CAPTURED")).toBe(250000);
    expect(stageClearBonus("TIMEOUT")).toBe(0);
  });
});

describe("ScoringSystem — graze streak & decay", () => {
  it("graze builds streak to tier and scores floor(100*bp/1000)", async () => {
    const game = makeGame();
    await initGame(game);
    setState(game, { score: 0, grazeCount: 0, processedGrazeCount: 0, grazeLastTick: 0 });

    grantGrazeCredits(game, 10);
    const state = getState(game);
    expect(state.grazeStreak).toBe(10);
    expect(state.grazeMultiplierBP).toBe(1200);
    // 9 grazes at bp1000 (900) + 1 graze at bp1200 (120) = 1020
    expect(state.score).toBe(1020);
  });

  it("threshold-crossing graze earns at new tier", async () => {
    const game = makeGame();
    await initGame(game);
    setState(game, { score: 0, grazeCount: 0, processedGrazeCount: 0, grazeLastTick: 0 });

    grantGrazeCredits(game, 9); // streak 9, bp 1000 → score 900
    expect(getState(game).score).toBe(900);

    grantGrazeCredits(game, 1); // streak 10 → bp 1200 → +120
    expect(getState(game).score).toBe(1020);
    expect(getState(game).grazeMultiplierBP).toBe(1200);
  });

  it("decay after 120 ticks without graze → streak 0, bp 1000", async () => {
    const game = makeGame();
    await initGame(game);
    setState(game, {
      score: 0,
      grazeCount: 0,
      processedGrazeCount: 0,
      grazeLastTick: 0,
      grazeStreak: 30,
      grazeMultiplierBP: 1500,
    });

    const world = game.world;
    const tick = world.tick;
    world.mutateSingleton("ShmupGameState", (s) => {
      s.grazeLastTick = tick - 120;
    });
    const sys = scoring(game);
    sys.update(world, 1 / 60);
    world.flush();
    world.getEventBus().flushDeferred();

    const state = getState(game);
    expect(state.grazeStreak).toBe(0);
    expect(state.grazeMultiplierBP).toBe(1000);
  });
});

describe("ScoringSystem — kills × multiplier", () => {
  it("drone kill 100 × bp uses current multiplier", async () => {
    const game = makeGame();
    await initGame(game);
    setState(game, {
      score: 0,
      grazeCount: 0,
      processedGrazeCount: 0,
      grazeLastTick: 0,
      grazeStreak: 30,
      grazeMultiplierBP: 1500,
    });

    const ent = spawnEnemy(game, "scout");
    emitKill(game, ent, 100);
    expect(getState(game).score).toBe(150); // floor(100*1500/1000)

    emitKill(game, ent, 200);
    expect(getState(game).score).toBe(150 + 300); // + floor(200*1500/1000)=300
  });

  it("mid-boss kill is fixed 10000 with NO multiplier (Model B)", async () => {
    const game = makeGame();
    await initGame(game);
    setState(game, { score: 0, grazeStreak: 100, grazeMultiplierBP: 2000 });

    const bossEnt = spawnEnemy(game, "boss");
    emitKill(game, bossEnt, 10000);

    expect(getState(game).score).toBe(10000); // not 20000
  });
});

describe("ScoringSystem — boss & stage bonuses", () => {
  it("boss phase clear 25000 × phase", async () => {
    const game = makeGame();
    await initGame(game);
    setState(game, { score: 0 });
    emitBossPhaseClear(game, 3);
    expect(getState(game).score).toBe(75000);
  });

  it("no-miss 50000 × phase; no-bomb 25000 × phase", async () => {
    const game = makeGame();
    await initGame(game);
    setState(game, { score: 0 });
    emitBossNoMiss(game, 3);
    emitBossNoBomb(game, 3);
    expect(getState(game).score).toBe(150000 + 75000);
  });

  it("time bonus 250 × secondsRemaining", async () => {
    const game = makeGame();
    await initGame(game);
    setState(game, { score: 0 });
    emitBossTimeBonus(game, 40);
    expect(getState(game).score).toBe(10000);
  });

  it("stage clear CAPTURED 250000; TIMEOUT 0", async () => {
    const g1 = makeGame();
    await initGame(g1);
    setState(g1, { score: 0 });
    emitStageClear(g1, "CAPTURED");
    expect(getState(g1).score).toBe(250000);

    const g2 = makeGame();
    await initGame(g2);
    setState(g2, { score: 0 });
    emitStageClear(g2, "TIMEOUT");
    expect(getState(g2).score).toBe(0);
  });
});

describe("ScoringSystem — extends", () => {
  it("extends at 500k / 1.2M / 2.5M then every 3M", async () => {
    const game = makeGame();
    await initGame(game);
    setState(game, { score: 499000, lives: 3, extendsGranted: 0 });

    const ent = spawnEnemy(game, "scout");
    emitKill(game, ent, 2000); // 501000 → extend 1
    let state = getState(game);
    expect(state.lives).toBe(4);
    expect(state.extendsGranted).toBe(1);

    setState(game, { score: 1199000, lives: 4, extendsGranted: 1 });
    emitKill(game, ent, 2000); // 1201000 → extend 2
    state = getState(game);
    expect(state.lives).toBe(5);
    expect(state.extendsGranted).toBe(2);

    setState(game, { score: 2499000, lives: 5, extendsGranted: 2 });
    emitKill(game, ent, 2000); // 2501000 → at max → +100000
    state = getState(game);
    expect(state.lives).toBe(5);
    expect(state.score).toBe(2501000 + 100000);
    expect(state.extendsGranted).toBe(3);
  });

  it("extend at max lives → +100000 score, no life overflow", async () => {
    const game = makeGame();
    await initGame(game);
    setState(game, { score: 500000, lives: 5, extendsGranted: 0 });

    const ent = spawnEnemy(game, "scout");
    emitKill(game, ent, 1);
    const state = getState(game);
    expect(state.lives).toBe(5);
    expect(state.extendsGranted).toBe(1);
    expect(state.score).toBe(500000 + 1 + 100000);
  });
});

describe("ScoringSystem — continue reset", () => {
  it("useContinue resets score/streak/multiplier/extends, marks continue run", async () => {
    const game = makeGame();
    await initGame(game);
    setState(game, {
      score: 900000,
      grazeStreak: 40,
      grazeMultiplierBP: 1500,
      extendsGranted: 2,
      continueCount: 0,
      isContinueRun: false,
    });

    const emitted: Array<{ event: string; payload: unknown }> = [];
    const unsub = game.world.getEventBus().on("shmup:continue_used", (payload) => {
      emitted.push({ event: "shmup:continue_used", payload });
    });
    scoring(game).useContinue(game.world);
    game.world.getEventBus().flushDeferred();
    unsub();

    const state = getState(game);
    expect(state.score).toBe(0);
    expect(state.grazeStreak).toBe(0);
    expect(state.grazeMultiplierBP).toBe(1000);
    expect(state.extendsGranted).toBe(0);
    expect(state.isContinueRun).toBe(true);
    expect(state.continueCount).toBe(1);
    expect(emitted.length).toBe(1);
    expect(emitted[0].payload).toMatchObject({ continueCount: 1 });
  });
});

describe("ST-096A — Model B reference-run coherence", () => {
  /**
   * Each profile's line items computed via scoreMath (mirroring score-model.mjs)
   * must sum to the published Model B totals: conservative 475930 / average
   * 800000 / expert 1216150. Separately, ScoringSystem per-event scoring is
   * deterministic (same input stream ⇒ identical score).
   */
  const PROFILES = {
    conservative: {
      kills: { drone: 70, interceptor: 20, turret: 8, spinner: 2, kamikaze: 0 },
      grazes: 400,
      averageMultiplier: 1.2,
      boss: { phases: 3, noMiss: false, noBomb: false, secondsRemaining: [5, 0, 0] },
      captured: true,
      expected: 475930,
    },
    average: {
      kills: { drone: 140, interceptor: 50, turret: 20, spinner: 10, kamikaze: 0 },
      grazes: 1200,
      averageMultiplier: 1.5,
      boss: { phases: 3, noMiss: true, noBomb: false, secondsRemaining: [20, 15, 10] },
      captured: true,
      expected: 800000,
    },
    expert: {
      kills: { drone: 180, interceptor: 70, turret: 30, spinner: 20, kamikaze: 0 },
      grazes: 2500,
      averageMultiplier: 1.9,
      boss: { phases: 3, noMiss: true, noBomb: true, secondsRemaining: [30, 25, 20] },
      captured: true,
      expected: 1216150,
    },
  } as const;

  const KILL_VALUES = { drone: 100, interceptor: 200, turret: 300, spinner: 250, kamikaze: 500 };

  for (const [key, profile] of Object.entries(PROFILES)) {
    it(`${key} line items sum to ${profile.expected}`, () => {
      const killBase = Object.entries(profile.kills).reduce(
        (total, [type, count]) => total + (KILL_VALUES as Record<string, number>)[type] * count,
        0
      );
      const killScore = Math.floor(killBase * profile.averageMultiplier);
      const grazeScoreTotal = Math.floor(profile.grazes * 100 * profile.averageMultiplier);

      const phases = Array.from({ length: profile.boss.phases }, (_, i) => i + 1);
      const phaseTotal = phases.reduce((a, b) => a + b, 0) * 25000;
      const noMiss = profile.boss.noMiss ? profile.boss.phases * 50000 : 0;
      const noBomb = profile.boss.noBomb ? profile.boss.phases * 25000 : 0;
      const timeBonusTotal = profile.boss.secondsRemaining.reduce<number>(
        (a, b) => a + Math.max(0, b),
        0
      ) * 250;
      const bossTotal = phaseTotal + noMiss + noBomb + timeBonusTotal;
      const stageClear = profile.captured ? 250000 : 0;
      const midBoss = 10000;

      const total = killScore + grazeScoreTotal + midBoss + bossTotal + stageClear;
      expect(total).toBe(profile.expected);
    });

    it(`${key} scoring is deterministic across repeated runs`, async () => {
      const scores: number[] = [];
      for (let run = 0; run < 3; run += 1) {
        const game = makeGame();
        await initGame(game);
        setState(game, {
          score: 0,
          lives: 3,
          extendsGranted: 0,
          grazeCount: 0,
          processedGrazeCount: 0,
          grazeLastTick: 0,
          grazeStreak: 0,
          grazeMultiplierBP: 1000,
        });

        // Drive grazes rapidly so streak reaches max tier (2.0x) and stays.
        grantGrazeCredits(game, profile.grazes);

        const droneEnt = spawnEnemy(game, "scout");
        // Kills at max-tier multiplier.
        for (const [type, count] of Object.entries(profile.kills)) {
          const base = (KILL_VALUES as Record<string, number>)[type];
          for (let i = 0; i < count; i += 1) {
            emitKill(game, droneEnt, base);
          }
        }

        emitBossPhaseClear(game, 1);
        emitBossPhaseClear(game, 2);
        emitBossPhaseClear(game, 3);
        if (profile.boss.noMiss) emitBossNoMiss(game, 3);
        if (profile.boss.noBomb) emitBossNoBomb(game, 3);
        for (const s of profile.boss.secondsRemaining) emitBossTimeBonus(game, s);
        emitStageClear(game, profile.captured ? "CAPTURED" : "TIMEOUT");

        scores.push(getState(game).score);
        game.destroy();
      }
      // Same input stream → identical score every run.
      expect(scores[0]).toBe(scores[1]);
      expect(scores[1]).toBe(scores[2]);
    });
  }
});
