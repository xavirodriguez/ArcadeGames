#!/usr/bin/env node
/**
 * ST-014 measurement harness (spike: measure only, never touch budgets).
 *
 * Runs one sensitive Jest suite N times under a named condition and writes
 * one JSON record per run to ../raw/. Load conditions spawn NICE'd busy-loop
 * processes (spin.mjs) to create known CPU oversubscription on top of the
 * 4-core test machine. Load average is sampled every 500 ms while the suite
 * runs; the 1-minute loadavg lags spinner startup, so contention level is
 * reported primarily as spinner count per core plus the sampled series.
 *
 * Usage:
 *   node run-measurements.mjs --suite stress --condition idle   --n 10
 *   node run-measurements.mjs --suite soak   --condition load16 --n 10
 *   node run-measurements.mjs --suite stress --condition load32 --n 10
 *   node run-measurements.mjs --suite full   --condition idle   --n 1
 *   node run-measurements.mjs --suite broadphase --condition idle --n 3
 *
 * Suites: stress | soak | full | broadphase | bolt | corestress | stomp |
 *         onboardingperf | shmupsoak
 * Conditions: idle (0 spinners) | load8 | load16 | load32 (N spinners, nice 10)
 */
import { spawn, execFileSync } from "node:child_process";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EVIDENCE = path.resolve(HERE, "..");
const RAW = path.join(EVIDENCE, "raw");
mkdirSync(RAW, { recursive: true });
const REPO_ROOT = path.resolve(HERE, "../../../../..");

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, cur, i, arr) => {
    if (cur.startsWith("--")) acc.push([cur.slice(2), arr[i + 1]]);
    return acc;
  }, []),
);
const suite = args.suite;
const condition = args.condition ?? "idle";
const n = Number(args.n ?? 1);
const spinnersFor = { idle: 0, load8: 8, load16: 16, load32: 32 };
if (!suite || !(condition in spinnersFor) || !Number.isFinite(n) || n < 1) {
  console.error("usage: --suite <s> --condition idle|load8|load16|load32 --n <int>");
  process.exit(2);
}
const spinnerCount = spinnersFor[condition];
const cores = os.cpus().length;

const SUITES = {
  stress: {
    cmd: ["pnpm", ["exec", "jest", "--config", "packages/core/jest.config.cjs", "--runInBand", "packages/core/tests/stress.test.ts"]],
    parse(output) {
      const m = output.match(/took (\d+)ms \(([\d.]+)ms\/frame\)/);
      return m ? { metricName: "msPerFrame", msPerFrame: Number(m[2]), durationMsLogged: Number(m[1]), budget: 50 } : {};
    },
  },
  soak: {
    cmd: ["pnpm", ["exec", "jest", "--runInBand", "OnboardingSoakStress"]],
    parse(output) {
      // Metric is not logged on PASS; on FAIL Jest prints Expected/Received.
      const exp = output.match(/Expected: <\s*([\d.]+)/);
      const rec = output.match(/Received:\s*([\d.]+)/);
      return exp && rec
        ? { metricName: "postAvgMs(first failing assertion)", expectedBelow: Number(exp[1]), received: Number(rec[1]) }
        : { metricName: "postAvgMs", note: "not observable on PASS (no log in test)" };
    },
  },
  full: {
    cmd: ["pnpm", ["run", "test:ci"]],
    parse() {
      return { metricName: "n/a (full suite)" };
    },
  },
  broadphase: {
    cmd: ["pnpm", ["exec", "jest", "--config", "packages/core/jest.config.cjs", "--runInBand", "packages/core/tests/BroadphaseScaleBenchmark.test.ts"]],
    parse(output) {
      const rows = [...output.matchAll(/- (\d+) entities: .*? in ([\d.]+)ms/g)].map((m) => ({
        entities: Number(m[1]),
        durationMs: Number(m[2]),
      }));
      return { metricName: "broadphaseDurationMsByEntities", rows, budget: 200 };
    },
  },
  bolt: {
    cmd: ["pnpm", ["exec", "jest", "--config", "packages/core/jest.config.cjs", "--runInBand", "src/tests/BoltPerformance.test.ts"]],
    parse(output, testDurations) {
      const hit = testDurations.find((t) => t.name.includes("high throughput benchmark"));
      return { metricName: "boltBenchmarkTestMs", boltTestMs: hit?.ms ?? null, budget: 250 };
    },
  },
  corestress: {
    cmd: ["pnpm", ["exec", "jest", "--config", "packages/core/jest.config.cjs", "--runInBand", "packages/core/src/tests/stress.test.ts"]],
    parse(output) {
      const m = output.match(/Median Time per Tick: ([\d.]+)ms/);
      const samples = output.match(/Per-Tick Samples \(ms\): ([\d., ]+)/);
      return m
        ? {
            metricName: "medianMsPerTick",
            medianMsPerTick: Number(m[1]),
            perTickSamples: samples ? samples[1].split(",").map(Number) : [],
            budget: 25,
          }
        : {};
    },
  },
  stomp: {
    cmd: ["pnpm", ["exec", "jest", "--config", "src/games/platformer/jest.config.cjs", "--runInBand", "PlatformerStompSystem"]],
    parse(output, testDurations) {
      const hit = testDurations.find((t) => t.name.includes("0.05 ms/tick"));
      return { metricName: "stompBestAvgMs (test duration only)", stompTestMs: hit?.ms ?? null, budget: 0.05 };
    },
  },
  onboardingperf: {
    cmd: ["pnpm", ["exec", "jest", "--config", "src/games/platformer/jest.config.cjs", "--runInBand", "PlatformerOnboarding"]],
    parse(output, testDurations) {
      return { metricName: "onboardingPerfBudgets (best-of-5, durations only)", testDurations };
    },
  },
  shmupsoak: {
    cmd: ["pnpm", ["exec", "jest", "--config", "src/games/vertical-shmup/jest.config.cjs", "--runInBand", "VerticalShmupPerfSoak"]],
    parse(output) {
      const m = output.match(/p95=([\d.]+)ms firstQ=([\d.]+)ms lastQ=([\d.]+)ms budget=([\d.]+)ms/);
      return m
        ? { metricName: "p95Ms", p95: Number(m[1]), firstQ: Number(m[2]), lastQ: Number(m[3]), budget: Number(m[4]) }
        : {};
    },
  },
};
if (!SUITES[suite]) {
  console.error(`unknown suite ${suite}; known: ${Object.keys(SUITES).join(", ")}`);
  process.exit(2);
}

function parseTestDurations(output) {
  return [...output.matchAll(/([✓✕x])\s+(.+?)\s+\((\d+) ms\)/g)].map((m) => ({
    name: m[2].trim(),
    passed: m[1] === "✓",
    ms: Number(m[3]),
  }));
}

function parseSummary(output) {
  const pick = (re) => {
    const m = output.match(re);
    return m ? Number(m[1]) : null;
  };
  return {
    suitesPassed: pick(/Test Suites:\s+(?:\d+ failed,\s*)?(\d+) passed/),
    suitesFailed: pick(/Test Suites:\s+(\d+) failed/),
    testsPassed: pick(/Tests:\s+(?:\d+ skipped,\s*)?(?:\d+ failed,\s*)?(\d+) passed/),
    testsFailed: pick(/Tests:\s+(\d+) failed/),
    jestTimeSec: pick(/Time:\s+([\d.]+) s/),
  };
}

function startSpinners(count) {
  const procs = [];
  for (let i = 0; i < count; i++) {
    const p = spawn("nice", ["-n", "10", process.execPath, path.join(HERE, "spin.mjs")], {
      detached: true,
      stdio: "ignore",
    });
    procs.push(p);
  }
  return procs;
}
function stopSpinners(procs) {
  for (const p of procs) {
    try {
      process.kill(-p.pid, "SIGKILL");
    } catch {
      try {
        p.kill("SIGKILL");
      } catch {}
    }
  }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function runOnce(cmd, env) {
  return new Promise((resolve) => {
    const started = Date.now();
    const loadSamples = [];
    const timer = setInterval(() => {
      const [l1, l5, l15] = os.loadavg();
      loadSamples.push({ tMs: Date.now() - started, load1: +l1.toFixed(2), load5: +l5.toFixed(2), load15: +l15.toFixed(2) });
    }, 500);
    const [bin, cmdArgs] = cmd;
    const child = spawn(bin, cmdArgs, { cwd: REPO_ROOT, env, detached: false });
    let output = "";
    child.stdout.on("data", (d) => (output += d));
    child.stderr.on("data", (d) => (output += d));
    child.on("error", (err) => {
      clearInterval(timer);
      resolve({ exitCode: -1, error: String(err), wallMs: Date.now() - started, output, loadSamples });
    });
    child.on("close", (code) => {
      clearInterval(timer);
      resolve({ exitCode: code, wallMs: Date.now() - started, output, loadSamples });
    });
  });
}

const gitSha = execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO_ROOT, encoding: "utf8" }).trim();
const envInfo = {
  gitSha,
  node: process.version,
  platform: `${os.platform()} ${os.arch()}`,
  cpuModel: os.cpus()[0]?.model ?? "unknown",
  cores,
  hostname: os.hostname(),
};
const env = { ...process.env, NODE_OPTIONS: "--max-old-space-size=4096" };

console.log(`[harness] suite=${suite} condition=${condition} n=${n} spinners=${spinnerCount} cores=${cores} sha=${gitSha.slice(0, 8)}`);
const spinners = startSpinners(spinnerCount);
try {
  if (spinnerCount > 0) {
    console.log("[harness] spinners up, settling 8s (load1 is a 1-min average and lags) ...");
    await sleep(8000);
  }
  for (let i = 1; i <= n; i++) {
    const [l1pre] = os.loadavg();
    const contaminatedPre = spinnerCount === 0 && l1pre > cores * 1.5;
    // Detect a concurrent external Jest (another agent/user suite) before spawning ours.
    let externalJestPids = [];
    try {
      const out = execFileSync("pgrep", ["-f", "jest.js --runInBand"], { encoding: "utf8" });
      externalJestPids = out.trim().split("\n").filter(Boolean).map(Number);
    } catch {
      externalJestPids = [];
    }
    const [bin, cmdArgs] = SUITES[suite].cmd;
    const res = await runOnce([bin, cmdArgs], env);
    const testDurations = parseTestDurations(res.output);
    const summary = parseSummary(res.output);
    const mean = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);
    const record = {
      id: `${suite}-${condition}-run${String(i).padStart(2, "0")}`,
      suite,
      condition,
      runIndex: i,
      timestampIso: new Date().toISOString(),
      env: envInfo,
      command: `${bin} ${cmdArgs.join(" ")}`,
      nodeOptions: env.NODE_OPTIONS,
      spinners: spinnerCount,
      spinnersPerCore: +(spinnerCount / cores).toFixed(2),
      load1Before: +l1pre.toFixed(2),
      contaminatedPre,
      externalJestPidsAtStart: externalJestPids,
      exitCode: res.exitCode,
      passed: res.exitCode === 0,
      wallMs: res.wallMs,
      loadDuring: {
        meanLoad1: mean(res.loadSamples.map((s) => s.load1)),
        maxLoad1: res.loadSamples.length ? Math.max(...res.loadSamples.map((s) => s.load1)) : null,
        samples: res.loadSamples,
      },
      summary,
      testDurations,
      ...SUITES[suite].parse(res.output, testDurations),
      failureSnippet: res.exitCode !== 0 ? res.output.slice(res.output.indexOf("●"), res.output.indexOf("●") + 1200) : undefined,
    };
    const numeric = record.msPerFrame ?? record.medianMsPerTick ?? record.p95 ?? null;
    console.log(
      `[harness] ${record.id}: ${record.passed ? "PASS" : "FAIL"} wall=${(res.wallMs / 1000).toFixed(1)}s ` +
        `metric=${numeric ?? "n/a"} load1Before=${record.load1Before} meanLoad1=${record.loadDuring.meanLoad1?.toFixed(2)}` +
        `${contaminatedPre ? " CONTAMINATED-PRE" : ""}${externalJestPids.length ? ` EXTERNAL-JEST:${externalJestPids.join(",")}` : ""}`,
    );
    writeFileSync(path.join(RAW, `${record.id}.json`), JSON.stringify(record, null, 2));
    appendFileSync(path.join(RAW, "summary.jsonl"), JSON.stringify({ ...record, loadDuring: { meanLoad1: record.loadDuring.meanLoad1, maxLoad1: record.loadDuring.maxLoad1 } }) + "\n");
    // Full log next to the record, capped: enough to audit parsing.
    writeFileSync(path.join(RAW, `${record.id}.log`), res.output.slice(-20000));
    await sleep(2000);
  }
} finally {
  stopSpinners(spinners);
  console.log(`[harness] done; spinners stopped (${spinnerCount})`);
}
