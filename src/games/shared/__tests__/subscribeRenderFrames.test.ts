import type { RenderCallback } from "@arcadekernel/core";
import {
  subscribeRenderFrames,
  resolveWorldProp,
} from "../rendering/subscribeRenderFrames";

/**
 * ST-012: render-loop consumers must receive the *current* world per frame.
 * `BaseGame.restart()` swaps the World instance; a captured value keeps
 * rendering the torn-down world, a getter follows the swap immediately.
 */
describe("ST-012 subscribeRenderFrames world resolution", () => {
  function createFakeLoop() {
    const listeners: RenderCallback[] = [];
    return {
      subscribeRender(cb: RenderCallback) {
        listeners.push(cb);
        return () => {
          const index = listeners.indexOf(cb);
          if (index >= 0) listeners.splice(index, 1);
        };
      },
      tick(alpha = 0, rawDeltaSeconds = 1 / 60) {
        for (const cb of [...listeners]) cb(alpha, rawDeltaSeconds);
      },
    };
  }

  it("resolveWorldProp passes values through and invokes getters", () => {
    const world = { id: "w" };
    expect(resolveWorldProp(world)).toBe(world);
    expect(resolveWorldProp(() => world)).toBe(world);
  });

  it("getter consumer follows the world swap after restart", () => {
    const loop = createFakeLoop();
    const worldBefore = { id: "before-restart" };
    const worldAfter = { id: "after-restart" };
    let current: { id: string } = worldBefore;

    const frames: Array<{ id: string }> = [];
    const unsubscribe = subscribeRenderFrames(loop, () => current, (world) => {
      frames.push(world);
    });

    loop.tick();
    current = worldAfter; // BaseGame.restart() swap
    loop.tick();

    expect(frames).toEqual([worldBefore, worldAfter]);
    unsubscribe();
  });

  it("value consumer stays on the captured world (the defect the getter fixes)", () => {
    const loop = createFakeLoop();
    const worldBefore = { id: "before-restart" };
    const worldAfter = { id: "after-restart" };
    let current: { id: string } = worldBefore;

    const frames: Array<{ id: string }> = [];
    // Captured prop value, resolved as `() => world` like the pre-ST-012 call sites.
    const captured = resolveWorldProp(current);
    const unsubscribe = subscribeRenderFrames(loop, () => captured, (world) => {
      frames.push(world);
    });

    loop.tick();
    current = worldAfter;
    loop.tick();

    expect(frames).toEqual([worldBefore, worldBefore]);
    expect(current).toBe(worldAfter);
    unsubscribe();
  });
});
