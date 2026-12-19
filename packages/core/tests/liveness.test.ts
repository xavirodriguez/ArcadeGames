/**
 * RRI-00B — GameLoop liveness soak test.
 *
 * Verifies that the GameLoop advances simulation ticks as expected.
 * The test simulates time passage so that the GameLoop accumulator
 * reaches the `step` threshold (1/60 s) and update subscribers are invoked.
 *
 * Roadmap principle: "Tests must not pass merely because a timeout elapsed.
 * They must assert progress occurred."
 */
import { GameLoop } from "../src";

const STEP_MS = 16.67;

/**
 * Structurally satisfies FrameScheduler without casts. Manual mode drives
 * tick() directly, so frame requests are never used by GameLoop here.
 */
class TestScheduler {
  private currentTime = 0;

  now(): number {
    return this.currentTime;
  }

  advance(ms: number): void {
    this.currentTime += ms;
  }

  requestFrame(_callback: (time: number) => void): unknown {
    return undefined;
  }

  cancelFrame(_handle: unknown): void {
    // No-op: manual mode never schedules automatic frames.
  }
}

/**
 * Calls loop.tick() n times while advancing the scheduler's internal
 * time by STEP_MS (≈16.67 ms = 1/60 s) between calls.
 * Returns the number of update subscribers fired during these calls.
 */
function advanceAndTick(loop: GameLoop, scheduler: TestScheduler, nTicks: number): number {
  let updateCount = 0;
  const unsub = loop.subscribeUpdate(() => updateCount++);

  loop.start();

  for (let i = 0; i < nTicks; i++) {
    loop.tick();
    // Advance scheduler time so the next tick accumulates deltaTime > 0.
    scheduler.advance(STEP_MS);
  }

  unsub();
  return updateCount;
}

function createManualLoop(): { loop: GameLoop; scheduler: TestScheduler } {
  const scheduler = new TestScheduler();
  const loop = new GameLoop({ step: 1 / 60, scheduler, manual: true });
  return { loop, scheduler };
}

describe("RRI-00B — GameLoop liveness soak", () => {
  it("should fire update subscribers when tick() is called with time passage", () => {
    const { loop, scheduler } = createManualLoop();

    const updates = advanceAndTick(loop, scheduler, 60);

    expect(updates).toBeGreaterThan(0);
  });

  it("should make progress over a 10-second soak (600 ticks)", () => {
    const { loop, scheduler } = createManualLoop();

    const totalTicks = 600;
    const updates = advanceAndTick(loop, scheduler, totalTicks);

    expect(updates).toBeGreaterThan(totalTicks / 4);
  });

  it("should respect pause — the loop stops firing updates while paused", () => {
    const { loop, scheduler } = createManualLoop();

    // Fire 30 updates
    const after30 = advanceAndTick(loop, scheduler, 30);

    // Pause the loop
    loop.pause();

    // Fire 30 ticks while paused — should NOT fire updates.
    const duringPause = advanceAndTick(loop, scheduler, 30);

    // Resume the loop
    loop.resume();

    // Fire 30 ticks after resume — should fire updates again.
    const afterResume = advanceAndTick(loop, scheduler, 30);

    // VERIFICATION: The paused period must have contributed 0 new updates.
    // A resume that keeps firing while paused would break rollback guarantees.
    expect(duringPause).toBe(0);
    // Baseline sanity: the pre-pause period must have made progress.
    expect(after30).toBeGreaterThan(0);
    // The resumed period must fire updates again. Comparing afterResume
    // against after30 is invalid: both are per-call counts over 30 ticks, so
    // equal progress yields ~0 even when resume works correctly.
    expect(afterResume).toBeGreaterThan(0);
  });
});
