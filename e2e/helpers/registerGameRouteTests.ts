import { test, expect } from "@playwright/test";

export interface GameRoute {
  name: string;
  path: string;
}

/** Registers the existing route smoke assertions for one isolated E2E group. */
export function registerGameRouteTests(routes: readonly GameRoute[]): void {
  test.describe("Game Launch Test Suite", () => {
    for (const game of routes) {
      test(`Can open, render, and interact with ${game.name} (${game.path}) without runtime crash`, async ({ page }, testInfo) => {
        const pageErrors: Error[] = [];
        const consoleErrors: string[] = [];

        page.on("pageerror", (err) => pageErrors.push(err));
        page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });

        await page.goto(game.path, { waitUntil: "domcontentloaded" });
        await expect(page.getByText("Loading CanvasKit...")).toBeHidden({ timeout: 20000 });
        const primaryElement = page.locator("canvas:visible, [role='button']:visible").first();
        await expect(primaryElement).toBeVisible({ timeout: 15000 });

        await page.keyboard.press("Space");
        await page.keyboard.press("ArrowRight");
        await page.keyboard.press("ArrowLeft");
        await page.mouse.click(640, 360);
        await expect(page.locator("body")).toBeVisible();
        expect(pageErrors, `Unhandled errors on ${game.name}: ${pageErrors.map((error) => error.message).join(", ")}`).toHaveLength(0);
        expect(consoleErrors, `Browser console errors on ${game.name}: ${consoleErrors.join(", ")}`).toHaveLength(0);
        await page.screenshot({
          path: testInfo.outputPath(`${game.name.replace(/\s+/g, "_").toLowerCase()}_screenshot.png`),
          fullPage: true,
        });
      });
    }
  });
}
