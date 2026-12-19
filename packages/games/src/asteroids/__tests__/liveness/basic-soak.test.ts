/**
 * RRI-00B — Asteroids liveness soak (headless, deterministic fixed stepping).
 *
 * Principle: tests must not pass merely because a timeout elapsed — they must
 * assert that simulation progress occurred in every measured interval.
 *
 * Instantiation mirrors the established pattern in AsteroidInputSystem.test.ts:
 * `new AsteroidsGame({ headless: true, gameOptions: { seed } })` + `await init()`,
 * driving `world.update(1/60)` manually, teardown via `destroy()`.
 *
 * World.tick only advances when the Schedule executes an unfrozen, unpaused
 * simulation tick (packages/core/src/ecs/World.ts), so it is a valid liveness
 * signal: a stalled interval leaves the tick counter flat.
 */
import { AsteroidsGame } from "../../AsteroidsGame";

const FIXED_STEP = 1 / 60;
const STEPS_PER_BATCH = 60;
const BATCHES = 6;
const TOTAL_STEPS = BATCHES * STEPS_PER_BATCH;

describe("RRI-00B — Asteroids liveness soak", () => {
  let game: AsteroidsGame | undefined;

  afterEach(() => {
    game?.destroy();
    game = undefined;
  });

  it("advances the authoritative simulation tick across the full soak", async () => {
    game = new AsteroidsGame({ headless: true, gameOptions: { seed: 12345 } });
    await game.init();
    const world = game.getWorld();
    const startTick = world.tick;

    for (let i = 0; i < TOTAL_STEPS; i++) {
      world.update(FIXED_STEP);
    }

    // GameplayFreeze windows may legitimately skip individual ticks, so the
    // floor is "most steps advanced", not "exactly one per update". A stalled
    // run (0 advanced ticks) fails immediately.
    expect(world.tick - startTick).toBeGreaterThanOrEqual(TOTAL_STEPS / 2);
  });

  it("makes strict progress in every 60-step interval (no mid-run stall)", async () => {
    game = new AsteroidsGame({ headless: true, gameOptions: { seed: 12345 } });
    await game.init();
    const world = game.getWorld();

    let previousTick = world.tick;
    for (let batch = 0; batch < BATCHES; batch++) {
      for (let i = 0; i < STEPS_PER_BATCH; i++) {
        world.update(FIXED_STEP);
      }
      const currentTick = world.tick;
      // A stalled interval (0 advanced ticks) fails here, per interval.
      expect(currentTick).toBeGreaterThan(previousTick);
      previousTick = currentTick;
    }
  });
});
