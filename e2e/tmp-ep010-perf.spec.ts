import { test, expect } from "@playwright/test";

/**
 * Diagnostic AC-07 frame-budget profiler for EP-010 (Shogun & Streets).
 *
 * Excluded from default CI Playwright discovery (`tmp-*.spec.ts`); run via:
 *   pnpm run test:e2e:diagnostics -- tmp-ep010-perf.spec.ts
 */

interface FrameMetrics {
  game: "shogun" | "streets";
  route: string;
  cpuThrottleRate: number;
  framesSampled: number;
  avgMs: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  maxMs: number;
  over16_7MsCount: number;
  over33_3MsCount: number;
  consoleErrorCount: number;
  pageErrorCount: number;
}

async function sampleRafDeltas(
  page: import("@playwright/test").Page,
  sampleCount: number
): Promise<number[]> {
  return page.evaluate((count) => {
    return new Promise<number[]>((resolve) => {
      const deltas: number[] = [];
      let prev = performance.now();
      let warmup = 15;
      const step = (now: number) => {
        if (warmup > 0) {
          warmup -= 1;
          prev = now;
          requestAnimationFrame(step);
          return;
        }
        deltas.push(now - prev);
        prev = now;
        if (deltas.length >= count) {
          resolve(deltas);
          return;
        }
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }, sampleCount);
}

function summarize(
  game: "shogun" | "streets",
  route: string,
  cpuThrottleRate: number,
  deltas: number[],
  consoleErrorCount: number,
  pageErrorCount: number
): FrameMetrics {
  const sorted = [...deltas].sort((a, b) => a - b);
  const sum = deltas.reduce((acc, v) => acc + v, 0);
  const percentile = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] ?? 0;
  return {
    game,
    route,
    cpuThrottleRate,
    framesSampled: deltas.length,
    avgMs: Number((sum / deltas.length).toFixed(2)),
    p50Ms: Number(percentile(0.5).toFixed(2)),
    p95Ms: Number(percentile(0.95).toFixed(2)),
    p99Ms: Number(percentile(0.99).toFixed(2)),
    maxMs: Number((sorted[sorted.length - 1] ?? 0).toFixed(2)),
    over16_7MsCount: deltas.filter((d) => d > 16.7).length,
    over33_3MsCount: deltas.filter((d) => d > 33.3).length,
    consoleErrorCount,
    pageErrorCount,
  };
}

async function profileGame(
  page: import("@playwright/test").Page,
  game: "shogun" | "streets",
  route: string,
  holdKey: string,
  cpuThrottleRate: number,
  sampleCount: number
): Promise<FrameMetrics> {
  const pageErrors: Error[] = [];
  const consoleErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err));
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  await page.goto(route, { waitUntil: "domcontentloaded" });
  await expect(page.getByText("Loading CanvasKit...")).toBeHidden({ timeout: 25000 });

  const soloBtn = page.getByRole("button", { name: /SOLO/i }).first();
  await expect(soloBtn).toBeVisible({ timeout: 15000 });
  await soloBtn.click();

  const canvas = page.locator("canvas").first();
  await expect(canvas).toBeVisible({ timeout: 15000 });

  const client = await page.context().newCDPSession(page);
  if (cpuThrottleRate > 1) {
    await client.send("Emulation.setCPUThrottlingRate", { rate: cpuThrottleRate });
  }

  await page.keyboard.down(holdKey);
  const deltas = await sampleRafDeltas(page, sampleCount);
  await page.keyboard.up(holdKey);
  if (cpuThrottleRate > 1) {
    await client.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  }

  const metrics = summarize(
    game,
    route,
    cpuThrottleRate,
    deltas,
    consoleErrors.length,
    pageErrors.length
  );
  // eslint-disable-next-line no-console
  console.log(`EP010_AC07_METRICS:${JSON.stringify(metrics)}`);
  expect(pageErrors).toHaveLength(0);
  expect(consoleErrors).toHaveLength(0);
  return metrics;
}

test.describe("EP-010 AC-07 Frame Budget Profiling", () => {
  test("measures Shogun and Streets frame times at 1x and 4x CPU throttling", async ({ page }) => {
    const shogun1x = await profileGame(page, "shogun", "/shogun?seed=1600", "ArrowUp", 1, 120);
    const shogun4x = await profileGame(page, "shogun", "/shogun?seed=1600", "ArrowUp", 4, 180);
    const streets1x = await profileGame(page, "streets", "/streets?seed=1992", "ArrowRight", 1, 120);
    const streets4x = await profileGame(page, "streets", "/streets?seed=1992", "ArrowRight", 4, 180);

    expect(shogun1x.framesSampled).toBe(120);
    expect(shogun4x.framesSampled).toBe(180);
    expect(streets1x.framesSampled).toBe(120);
    expect(streets4x.framesSampled).toBe(180);
  });
});
