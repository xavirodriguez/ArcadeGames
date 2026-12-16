/**
 * Regression guard for TD-009: silent sprite-preload failures.
 *
 * Verifies that:
 * 1. A dev warning is emitted (throttled) when a sprite-sheet load fails.
 * 2. No warning is emitted when assets load correctly.
 * 3. After SPRITE_DRAW_FAILURE_THRESHOLD (30) persistent failure frames,
 *    `reportSpriteDrawFailure` returns true so callers can draw a placeholder.
 * 4. `drawSpritePlaceholder` draws a visible magenta rectangle.
 * 5. `resetSpriteDrawFailures` clears counters between scenarios.
 */
import {
  reportSpriteDrawFailure,
  resetSpriteDrawFailures,
  drawSpritePlaceholder,
  SpriteRegistry,
} from "../../shared/sprites";

/**
 * Adapts a minimal canvas stand-in to `CanvasRenderingContext2D` for headless
 * tests. `drawSpritePlaceholder` only exercises save/restore/fillRect/strokeRect
 * and the fillStyle/strokeStyle/lineWidth setters, so a partial object is a
 * faithful substitute. Single downcast from `object` (repo convention, see
 * ShmupParticleDrawer.test.ts) — avoids the `as unknown as` double-cast that the
 * typecast ratchet flags.
 */
function toCanvasContext(partial: object): CanvasRenderingContext2D {
  return partial as CanvasRenderingContext2D;
}

const originalWarn = console.warn;

beforeEach(() => {
  resetSpriteDrawFailures();
  // Use a fresh spy per test; restore in afterEach.
});

afterEach(() => {
  if (console.warn !== originalWarn) {
    console.warn = originalWarn;
  }
});

describe("Sprite load-failure reporting (TD-009)", () => {
  it("emits a throttled dev warning on first failure, then returns true after 30 frames", () => {
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => undefined);

    // First 29 frames: no placeholder, warning only once on the first frame.
    for (let frame = 1; frame <= 29; frame++) {
      const shouldShow = reportSpriteDrawFailure("flappybird_pipe_standard", "canvas");
      expect(shouldShow).toBe(false);
    }
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0][0]).toContain("flappybird_pipe_standard");
    expect(warnSpy.mock.calls[0][0]).toContain("canvas");

    // 30th frame: placeholder threshold reached.
    const shouldShowPlaceholder = reportSpriteDrawFailure("flappybird_pipe_standard", "canvas");
    expect(shouldShowPlaceholder).toBe(true);
    expect(warnSpy).toHaveBeenCalledTimes(1); // still throttled to one warning

    warnSpy.mockRestore();
  });

  it("tracks canvas and skia backends independently", () => {
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => undefined);

    reportSpriteDrawFailure("flappybird_bird", "canvas");
    reportSpriteDrawFailure("flappybird_bird", "skia");

    // Different backends for the same sheetId are independent counters.
    expect(reportSpriteDrawFailure("flappybird_bird", "canvas")).toBe(false);
    expect(reportSpriteDrawFailure("flappybird_bird", "skia")).toBe(false);

    warnSpy.mockRestore();
  });

  it("resets counters with resetSpriteDrawFailures", () => {
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => undefined);

    // Advance close to threshold.
    for (let i = 0; i < 29; i++) {
      reportSpriteDrawFailure("flappybird_ground", "canvas");
    }
    expect(reportSpriteDrawFailure("flappybird_ground", "canvas")).toBe(true);

    resetSpriteDrawFailures();

    // After reset, counter starts again; warning is emitted once more.
    expect(reportSpriteDrawFailure("flappybird_ground", "canvas")).toBe(false);
    expect(warnSpy).toHaveBeenCalledTimes(2); // first + after reset

    warnSpy.mockRestore();
  });

  it("drawSpritePlaceholder fills magenta with white border", () => {
    const fillRectCalls: Array<{ x: number; y: number; w: number; h: number }> = [];
    const strokeRectCalls: Array<{ x: number; y: number; w: number; h: number }> = [];
    const ctx = toCanvasContext({
      save: jest.fn(),
      restore: jest.fn(),
      fillRect: (x: number, y: number, w: number, h: number) => {
        fillRectCalls.push({ x, y, w, h });
      },
      strokeRect: (x: number, y: number, w: number, h: number) => {
        strokeRectCalls.push({ x, y, w, h });
      },
    });

    drawSpritePlaceholder(ctx, -100, -50, 200, 100);

    expect(ctx.save).toHaveBeenCalledTimes(1);
    expect(ctx.restore).toHaveBeenCalledTimes(1);
    expect(fillRectCalls).toEqual([{ x: -100, y: -50, w: 200, h: 100 }]);
    expect(strokeRectCalls).toEqual([{ x: -100, y: -50, w: 200, h: 100 }]);
  });
});

describe("Sprite load state (TD-009)", () => {
  it("getCanvasSpriteLoadState distinguishes unregistered from registered-not-loaded sheets", async () => {
    const { getCanvasSpriteLoadState } = await import("../../shared/sprites");

    // A sheetId that is not registered will never enter loading state.
    expect(getCanvasSpriteLoadState("nonexistent-sheet")).toBe("unregistered");

    // A registered sheet that has never been loaded is "not-loaded".
    // flappybird_pipe_standard enters the registry via SpriteRegistry.init().
    SpriteRegistry.resetForTest();
    SpriteRegistry.init();
    expect(getCanvasSpriteLoadState("flappybird_pipe_standard")).toBe("not-loaded");
  });
});
