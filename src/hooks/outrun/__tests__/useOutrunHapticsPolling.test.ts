import {
  setupOutrunHapticsPolling,
  type OutrunHapticsPollingWorld,
} from "../useOutrunHaptics";

/**
 * ST-012 (AC-03): the off-road/steering polling interval must resolve the
 * game's current world on every tick. Capturing the world at setup meant
 * that after `BaseGame.restart()` swapped the instance, the interval kept
 * polling the torn-down world.
 */
describe("ST-012 setupOutrunHapticsPolling world resolution", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  function worldWith(playerX: number, speed: number): OutrunHapticsPollingWorld {
    return {
      getSingleton: () => ({ playerX, speed }),
    };
  }

  it("polls the world returned by getWorld() on each tick, following swaps", () => {
    const onOffRoad = jest.fn();
    const onSteerDirection = jest.fn();
    let current: OutrunHapticsPollingWorld | null = worldWith(2, 3000);

    const cleanup = setupOutrunHapticsPolling({
      getWorld: () => current,
      isMounted: () => true,
      isReady: () => true,
      isPaused: () => false,
      shouldHapticsBeEnabled: () => true,
      onOffRoad,
      onSteerDirection,
    });

    jest.advanceTimersByTime(100);
    expect(onOffRoad).toHaveBeenCalledTimes(1);

    onOffRoad.mockClear();
    current = worldWith(0, 0); // BaseGame.restart() swap: new world, centered racer
    jest.advanceTimersByTime(100);
    expect(onOffRoad).not.toHaveBeenCalled();

    current = worldWith(-2, 3000); // Off-road again on the new world
    jest.advanceTimersByTime(100);
    expect(onOffRoad).toHaveBeenCalledTimes(1);

    cleanup();
    onOffRoad.mockClear();
    jest.advanceTimersByTime(300);
    expect(onOffRoad).not.toHaveBeenCalled();
  });

  it("does not poll while unmounted, not ready, paused, or haptics are disabled", () => {
    const onOffRoad = jest.fn();
    const gates = { mounted: true, ready: true, paused: false, enabled: true };

    const cleanup = setupOutrunHapticsPolling({
      getWorld: () => worldWith(2, 3000),
      isMounted: () => gates.mounted,
      isReady: () => gates.ready,
      isPaused: () => gates.paused,
      shouldHapticsBeEnabled: () => gates.enabled,
      onOffRoad,
      onSteerDirection: jest.fn(),
    });

    gates.mounted = false;
    jest.advanceTimersByTime(100);
    expect(onOffRoad).not.toHaveBeenCalled();

    gates.mounted = true;
    gates.ready = false;
    jest.advanceTimersByTime(100);
    expect(onOffRoad).not.toHaveBeenCalled();

    gates.ready = true;
    gates.paused = true;
    jest.advanceTimersByTime(100);
    expect(onOffRoad).not.toHaveBeenCalled();

    gates.paused = false;
    gates.enabled = false;
    jest.advanceTimersByTime(100);
    expect(onOffRoad).not.toHaveBeenCalled();

    gates.enabled = true;
    jest.advanceTimersByTime(100);
    expect(onOffRoad).toHaveBeenCalledTimes(1);

    cleanup();
  });
});
