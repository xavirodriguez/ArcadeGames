import { test, expect } from "@playwright/test";

test.describe("Game Launch Test Suite", () => {
  test("Main menu loads correctly", async ({ page }, testInfo) => {
    const pageErrors: Error[] = [];
    const consoleErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err));
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/", { waitUntil: "domcontentloaded" });

    // Ensure CanvasKit / Root Layout initialization has completed
    await expect(page.getByText("Loading CanvasKit...")).toBeHidden({ timeout: 20000 });

    // Wait for something characteristic of the main menu
    const titleOrButton = page
      .locator("text=/Arcade|Story Campaign|Campaña|Asteroids|Play/i")
      .first();

    await expect(titleOrButton).toBeVisible({ timeout: 15000 });

    // Ensure no unhandled JavaScript errors
    expect(
      pageErrors,
      `Unhandled errors on main menu: ${pageErrors.map((e) => e.message).join(", ")}`
    ).toHaveLength(0);
    expect(consoleErrors, `Browser console errors on main menu: ${consoleErrors.join(", ")}`).toHaveLength(0);

    // Capture screenshot for artifacts
    await page.screenshot({
      path: testInfo.outputPath("main_menu.png"),
      fullPage: true,
    });
  });

  test("Can navigate to Story Campaign by clicking on main menu button", async ({ page }) => {
    const pageErrors: Error[] = [];
    const consoleErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err));
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/", { waitUntil: "domcontentloaded" });

    // Ensure CanvasKit / Root Layout initialization has completed
    await expect(page.getByText("Loading CanvasKit...")).toBeHidden({ timeout: 20000 });

    // Click the Campaign button (Story Campaign or Campaña Historia depending on locale)
    const campaignBtn = page.locator("text=/Story Campaign|Campaña Historia/i").first();
    await expect(campaignBtn).toBeVisible({ timeout: 15000 });
    await campaignBtn.click();

    const campaignElement = page.locator("canvas:visible, [role='button']:visible").first();
    await expect(campaignElement).toBeVisible({ timeout: 15000 });

    expect(pageErrors, `Unhandled errors opening Campaign from menu: ${pageErrors.map(e => e.message).join(", ")}`).toHaveLength(0);
    expect(consoleErrors, `Browser console errors opening Campaign: ${consoleErrors.join(", ")}`).toHaveLength(0);
  });
});
