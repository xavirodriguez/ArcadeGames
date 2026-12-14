/**
 * ST-103A AC-01 / AC-09R — headless perf soak + LOD proxy evidence.
 *
 * 512-bullet peak scene (ADR-011 enemy-bullet budget), driven fixed-timestep
 * for 36,000 ticks (10 min @ 60 fps equivalent). Measures ms/tick, asserts
 * p95 <= 16.7 ms and no upward trend (first-quarter vs last-quarter p95) as a
 * leak regression guard.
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
const TOTAL_TICKS = 36000;
const P95_BUDGET_MS = 16.7;
const WORLD_W = 360;
const WORLD_H = 640;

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

describe("ST-103A AC-01 / AC-09R — headless perf soak @512 bullets", () => {
  it("holds p95 <= 16.7 ms/tick with no upward trend over 36,000 ticks", () => {
    const game = makeGame();
    try {
      spawnBullets(game, BULLET_COUNT);
      game.init();
      game.update(0);

      const perTickMs: number[] = [];
      for (let t = 0; t < TOTAL_TICKS; t += 1) {
        const start = process.hrtime.bigint();
        game.update(TICK);
        const end = process.hrtime.bigint();
        perTickMs.push(Number(end - start) / 1_000_000);
      }

      const allP95 = p95(perTickMs);
      const quarter = Math.floor(perTickMs.length / 4);
      const firstP95 = p95(perTickMs.slice(0, quarter));
      const lastP95 = p95(perTickMs.slice(perTickMs.length - quarter));

      // eslint-disable-next-line no-console
      console.log(
        `[shmup-soak] ticks=${TOTAL_TICKS} bullets=${BULLET_COUNT} p95=${allP95.toFixed(3)}ms ` +
          `firstQ=${firstP95.toFixed(3)}ms lastQ=${lastP95.toFixed(3)}ms budget=${P95_BUDGET_MS}ms`
      );

      expect(allP95).toBeLessThanOrEqual(P95_BUDGET_MS);
      // No upward trend: last quarter p95 must not exceed first quarter by > 30% (leak guard).
      expect(lastP95).toBeLessThanOrEqual(firstP95 * 1.3);
    } finally {
      game.destroy();
    }
  });
});
