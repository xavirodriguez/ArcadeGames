import { test, expect } from "@playwright/test";
import * as fs from "fs";
import * as path from "path";
import {
  resolveFroggerRenderedLayout,
  type FroggerRect
} from "../src/games/frogger/presentation/FroggerLayout";
import { resolveViewport } from "../packages/core/src/renderer/shared/Viewport";
import type { FroggerE2EDebugApi } from "../src/games/frogger/debug/FroggerE2EDebug";

const SEED = 12345;
const CAPTURE_DIR = path.resolve(__dirname, "..", "docs", "frogger", "captures");

interface ViewportSpec {
  width: number;
  height: number;
}

interface FroggerDebugWindow extends Window {
  __froggerDebug?: FroggerE2EDebugApi;
}

const VIEWPORTS: ViewportSpec[] = [
  { width: 390, height: 844 },
  { width: 360, height: 800 },
  { width: 1280, height: 720 }
];

async function waitForFroggerDebug(page: import("@playwright/test").Page): Promise<void> {
  await page.waitForFunction(
    () => typeof (window as FroggerDebugWindow).__froggerDebug?.applyFixture === "function",
    undefined,
    { timeout: 30000 }
  );
}

async function waitForRenderedFrames(page: import("@playwright/test").Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      })
  );
}

function overlapsBand(
  rect: Pick<FroggerRect, "top" | "bottom"> | null,
  band: { top: number; bottom: number }
): boolean {
  if (!rect) return false;
  return rect.bottom > band.top && rect.top < band.bottom;
}

test.describe("Frogger visual baseline", () => {
  for (const viewport of VIEWPORTS) {
    test(`captures ${viewport.width}x${viewport.height}`, async ({ page }) => {
      test.setTimeout(180000);
      await page.setViewportSize({ width: viewport.width, height: viewport.height });

      const pageErrors: Error[] = [];
      const textShadowWarnings: string[] = [];
      page.on("pageerror", (error) => pageErrors.push(error));
      page.on("console", (message) => {
        if (message.text().includes("textShadow")) {
          textShadowWarnings.push(message.text());
        }
      });

      await page.goto(`/frogger?seed=${SEED}`, { waitUntil: "domcontentloaded" });
      await expect(page.locator("canvas").first()).toBeVisible({ timeout: 30000 });
      await waitForFroggerDebug(page);

      await page.evaluate(() => (window as FroggerDebugWindow).__froggerDebug!.applyFixture());
      await page.evaluate(() => (window as FroggerDebugWindow).__froggerDebug!.pause());

      await waitForRenderedFrames(page);

      fs.mkdirSync(CAPTURE_DIR, { recursive: true });
      const fileName = `after-${viewport.width}x${viewport.height}.png`;
      await page.locator("canvas").first().screenshot({
        path: path.join(CAPTURE_DIR, fileName),
      });

      // Measure against the renderer's fitted viewport, not the full-screen canvas
      // element, and against the actual D-pad rather than the transparent gesture
      // surface that covers the whole screen.
      const metrics = await page.evaluate(() => {
        const debug = (window as FroggerDebugWindow).__froggerDebug!;
        const canvas = document.querySelector("canvas");
        if (!canvas) return null;
        const canvasRect = canvas.getBoundingClientRect();
        const collect = (selector: string) => {
          const element = document.querySelector(selector) as HTMLElement | null;
          if (!element) return null;
          const rect = element.getBoundingClientRect();
          return {
            top: rect.top,
            bottom: rect.bottom,
            left: rect.left,
            right: rect.right,
            width: rect.width,
            height: rect.height
          } satisfies FroggerRect;
        };

        return {
          canvasRect: {
            top: canvasRect.top,
            bottom: canvasRect.bottom,
            left: canvasRect.left,
            right: canvasRect.right,
            width: canvasRect.width,
            height: canvasRect.height
          } satisfies FroggerRect,
          layout: debug.getLayout(),
          hudRect: collect('[data-testid="frogger-hud"]'),
          dpadRect: collect('[data-testid="frogger-dpad"]'),
          gestureSurfaceRect: collect('[data-testid="frogger-controls"]'),
          scrollWidth: document.documentElement.scrollWidth
        };
      });

      const fitted = metrics
        ? (() => {
            const vp = resolveViewport({
              revision: 1,
              screen: { x: metrics.canvasRect.left, y: metrics.canvasRect.top, width: metrics.canvasRect.width, height: metrics.canvasRect.height, safeArea: { top: 0, right: 0, bottom: 0, left: 0 } },
              surface: { pixelWidth: metrics.canvasRect.width, pixelHeight: metrics.canvasRect.height, pixelRatio: 1 },
              availableRegion: { x: metrics.canvasRect.left, y: metrics.canvasRect.top, width: metrics.canvasRect.width, height: metrics.canvasRect.height },
              gameConfig: { referenceWidth: metrics.layout.viewportWidth, referenceHeight: metrics.layout.viewportHeight, aspectRatioPolicy: "contain" },
            });
            return vp.status === "success" ? resolveFroggerRenderedLayout(vp.snapshot.game, metrics.layout.totalRows) : null;
          })()
        : null;

      console.log(
        `FROGGER_BASELINE_METRICS_${viewport.width}x${viewport.height}>>>${JSON.stringify({
          ...metrics,
          fitted
        })}<<<`
      );

      expect(textShadowWarnings).toEqual([]);
      expect(pageErrors).toEqual([]);
      expect(metrics).not.toBeNull();
      expect(fitted).not.toBeNull();
      if (!metrics || !fitted) return;

      const band = fitted.playfieldBand;
      expect(metrics.hudRect).not.toBeNull();
      expect(metrics.dpadRect).not.toBeNull();
      if (!metrics.hudRect || !metrics.dpadRect) return;

      expect(overlapsBand(metrics.hudRect, band)).toBe(false);
      expect(overlapsBand(metrics.dpadRect, band)).toBe(false);
      expect(metrics.hudRect.bottom).toBeLessThanOrEqual(band.top);
      expect(metrics.dpadRect.top).toBeGreaterThanOrEqual(band.bottom);
      // The D-pad occupies the reserved strip below the canvas, not the canvas itself.
      expect(metrics.dpadRect.top).toBeGreaterThanOrEqual(metrics.canvasRect.bottom);
      expect(metrics.dpadRect.bottom).toBeLessThanOrEqual(viewport.height);

      for (const rect of [metrics.hudRect, metrics.dpadRect]) {
        expect(rect.left).toBeGreaterThanOrEqual(metrics.canvasRect.left);
        expect(rect.right).toBeLessThanOrEqual(metrics.canvasRect.right);
      }
      expect(metrics.scrollWidth).toBeLessThanOrEqual(viewport.width);
    });
  }
});
