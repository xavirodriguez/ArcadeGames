import { CompactInputFrame, RollbackSimulation, SnapshotBuffer } from "@arcadekernel/core";
import { AsteroidsGame } from "../AsteroidsGame";

const BIT_THRUST = 1;
const BIT_ROTATE_RIGHT = 4;
const BIT_SHOOT = 8;

function createHeadlessAsteroids(seed: number): AsteroidsGame {
  return new AsteroidsGame({
    headless: true,
    manualLoop: true,
    gameOptions: { seed },
  });
}

describe("BUG-001: Asteroids Rollback Determinism", () => {
  it("matches authoritative FNV-1a hash and projectile position bit-for-bit after rollback from tick 102 to tick 100", async () => {
    const SEED = 98765;
    const FIRE_TICK = 100;
    const CORRECTION_TICK = 102;
    const VERIFY_TICK = 105;

    const predicted = createHeadlessAsteroids(SEED);
    const authoritative = createHeadlessAsteroids(SEED);
    await predicted.init();
    await authoritative.init();

    try {
      const snapshotBuffer = new SnapshotBuffer(32);
      const predictedHistory = new Map<number, CompactInputFrame>();

      const getAuthInput = (t: number): CompactInputFrame => {
        if (t >= 95 && t < 100) return { t, b: BIT_THRUST | BIT_ROTATE_RIGHT };
        if (t === FIRE_TICK) return { t, b: BIT_THRUST | BIT_SHOOT };
        return { t, b: 0 };
      };

      // 1. Authoritative reference simulation from tick 0..105
      for (let t = 0; t <= VERIFY_TICK; t++) {
        authoritative.step(getAuthInput(t));
      }

      // 2. Predicted simulation from tick 0..102 (misses the shoot input at tick 100)
      for (let t = 0; t <= CORRECTION_TICK; t++) {
        snapshotBuffer.saveSnapshot(t, predicted.snapshot());
        const input: CompactInputFrame =
          t === FIRE_TICK ? { t, b: BIT_THRUST } : getAuthInput(t);
        predicted.step(input);
        predictedHistory.set(t, input);
      }

      // 3. Rollback to tick 100 with corrected shoot input and resimulate through tick 102
      const rollback = new RollbackSimulation(predicted, snapshotBuffer);
      const rolledBack = rollback.processRollback(
        FIRE_TICK,
        getAuthInput(FIRE_TICK),
        CORRECTION_TICK,
        predictedHistory
      );
      expect(rolledBack).toBe(true);

      // 4. Advance ticks 103..105
      for (let t = CORRECTION_TICK + 1; t <= VERIFY_TICK; t++) {
        snapshotBuffer.saveSnapshot(t, predicted.snapshot());
        const input = getAuthInput(t);
        predicted.step(input);
        predictedHistory.set(t, input);
      }

      // 5. Verify bit-identical state hash and bullet kinematics at tick 105
      expect(predicted.hash()).toBe(authoritative.hash());

      const predBullets = predicted.getWorld().query("Bullet", "Transform", "Velocity");
      const authBullets = authoritative.getWorld().query("Bullet", "Transform", "Velocity");
      expect(predBullets.length).toBeGreaterThanOrEqual(1);
      expect(predBullets.length).toBe(authBullets.length);

      for (let i = 0; i < authBullets.length; i++) {
        const pT = predicted.getWorld().getComponent(predBullets[i], "Transform")!;
        const aT = authoritative.getWorld().getComponent(authBullets[i], "Transform")!;
        const pV = predicted.getWorld().getComponent(predBullets[i], "Velocity")!;
        const aV = authoritative.getWorld().getComponent(authBullets[i], "Velocity")!;

        expect(pT.x).toBe(aT.x);
        expect(pT.y).toBe(aT.y);
        expect(pV.vx).toBe(aV.vx);
        expect(pV.vy).toBe(aV.vy);
      }
    } finally {
      predicted.destroy();
      authoritative.destroy();
    }
  });

  it("maintains BulletPool determinism when a predicted shot is rolled back and a later shot fires", async () => {
    const SEED = 13579;
    const predicted = createHeadlessAsteroids(SEED);
    const authoritative = createHeadlessAsteroids(SEED);
    await predicted.init();
    await authoritative.init();

    try {
      const snapshotBuffer = new SnapshotBuffer(32);
      const predictedHistory = new Map<number, CompactInputFrame>();

      // Authoritative only shoots at tick 10
      for (let t = 0; t <= 15; t++) {
        authoritative.step({ t, b: t === 10 ? BIT_SHOOT : 0 });
      }

      // Predicted shoots at tick 5 (false positive), then rolls back at tick 7 to cancel tick 5 shot
      for (let t = 0; t <= 7; t++) {
        snapshotBuffer.saveSnapshot(t, predicted.snapshot());
        const input: CompactInputFrame = { t, b: t === 5 ? BIT_SHOOT : 0 };
        predicted.step(input);
        predictedHistory.set(t, input);
      }

      const rollback = new RollbackSimulation(predicted, snapshotBuffer);
      expect(rollback.processRollback(5, { t: 5, b: 0 }, 7, predictedHistory)).toBe(true);

      for (let t = 8; t <= 15; t++) {
        snapshotBuffer.saveSnapshot(t, predicted.snapshot());
        const input: CompactInputFrame = { t, b: t === 10 ? BIT_SHOOT : 0 };
        predicted.step(input);
        predictedHistory.set(t, input);
      }

      expect(predicted.hash()).toBe(authoritative.hash());
    } finally {
      predicted.destroy();
      authoritative.destroy();
    }
  });
});
