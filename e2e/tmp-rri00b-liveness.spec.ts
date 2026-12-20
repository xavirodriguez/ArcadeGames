/**
 * RRI-00B bounded pilot — web / Canvas liveness reproduction.
 *
 * Temporary diagnostic spec: excluded from normal discovery, run via
 * `pnpm run test:e2e:diagnostics e2e/tmp-rri00b-liveness.spec.ts`.
 *
 * Cell A (affected): /frogger — samples the real simulation state exposed by
 * `window.__froggerDebug.getState()`; a stalled interval is one where
 * `timeRemaining` stays flat while `isPaused === false`.
 *
 * Cell B (control): /pong — no simulation debug API exists, so the measured
 * signal is browser frame progress (rAF counter). Simulation progress for the
 * control cell is explicitly NOT_MEASURED, not inferred from frames.
 *
 * Per-attempt classification: stalled / clean / indeterminate. Cell-level:
 * confirmada (>=2/3 stalled), descartada (3/3 clean), indeterminada (else).
 * A recovered stall still counts as a stall signal (never as a clean run).
 */
import { test, expect, type Page } from "@playwright/test";

const SEED = 12345;
const SAMPLE_MS = 500;
const SAMPLES = 10; // 5 s per attempt
const ATTEMPTS = 3;

interface FroggerDebugWindow extends Window {
  __froggerDebug?: {
    applyFixture: () => void;
    resume: () => void;
    getState: () => {
      timeRemaining: number;
      isPaused: boolean;
      level: number;
      score: number;
    };
  };
}

interface FrameWindow extends Window {
  __rriFrames?: number;
}

interface AttemptResult {
  attempt: number;
  classification: "stalled" | "clean" | "indeterminate";
  progress: number;
  flatIntervals: number;
  pausedSamples: number;
  samples: number[];
}

/**
 * Navigation infrastructure guard only: Expo Fast Refresh from concurrent
 * source changes can abort an in-flight goto. One bounded retry; this is NOT
 * a stall retry — no measurement exists when the abort happens.
 */
async function gotoWithRetry(page: Page, url: string): Promise<void> {
  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 90000 });
  } catch (error) {
    if (!String(error).includes("ERR_ABORTED")) throw error;
    await page.waitForTimeout(2000);
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 90000 });
  }
}

function classify(result: Omit<AttemptResult, "classification">): AttemptResult["classification"] {
  if (result.pausedSamples > 0) return "indeterminate";
  if (result.flatIntervals > 0 || result.progress <= 0) return "stalled";
  return "clean";
}

function classifyCell(results: AttemptResult[]): string {
  const stalled = results.filter((r) => r.classification === "stalled").length;
  const clean = results.filter((r) => r.classification === "clean").length;
  if (stalled >= 2) return "confirmada";
  if (clean === ATTEMPTS) return "descartada";
  return "indeterminada";
}

async function sampleFrogger(page: Page, attempt: number): Promise<AttemptResult> {
  await gotoWithRetry(page, `/frogger?seed=${SEED}`);
  await expect(page.locator("canvas").first()).toBeVisible({ timeout: 90000 });
  await page.waitForFunction(
    () => typeof (window as FroggerDebugWindow).__froggerDebug?.applyFixture === "function",
    undefined,
    { timeout: 60000 }
  );
  await page.evaluate(() => {
    const debug = (window as FroggerDebugWindow).__froggerDebug!;
    debug.applyFixture();
    debug.resume();
  });

  const samples: number[] = [];
  let flatIntervals = 0;
  let pausedSamples = 0;
  let previous = await page.evaluate(
    () => (window as FroggerDebugWindow).__froggerDebug!.getState().timeRemaining
  );

  for (let i = 0; i < SAMPLES; i++) {
    await page.waitForTimeout(SAMPLE_MS);
    const state = await page.evaluate(
      () => (window as FroggerDebugWindow).__froggerDebug!.getState()
    );
    samples.push(state.timeRemaining);
    if (state.isPaused) pausedSamples++;
    if (state.timeRemaining === previous) flatIntervals++;
    previous = state.timeRemaining;
  }

  // timeRemaining is a countdown: decreasing means forward progress.
  const base = {
    attempt,
    progress: samples[0] - samples[samples.length - 1],
    flatIntervals,
    pausedSamples,
    samples,
  };
  return { ...base, classification: classify(base) };
}

async function samplePongFrames(page: Page, attempt: number): Promise<AttemptResult> {
  await gotoWithRetry(page, `/pong?seed=${SEED}`);
  // Pong renders a StartScreen until a mode is chosen; no canvas exists yet.
  await page.locator('[aria-label*="Modo Local"]').first().click({ timeout: 60000 });
  await expect(page.locator("canvas").first()).toBeVisible({ timeout: 90000 });
  await page.evaluate(() => {
    const w = window as FrameWindow;
    w.__rriFrames = 0;
    const step = () => {
      w.__rriFrames = (w.__rriFrames ?? 0) + 1;
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });

  const samples: number[] = [];
  for (let i = 0; i < SAMPLES; i++) {
    await page.waitForTimeout(SAMPLE_MS);
    samples.push(
      await page.evaluate(() => (window as FrameWindow).__rriFrames ?? 0)
    );
  }

  let flatIntervals = 0;
  for (let i = 1; i < samples.length; i++) {
    if (samples[i] === samples[i - 1]) flatIntervals++;
  }
  const base = {
    attempt,
    progress: samples[samples.length - 1] - samples[0],
    flatIntervals,
    pausedSamples: 0,
    samples,
  };
  return { ...base, classification: classify(base) };
}

test.describe("RRI-00B bounded pilot (web/Canvas)", () => {
  test("cell A: /frogger affected — simulation progress", async ({ page }) => {
    test.setTimeout(600000);
    const results: AttemptResult[] = [];
    for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
      results.push(await sampleFrogger(page, attempt));
    }
    console.log(
      `[RRI-00B][AFFECTED frogger] ${JSON.stringify({ cell: classifyCell(results), results })}`
    );
    // Structural guard: the cell must actually collect 3 full sample series.
    expect(results).toHaveLength(ATTEMPTS);
    for (const r of results) expect(r.samples).toHaveLength(SAMPLES);
  });

  test("cell B: /pong control — browser frame progress (simulation NOT_MEASURED)", async ({
    page,
  }) => {
    test.setTimeout(600000);
    const results: AttemptResult[] = [];
    for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
      results.push(await samplePongFrames(page, attempt));
    }
    console.log(
      `[RRI-00B][CONTROL pong/rAF] ${JSON.stringify({ cell: classifyCell(results), results })}`
    );
    expect(results).toHaveLength(ATTEMPTS);
    for (const r of results) expect(r.samples).toHaveLength(SAMPLES);
  });
});
