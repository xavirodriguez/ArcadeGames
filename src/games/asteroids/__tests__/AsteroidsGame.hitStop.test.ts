import { AsteroidsGame } from "@arcadekernel/games";
import { HitStopPriority, requestHitStop } from "../../shared/rendering/HitStopSystem";
import { JuiceOrchestrator } from "../../shared/rendering/JuiceOrchestrator";

function createHeadlessGame(): AsteroidsGame {
  return new AsteroidsGame({
    headless: true,
    manualLoop: true,
    gameOptions: { seed: 424242 }
  });
}

describe("Asteroids headless hit-stop contract", () => {
  it("initializes the hit-stop policy at boot, before any impact", async () => {
    const game = createHeadlessGame();
    try {
      await game.init();
      const world = game.getWorld();

      expect(world.isSnapshotResourceRegistered("JuiceHitStopPolicy")).toBe(true);
      expect(world.getResource("JuiceHitStopPolicy")).toEqual({
        priority: 0,
        cooldownRemaining: 0,
        active: false
      });
    } finally {
      game.destroy();
    }
  });

  it("releases the freeze and re-arms the policy instead of rejecting same-priority requests forever", async () => {
    const game = createHeadlessGame();
    try {
      await game.init();
      const world = game.getWorld();

      expect(requestHitStop(world, 40, HitStopPriority.NORMAL)).toBe(true);

      game.update(0.04);
      expect(world.getResource("GameplayFreeze")).toBeUndefined();
      expect(world.getResource("JuiceHitStopPolicy")).toMatchObject({
        active: false,
        cooldownRemaining: 0.05
      });

      game.update(0.05);
      expect(world.getResource("JuiceHitStopPolicy")).toMatchObject({
        cooldownRemaining: 0,
        priority: 0
      });

      expect(requestHitStop(world, 40, HitStopPriority.NORMAL)).toBe(true);
    } finally {
      game.destroy();
    }
  });

  it.each([true, false] as const)(
    "re-arms the catalog hit-stop after 30 ticks (headless=%s)",
    async (headless) => {
      const game = new AsteroidsGame({
        headless,
        manualLoop: true,
        gameOptions: { seed: 424242 }
      });
      try {
        await game.init();
        const world = game.getWorld();
        const juice = new JuiceOrchestrator(world);

        juice.triggerEvent("asteroids", "rock:destroyed");
        expect(world.getResource<{ source?: string }>("GameplayFreeze")?.source).toBe("juice");

        for (let tick = 0; tick < 30; tick++) {
          game.update(1 / 60);
        }
        expect(world.getResource("GameplayFreeze")).toBeUndefined();

        juice.triggerEvent("asteroids", "rock:destroyed");
        expect(world.getResource<{ remaining?: number; source?: string }>("GameplayFreeze")).toEqual({
          remaining: 0.04,
          source: "juice"
        });
      } finally {
        game.destroy();
      }
    }
  );

  it("keeps snapshot keys and hashes stable across a predicted-then-rolled-back hit-stop", async () => {
    const game = createHeadlessGame();
    try {
      await game.init();
      const world = game.getWorld();

      const baseline = game.snapshot();
      const baselineHash = game.hash();
      const baselineKeys = baseline.snapshotResourceKeys;

      requestHitStop(world, 40, HitStopPriority.NORMAL);
      const impactedHash = game.hash();
      expect(impactedHash).not.toBe(baselineHash);

      game.restore(baseline);
      expect(game.snapshot().snapshotResourceKeys).toEqual(baselineKeys);
      expect(game.hash()).toBe(baselineHash);

      requestHitStop(world, 40, HitStopPriority.NORMAL);
      expect(game.snapshot().snapshotResourceKeys).toEqual(baselineKeys);
      expect(game.hash()).toBe(impactedHash);
    } finally {
      game.destroy();
    }
  });
});
