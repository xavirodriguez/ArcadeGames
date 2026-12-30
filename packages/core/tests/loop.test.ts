import { GameLoop, FrameScheduler } from "../src";

class MockScheduler implements FrameScheduler {
  private currentTime = 0;
  private nextHandle = 1;
  private callbacks = new Map<number, (time: number) => void>();

  now(): number {
    return this.currentTime;
  }

  requestFrame(callback: (time: number) => void): unknown {
    const handle = this.nextHandle++;
    this.callbacks.set(handle, callback);
    return handle;
  }

  cancelFrame(handle: unknown): void {
    this.callbacks.delete(handle as number);
  }

  tick(ms: number) {
    this.currentTime += ms;
    const currentCallbacks = Array.from(this.callbacks.values());
    this.callbacks.clear();
    currentCallbacks.forEach(cb => cb(this.currentTime));
  }
}

describe("GameLoop", () => {
  it("should execute updates and render callbacks", () => {
    const scheduler = new MockScheduler();
    const loop = new GameLoop({
      step: 1 / 60,
      scheduler
    });

    let updates = 0;
    let renders = 0;
    let _lastAlpha = -1;

    loop.subscribeUpdate(() => updates++);
    loop.subscribeRender((alpha) => {
      renders++;
      _lastAlpha = alpha;
    });

    loop.start();

    // Initial frame
    scheduler.tick(16.67); // ~1/60s
    expect(updates).toBe(1);
    expect(renders).toBe(1);

    // Another frame
    scheduler.tick(16.67);
    expect(updates).toBe(2);
    expect(renders).toBe(2);

    // Large jump (3 steps)
    scheduler.tick(50);
    expect(updates).toBe(5);
    expect(renders).toBe(3);

    loop.stop();
  });

  it("should handle stop correctly", () => {
    const scheduler = new MockScheduler();
    const loop = new GameLoop({ scheduler });
    let updates = 0;

    loop.subscribeUpdate(() => updates++);
    loop.start();
    scheduler.tick(16.67);
    expect(updates).toBe(1);

    loop.stop();
    scheduler.tick(16.67);
    expect(updates).toBe(1); // Should not increase after stop
  });

  it("should handle pause and resume correctly", () => {
    const scheduler = new MockScheduler();
    const loop = new GameLoop({ scheduler, step: 1 / 60 });
    let updates = 0;

    loop.subscribeUpdate(() => updates++);
    loop.start();

    // 1 tick, standard behavior
    scheduler.tick(16.67);
    expect(updates).toBe(1);

    // Pause the loop
    loop.pause();

    // Big jump while paused
    scheduler.tick(100);
    expect(updates).toBe(1); // Should not advance while paused

    // Resume the loop
    loop.resume();

    // Advance 1 frame after resume
    scheduler.tick(16.67);
    expect(updates).toBe(2); // Should advance only 1 frame, no massive accumulator jump!

    loop.stop();
  });

  it("should capture system/subscriber exceptions, stop the loop, and notify error subscribers", () => {
    const scheduler = new MockScheduler();
    const loop = new GameLoop({ scheduler });

    loop.subscribeUpdate(() => {
      throw new Error("Critical system failure");
    });

    let caughtError: Error | null = null;
    loop.subscribeError((err) => {
      caughtError = err;
    });

    loop.start();

    expect(() => {
      scheduler.tick(16.67);
    }).toThrow("Critical system failure");

    // Loop should be stopped
    expect(loop.getLastError()).not.toBeNull();
    expect(loop.getLastError()?.message).toBe("Critical system failure");
    expect(caughtError).not.toBeNull();
    expect((caughtError as any).message).toBe("Critical system failure");
  });

  it("should trigger watchdog callback in manual mode if no tick is received before timeout", async () => {
    jest.useFakeTimers();

    const watchdogSpy = jest.fn();
    const loop = new GameLoop({
      manual: true,
      watchdogTimeout: 1500,
      onWatchdogTimeout: watchdogSpy
    });

    loop.start();

    // Advance timers by 1000ms - not timed out yet
    jest.advanceTimersByTime(1000);
    expect(watchdogSpy).not.toHaveBeenCalled();

    // Advance timers by another 1000ms -> total 2000ms, which is > 1500ms
    jest.advanceTimersByTime(1000);
    expect(watchdogSpy).toHaveBeenCalled();

    // Now call tick and reset mock
    watchdogSpy.mockClear();
    loop.tick();

    // Advance another 1000ms -> shouldn't trigger because tick reset the timer
    jest.advanceTimersByTime(1000);
    expect(watchdogSpy).not.toHaveBeenCalled();

    loop.stop();
    jest.useRealTimers();
  });

  it("should not run remaining update steps or render callbacks if stopped during an update", () => {
    const scheduler = new MockScheduler();
    const loop = new GameLoop({ scheduler, step: 1 / 60 });
    let updates = 0;
    let renders = 0;

    loop.subscribeUpdate(() => {
      updates++;
      loop.stop();
    });
    loop.subscribeRender(() => {
      renders++;
    });

    loop.start();
    // 50ms covers 3 fixed steps, but stop() during the first update must halt the rest.
    scheduler.tick(50);

    expect(updates).toBe(1);
    expect(renders).toBe(0);
  });

  it("exposes RenderFrameMeta, stepFrame, subscribeCadenced, clamps negative delta, and resets HUD timer on resume", () => {
    const scheduler = new MockScheduler();
    const loop = new GameLoop({ manual: true, scheduler, step: 1 / 60, maxDelta: 0.1 });
    let hudCalls = 0;
    const metas: Array<{ alpha: number; rawDt: number; nowMs: number }> = [];

    loop.subscribeRender((_alpha, _rawDt, meta) => {
      if (meta) metas.push({ ...meta });
    });
    loop.subscribeCadenced(0.05, () => {
      hudCalls++;
    });

    loop.start();
    expect(loop.running).toBe(true);

    // 40ms accumulates below 50ms HUD threshold
    loop.stepFrame(40);
    expect(hudCalls).toBe(0);
    expect(metas[0].rawDt).toBeCloseTo(0.04, 5);
    expect(metas[0].nowMs).toBe(40);

    // Backwards clock jump clamps rawDt to 0 without throwing
    loop.stepFrame(20);
    expect(metas[1].rawDt).toBe(0);

    // Pause + resume resets HUD accumulator
    loop.pause();
    scheduler.tick(0);
    loop.resume();
    loop.stepFrame(30);
    expect(hudCalls).toBe(0);

    loop.stepFrame(85);
    expect(hudCalls).toBe(1);
    loop.stop();
    expect(loop.running).toBe(false);
  });
});
