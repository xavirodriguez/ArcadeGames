/**
 * ST-103A AC-01 / AC-09R — headless perf soak + LOD proxy evidence.
 *
 * 512-bullet peak scene (ADR-011 enemy-bullet budget), driven fixed-timestep
 * for 36,000 ticks (10 min @ 60 fps equivalent). Measures ms/tick, asserts
 * p95 <= 16.7 ms and no upward trend (first-quarter vs last-quarter p95) as a
 * leak regression guard.
 *
 * Estimator (ST-014A): a warmup run followed by fixed batches; the reported
 * metric is the median of the per-batch p95 values. A single scheduler stall
 * or GC pause can no longer flake the budget on its own, while a real
 * regression raises every batch. The trend guard keeps the 1.3 ratio but gains
 * an absolute floor justified by ST-014 (idle drift produced a 1.24 ms false
 * delta with the global p95 well inside budget).
 *
 * Headless proxy only: real iPhone 12 / Pixel 5 profiling is pending device
 * access; this cannot substitute for device evidence. Documented in
 * M5-perf.md / M5-lod-soak.md.
 *
 * No Date.now / Math.random / performance.now in the drive loop; timing uses
 * process.hrtime.bigint() (monotonic, does not touch the sim).
 */

import { VerticalShmupGame } from "../VerticalShmupGame";

const TICK = 1 / 60;
const BULLET_COUNT = 512;
const WARMUP_TICKS = 600;
const TOTAL_TICKS = 36000;
const BATCH_TICKS = 3000;
const P95_BUDGET_MS = 16.7;
/** Ratio kept from the original leak guard. */
const TREND_RATIO = 1.3;
/** ST-014 measured a 1.24 ms false positive from idle drift; round up. */
const TREND_ABSOLUTE_TOLERANCE_MS = 1.5;
const WORLD_W = 360;

function makeGame(): VerticalShmupGame {
  return new VerticalShmupGame({
    headless: true,
    manualLoop: true,
    gameOptions: { seed: 3, sliceMode: true },
  });
}

function spawnBullets(game: VerticalShmupGame, count: number): void {
  const world = game.world;
  for (let i = 0; i < count; i += 1) {
    const ent = world.createEntity();
    const x = (i % 32) * (WORLD_W / 32) + 10;
    const y = 40 + (Math.floor(i / 32) % 16) * 30;
    world.addComponent(ent, {
      type: "Transform",
      x,
      y,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      worldX: x,
      worldY: y,
      worldRotation: 0,
      worldScaleX: 1,
      worldScaleY: 1,
      dirty: true,
    });
    world.addComponent(ent, { type: "Velocity", vx: 0, vy: 140, angularVelocity: 0 });
    world.addComponent(ent, { type: "ShmupEnemyBullet" });
  }
  world.flush();
}

function p95(values: number[]): number {
  const sorted = values.slice().sort((a, b) => a - b);
  const idx = Math.max(0, Math.ceil(0.95 * sorted.length) - 1);
  return sorted[idx];
}

function median(values: number[]): number {
  const sorted = values.slice().sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

describe("ST-103A AC-01 / AC-09R — headless perf soak @512 bullets", () => {
  it("holds p95 <= 16.7 ms/tick with no upward trend over 36,000 ticks", () => {
    const game = makeGame();
    try {
      spawnBullets(game, BULLET_COUNT);
      game.init();
      game.update(0);

      // Warm up the JIT and ECS caches so the measurement reflects steady-state
      // simulation cost rather than first-tick compilation/allocation.
      for (let t = 0; t < WARMUP_TICKS; t += 1) {
        game.update(TICK);
      }

      const perTickMs: number[] = [];
      const batchP95: number[] = [];
      let batch: number[] = [];
      for (let t = 0; t < TOTAL_TICKS; t += 1) {
        const start = process.hrtime.bigint();
        game.update(TICK);
        const end = process.hrtime.bigint();
        const elapsed = Number(end - start) / 1_000_000;
        perTickMs.push(elapsed);
        batch.push(elapsed);
        if (batch.length === BATCH_TICKS) {
          batchP95.push(p95(batch));
          batch = [];
        }
      }
      if (batch.length > 0) batchP95.push(p95(batch));

      const allP95 = p95(perTickMs);
      const robustP95 = median(batchP95);
      const quarter = Math.max(1, Math.floor(batchP95.length / 4));
      const firstQuarterP95 = median(batchP95.slice(0, quarter));
      const lastQuarterP95 = median(batchP95.slice(batchP95.length - quarter));
      const allowedTrend = Math.max(
        firstQuarterP95 * TREND_RATIO,
        firstQuarterP95 + TREND_ABSOLUTE_TOLERANCE_MS
      );

      // Observability on PASS as well as FAIL (ST-014A AC-03).
      console.log(
        `[shmup-soak] ticks=${TOTAL_TICKS} bullets=${BULLET_COUNT} batches=${batchP95.length} ` +
          `allP95=${allP95.toFixed(3)}ms robustP95=${robustP95.toFixed(3)}ms ` +
          `firstQ=${firstQuarterP95.toFixed(3)}ms lastQ=${lastQuarterP95.toFixed(3)}ms ` +
          `allowedTrend=${allowedTrend.toFixed(3)}ms budget=${P95_BUDGET_MS}ms`
      );

      expect(robustP95).toBeLessThanOrEqual(P95_BUDGET_MS);
      // No upward trend: last quarter must not exceed the first by more than
      // the ratio, nor by more than the measured idle-drift tolerance.
      expect(lastQuarterP95).toBeLessThanOrEqual(allowedTrend);
    } finally {
      game.destroy();
    }
  }, 900000);
});
