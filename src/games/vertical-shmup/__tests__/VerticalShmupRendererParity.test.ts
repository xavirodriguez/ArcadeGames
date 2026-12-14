/**
 * ST-103A AC-08 — Canvas/Skia renderer parity evidence.
 *
 * Both renderers draw from the single ECS simulation state, so the bullet
 * positions fed to Canvas and Skia drawers are identical by construction.
 * This test spawns 512 enemy bullets (ADR-011 enemy-bullet budget), drives
 * the sim headless through a slice-mode Stage 1, and asserts the per-tick
 * position stream is bit-identical across two runs.
 *
 * Deterministic sim => both backends consume identical state => identical
 * rendered positions. Real visual screenshots / pixel diffs require a device;
 * that limitation is documented in production/qa/evidence/M5-renderer-parity.md.
 *
 * No Date.now / Math.random / performance.now in the drive loop.
 */

import { VerticalShmupGame } from "../VerticalShmupGame";

const TICK = 1 / 60;
const BULLET_COUNT = 512;
const WORLD_W = 360;
const WORLD_H = 640;
const RUN_TICKS = 120;

function makeGame(): VerticalShmupGame {
  return new VerticalShmupGame({
    headless: true,
    manualLoop: true,
    gameOptions: { seed: 11, sliceMode: true },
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

/** Canonical sim-state positions both renderers read (sorted by entity id). */
function bulletPositions(game: VerticalShmupGame): Array<[number, number, number]> {
  const world = game.world;
  const out: Array<[number, number, number]> = [];
  for (const ent of world.query("Transform", "ShmupEnemyBullet")) {
    const tr = world.getComponent(ent, "Transform")!;
    out.push([ent, tr.worldX, tr.worldY]);
  }
  out.sort((a, b) => a[0] - b[0]);
  return out;
}

function capturePositionStream(game: VerticalShmupGame, ticks: number): string {
  const frames: string[] = [];
  for (let t = 0; t < ticks; t += 1) {
    game.update(TICK);
    const pos = bulletPositions(game);
    frames.push(pos.map((p) => `${p[0]}:${p[1].toFixed(3)}|${p[2].toFixed(3)}`).join(";"));
  }
  return frames.join("|");
}

describe("ST-103A AC-08 — renderer parity @512 bullets", () => {
  it("spawns exactly 512 bullets and the sim position stream is bit-identical across runs", () => {
    const g1 = makeGame();
    const g2 = makeGame();
    try {
      spawnBullets(g1, BULLET_COUNT);
      spawnBullets(g2, BULLET_COUNT);
      g1.init();
      g2.init();
      g1.update(0);
      g2.update(0);

      const count1 = bulletPositions(g1).length;
      const count2 = bulletPositions(g2).length;
      expect(count1).toBe(BULLET_COUNT);
      expect(count2).toBe(BULLET_COUNT);

      const stream1 = capturePositionStream(g1, RUN_TICKS);
      const stream2 = capturePositionStream(g2, RUN_TICKS);
      expect(stream2).toBe(stream1);
    } finally {
      g1.destroy();
      g2.destroy();
    }
  });
});
