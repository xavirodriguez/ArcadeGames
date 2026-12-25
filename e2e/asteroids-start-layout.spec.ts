import { expect, test } from "@playwright/test";

interface ViewportSpec {
  name: string;
  width: number;
  height: number;
}

const VIEWPORTS: ViewportSpec[] = [
  { name: "portrait phone", width: 390, height: 844 },
  { name: "16:9 landscape", width: 1280, height: 720 },
  { name: "18:9 landscape", width: 900, height: 450 },
  { name: "19.5:9 landscape", width: 871, height: 402 },
  { name: "20:9 landscape", width: 900, height: 405 },
  { name: "21:9 landscape", width: 945, height: 405 },
  { name: "compact landscape", width: 640, height: 360 },
];

async function expectSingleLine(page: import("@playwright/test").Page, text: string): Promise<void> {
  const label = page.getByText(text, { exact: true });
  await expect(label).toBeVisible();
  const lineCount = await label.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    return range.getClientRects().length;
  });
  expect(lineCount, `"${text}" should occupy one rendered line`).toBe(1);
}

test.describe("Asteroids mobile start-screen layout", () => {
  for (const viewport of VIEWPORTS) {
    test(`keeps selectors readable and actions reachable at ${viewport.name} (${viewport.width}x${viewport.height})`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto("/asteroids", { waitUntil: "domcontentloaded" });

      const scroll = page.getByTestId("asteroids-start-scroll");
      await expect(scroll).toBeVisible();
      await expect(page.getByTestId("asteroids-visual-selector")).toBeVisible();

      await expectSingleLine(page, "CLÁSICO");
      await expectSingleLine(page, "MOD ICEBERG");

      const horizontalOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(horizontalOverflow, "the menu must not create horizontal page overflow").toBe(false);

      await scroll.evaluate((element) => {
        element.scrollTop = element.scrollHeight;
      });
      await page.waitForFunction(() => {
        const element = document.querySelector('[data-testid="asteroids-start-scroll"]');
        if (!element) return false;
        return element.scrollTop + element.clientHeight >= element.scrollHeight - 1;
      });

      const actionsBounds = await page.getByTestId("asteroids-start-actions").evaluate((element) => {
        const bounds = element.getBoundingClientRect();
        const scrollBounds = element.closest('[data-testid="asteroids-start-scroll"]')?.getBoundingClientRect();
        return scrollBounds
          ? { top: bounds.top, bottom: bounds.bottom, viewportTop: scrollBounds.top, viewportBottom: scrollBounds.bottom }
          : null;
      });

      expect(actionsBounds).not.toBeNull();
      if (!actionsBounds) return;
      expect(actionsBounds.top).toBeGreaterThanOrEqual(actionsBounds.viewportTop - 1);
      expect(actionsBounds.bottom).toBeLessThanOrEqual(actionsBounds.viewportBottom + 1);
    });
  }

  test("recalculates the menu bounds when orientation changes", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/asteroids", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("asteroids-start-scroll")).toBeVisible();

    await page.setViewportSize({ width: 873, height: 393 });
    await expectSingleLine(page, "CLÁSICO");
    await expectSingleLine(page, "MOD ICEBERG");

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasHorizontalOverflow).toBe(false);
  });
});
