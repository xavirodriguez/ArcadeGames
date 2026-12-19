import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

let mockPlatformOS = "web";
jest.mock("react-native", () => ({
  Platform: { get OS(): string { return mockPlatformOS; } },
}));

import { resolveShowTouchControls, useShowTouchControls } from "../useShowTouchControls";

/**
 * Pointer-type gating for on-screen touch controls (Fix E): desktop web hides
 * the touch overlay; native and coarse-pointer web keep it visible.
 */
describe("resolveShowTouchControls", () => {
  it("shows touch controls on native platforms regardless of pointer detection", () => {
    expect(resolveShowTouchControls("ios", false)).toBe(true);
    expect(resolveShowTouchControls("android", false)).toBe(true);
    expect(resolveShowTouchControls("ios", true)).toBe(true);
  });

  it("shows touch controls on web when the primary pointer is coarse (touch)", () => {
    expect(resolveShowTouchControls("web", true)).toBe(true);
  });

  it("hides touch controls on web with a fine pointer (mouse/trackpad)", () => {
    expect(resolveShowTouchControls("web", false)).toBe(false);
  });
});

/**
 * Hook-level tests. Full-screen rendering is impractical in this repo (no RN
 * Testing Library; screens pull entire game stacks), so the hook is exercised
 * through a minimal SSR probe: the `useTouchDevice` initial state reads the
 * `(pointer: coarse)` media query synchronously during the first render.
 */
describe("useShowTouchControls (hook)", () => {
  const globalScope = globalThis as { window?: unknown };

  function setPointerCoarse(matches: boolean): void {
    globalScope.window = {
      matchMedia: () => ({
        matches,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        addListener: () => undefined,
        removeListener: () => undefined,
      }),
    };
  }

  function renderHookValue(): boolean | undefined {
    let captured: boolean | undefined;
    const Probe = () => {
      captured = useShowTouchControls();
      return null;
    };
    renderToStaticMarkup(React.createElement(Probe));
    return captured;
  }

  afterEach(() => {
    delete globalScope.window;
    mockPlatformOS = "web";
  });

  it("returns true on web when matchMedia reports a coarse primary pointer", () => {
    mockPlatformOS = "web";
    setPointerCoarse(true);
    expect(renderHookValue()).toBe(true);
  });

  it("returns false on web when matchMedia reports a fine primary pointer", () => {
    mockPlatformOS = "web";
    setPointerCoarse(false);
    expect(renderHookValue()).toBe(false);
  });

  it("returns true on native platforms even without touch detection", () => {
    mockPlatformOS = "ios";
    setPointerCoarse(false);
    expect(renderHookValue()).toBe(true);
    mockPlatformOS = "android";
    expect(renderHookValue()).toBe(true);
  });
});
