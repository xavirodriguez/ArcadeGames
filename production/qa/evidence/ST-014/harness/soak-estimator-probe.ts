/**
 * ST-014 probe: estimator noise of OnboardingSoakStress's degradation check.
 *
 * The soak test asserts post < baseline*2 + 0.01 where baseline and post are
 * each measureAvgMs(fn, 60) after only 10 warmup iterations (see
 * src/components/platformer/__tests__/OnboardingSoakStress.test.ts:276-282).
 *
 * This probe isolates the estimator from any real degradation: it initializes
 * the same game (seed 41873, levelSet onboarding), then repeatedly measures
 * seg/hint avg-ms twice back-to-back with NOTHING changing in between
 * ("baseline" -> immediate "post"). Under this null, post/baseline must be
 * ~1; any pair with post > baseline*2 + 0.01 is a false failure produced by
 * estimator noise alone (short 60-sample window + scheduling stalls).
 *
 * Usage (from repo root):
 *   node --import tsx production/qa/evidence/ST-014/harness/soak-estimator-probe.ts --pairs 200 --label idle
 *   node --import tsx production/qa/evidence/ST-014/harness/soak-estimator-probe.ts --pairs 200 --label load16 --spinners 16
 *   node --import tsx production/qa/evidence/ST-014/harness/soak-estimator-probe.ts --pairs 200 --label toggle --toggle-spinners 16
 *
 * --toggle-spinners N: N spinners exist for the whole probe but are SIGSTOPped
 * during each "baseline" window and SIGCONTed during each "post" window. This
 * reproduces the B.5 pattern (quiet baseline window, contended post window)
 * deterministically, instead of relying on ambient load spikes.
 *
 * Output: ../raw/probe-soak-estimator-<label>.json
 * Measurement only: this file is not a test and asserts nothing.
 */
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PlatformerGame } from "../../../../../src/games/platformer/PlatformerGame";
import { OnboardingSegmentSystem } from "../../../../../src/games/platformer/systems/OnboardingSegmentSystem";
import { OnboardingHintSystem } from "../../../../../src/games/platformer/systems/OnboardingHintSystem";

const FIXED_DT = 1 / 60;

// Exact replica of the helper in OnboardingSoakStress.test.ts:276-282.
function measureAvgMs(fn: () => void, iterations: number): number {
  for (let i = 0; i < 10; i++) fn();
  const start = performance.now();
  for (let i = 0; i < iterations; i++) fn();
  return (performance.now() - start) / iterations;
}

const argv = process.argv.slice(2);
const opt = (name: string, fallback: string): string => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
};
const pairs = Number(opt("pairs", "200"));
const label = opt("label", "idle");
const spinnerCount = Number(opt("toggle-spinners", "0")) || Number(opt("spinners", "0"));
const toggleMode = Number(opt("toggle-spinners", "0")) > 0;
const warmupPairsDiscarded = 5;

const HERE = path.dirname(fileURLToPath(import.meta.url));
const spinPath = path.join(HERE, "spin.mjs");
const spinnerNice = opt("spinner-nice", "10");
const spinners: ReturnType<typeof spawn>[] = [];
for (let i = 0; i < spinnerCount; i++) {
  spinners.push(spawn("nice", ["-n", spinnerNice, process.execPath, spinPath], { detached: true, stdio: "ignore" }));
}
const signalSpinners = (sig: NodeJS.Signals) => {
  for (const p of spinners) {
    try {
      process.kill(-(p.pid as number), sig);
    } catch {
      try {
        p.kill(sig);
      } catch {}
    }
  }
};
const stopSpinners = () => signalSpinners("SIGKILL");

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main(): Promise<void> {
  if (spinnerCount > 0) await sleep(8000);
  if (toggleMode) signalSpinners("SIGSTOP");
  const loadBefore = os.loadavg().map((v) => +v.toFixed(2));
  const game = new PlatformerGame({ seed: 41873, gameOptions: { levelSet: "onboarding" } });
  await game.init();
  const records: Array<{
    pair: number;
    baselineSeg: number;
    postSeg: number;
    ratioSeg: number;
    baselineHint: number;
    postHint: number;
    ratioHint: number;
    wouldFailSeg: boolean;
    wouldFailHint: boolean;
  }> = [];
  try {
    const world = game.getWorld();
    const segSys = new OnboardingSegmentSystem();
    const hintSys = new OnboardingHintSystem();
    for (let i = 0; i < pairs + warmupPairsDiscarded; i++) {
      if (toggleMode) signalSpinners("SIGSTOP");
      const baselineSeg = measureAvgMs(() => segSys.update(world, FIXED_DT), 60);
      const baselineHint = measureAvgMs(() => hintSys.update(world, FIXED_DT), 60);
      if (toggleMode) signalSpinners("SIGCONT");
      const postSeg = measureAvgMs(() => segSys.update(world, FIXED_DT), 60);
      const postHint = measureAvgMs(() => hintSys.update(world, FIXED_DT), 60);
      if (i < warmupPairsDiscarded) continue;
      records.push({
        pair: i - warmupPairsDiscarded + 1,
        baselineSeg: +baselineSeg.toFixed(6),
        postSeg: +postSeg.toFixed(6),
        ratioSeg: +(postSeg / baselineSeg).toFixed(4),
        baselineHint: +baselineHint.toFixed(6),
        postHint: +postHint.toFixed(6),
        ratioHint: +(postHint / baselineHint).toFixed(4),
        wouldFailSeg: postSeg >= baselineSeg * 2 + 0.01,
        wouldFailHint: postHint >= baselineHint * 2 + 0.01,
      });
    }
  } finally {
    game.destroy();
  }
  const loadAfter = os.loadavg().map((v) => +v.toFixed(2));
  const out = {
    probe: "soak-estimator-null",
    label,
    mode: toggleMode ? "step-load: baseline idle (spinners SIGSTOP), post loaded (SIGCONT)" : spinnerCount > 0 ? "constant-load" : "idle",
    pairs: records.length,
    warmupPairsDiscarded,
    spinners: spinnerCount,
    spinnerNice,
    cores: os.cpus().length,
    loadBefore,
    loadAfter,
    timestampIso: new Date().toISOString(),
    wouldFailSegCount: records.filter((r) => r.wouldFailSeg).length,
    wouldFailHintCount: records.filter((r) => r.wouldFailHint).length,
    records,
  };
  const outPath = path.join(HERE, "..", "raw", `probe-soak-estimator-${label}.json`);
  writeFileSync(outPath, JSON.stringify(out, null, 2));
  console.log(
    `[probe] label=${label} pairs=${records.length} wouldFailSeg=${out.wouldFailSegCount} wouldFailHint=${out.wouldFailHintCount} -> ${outPath}`,
  );
}

main()
  .catch((err) => {
    console.error("[probe] FAILED", err);
    process.exitCode = 1;
  })
  .finally(() => {
    stopSpinners();
    process.exit(process.exitCode ?? 0);
  });
