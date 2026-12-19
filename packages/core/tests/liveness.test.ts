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

class TestScheduler {
  private currentTime = 0;
  private stepMs = 16.67;

  now(): number {
    return this.currentTime;
  }

  advance(ms: number): void {
    this.currentTime += ms;
  }
}

/**
 * Calls loop.tick() n times while advancing the scheduler's internal
 * time by `stepMs` (≈16.67 ms = 1/60 s) between calls.
 * Returns the number of update subscribers fired.
 */
function advanceAndTick(loop: GameLoop, nTicks: number): number {
  let updateCount = 0;
  const unsub = loop.subscribeUpdate(() => updateCount++);

  loop.start();

  for (let i = 0; i < nTicks; i++) {
    loop.tick();
    // Advance scheduler time so the next tick accumulates deltaTime > 0.
    // Type assertion for testing injection of TestScheduler.
    const sch: any = loop["scheduler"];
    sch.advance(16.67);
  }

  unsub();
  return updateCount;
}

describe("RRI-00B — GameLoop liveness soak", () => {
  it("should fire update subscribers when tick() is called with time passage", () => {
    const loop = new GameLoop({
      step: 1 / 60,
      scheduler: new TestScheduler() as any,
      manual: true,
    });

    let updateCount = 0;
    loop.subscribeUpdate(() => updateCount++);

    loop.start();

    const nTicks = 60;
    const updates = advanceAndTick(loop, nTicks);

    expect(updates).toBeGreaterThan(0);
  });

  it("should make progress over a 10-second soak (600 ticks)", () => {
    const loop = new GameLoop({
      step: 1 / 60,
      scheduler: new TestScheduler() as any,
      manual: true,
    });

    let updateCount = 0;
    loop.subscribeUpdate(() => updateCount++);

    loop.start();

    const totalTicks = 600;
    const updates = advanceAndTick(loop, totalTicks);

    expect(updates).toBeGreaterThan(totalTicks / 4);
  });

  it("should respect pause — the loop stops firing updates while paused", () => {
    const loop = new GameLoop({
      step: 1 / 60,
      scheduler: new TestScheduler() as any,
      manual: true,
    });

    let updateCount = 0;
    loop.subscribeUpdate(() => updateCount++);

    loop.start();

    // Fire 30 updates
    const after30 = advanceAndTick(loop, 30);

    // Pause the loop
    loop.pause();

    // Fire 30 ticks while paused — should NOT fire updates.
    // GameLoop.tick() returns early when isPaused === true.
    const duringPause = advanceAndTick(loop, 30);

    // Resume the loop
    loop.resume();

    // Fire 30 ticks after resume — should fire updates again.
    const afterResume = advanceAndTick(loop, 30);

    // VERIFICATION: The paused period must have contributed 0 new updates.
    // A resume that keeps firing while paused would break rollback guarantees.
    expect(duringPause).toBe(0);
    // Baseline sanity: the pre-pause period must have made progress.
    expect(after30).toBeGreaterThan(0);
    // The resumed period should have fired new updates.
    // gained = afterResume - after30 should be > 0.
    const gained = afterResume - after30;
    expect(gained).toBeGreaterThan(0);
  });
});
