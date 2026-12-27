import { TouchInputState, World } from "@arcadekernel/core";
import { syncTouchInputStateResource } from "../useTouchInputStateResource";

/**
 * ST-012 (AC-03): after `BaseGame.restart()` swaps the World instance, the
 * screen-owned TouchInputState must be registered on the NEW world. The
 * pre-ST-012 inline effect depended only on `[game]` (identity stable), so
 * the resource stayed registered only on the torn-down world and touch
 * input died silently.
 */
describe("ST-012 syncTouchInputStateResource", () => {
  it("registers the touch state on the world resolved at call time", () => {
    const worldBefore = new World();
    const worldAfter = new World();
    const touchState = new TouchInputState();
    let current: World = worldBefore;

    expect(syncTouchInputStateResource(() => current, touchState)).toBe(true);
    expect(worldBefore.getResource<TouchInputState>("TouchInputState")).toBe(touchState);
    expect(worldAfter.getResource<TouchInputState>("TouchInputState")).toBeUndefined();

    current = worldAfter; // BaseGame.restart() swap
    expect(syncTouchInputStateResource(() => current, touchState)).toBe(true);
    expect(worldAfter.getResource<TouchInputState>("TouchInputState")).toBe(touchState);
  });

  it("is a no-op without a world or touch state", () => {
    const world = new World();
    expect(syncTouchInputStateResource(() => null, new TouchInputState())).toBe(false);
    expect(syncTouchInputStateResource(() => world, null)).toBe(false);
    expect(world.getResource("TouchInputState")).toBeUndefined();
  });
});
