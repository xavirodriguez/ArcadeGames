#!/usr/bin/env node --import tsx
import { parseArgs } from "node:util";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createBot } from "./bots";
import { runSimulation } from "./runner";
import { summarizeRuns, formatSummary, writeJsonl } from "./metrics";
import type { RunConfig, RunMetrics } from "./types";

const __dirname = dirname(fileURLToPath(import.meta.url));

interface CliOptions {
  bot: "random" | "aim" | "dodge";
  seeds: string;
  buyPolicy: "none" | "cheapest-affordable";
  magnetPolicy: "off" | "always-active" | "bot-decides";
  maxSimSeconds: number;
  reactionTicks: number;
  out: string;
  jobs: number;
  jsonl: boolean;
}

function parseSeeds(spec: string): number[] {
  // Supports: "0..999", "0,1,2", "5"
  if (spec.includes("..")) {
    const [start, end] = spec.split("..").map(Number);
    if (Number.isNaN(start) || Number.isNaN(end) || start > end) {
      throw new Error(`Invalid seed range: ${spec}`);
    }
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }
  return spec.split(",").map(s => Number(s.trim())).filter(n => !Number.isNaN(n));
}

async function runSingle(config: RunConfig): Promise<RunMetrics> {
  return runSimulation(config);
}

async function runParallel(configs: RunConfig[], jobs: number): Promise<RunMetrics[]> {
  if (jobs <= 1) {
    const results: RunMetrics[] = [];
    for (const c of configs) {
      results.push(await runSingle(c));
    }
    return results;
  }

  const results: RunMetrics[] = [];
  const queue = [...configs];
  const workers = Array.from({ length: Math.min(jobs, configs.length) }, async () => {
    while (queue.length > 0) {
      const config = queue.shift()!;
      try {
        results.push(await runSingle(config));
      } catch (err) {
        console.error(`Seed ${config.seed} failed:`, err);
        // Push a failed run marker
        results.push({
          seed: config.seed,
          bot: config.bot.name ?? "custom",
          buyPolicy: config.buyPolicy,
          magnetPolicy: config.magnetPolicy,
          durationSec: 0,
          waveReached: 0,
          score: 0,
          timedOut: true,
          mineralsCollectedTotal: 0,
          mineralsSpentTotal: 0,
          mineralsUnspentAtEnd: 0,
          componentsCollectedTotal: 0,
          upgradesBought: [],
          firstPurchaseSec: null,
          firstPurchaseFrac: null,
          allAffordablePurchasesSec: null,
          missionsCompleted: [],
          ufosKilled: 0,
          hyperspaceUses: 0,
          mineralSamples: [],
          structuralZeros: {
            missions: [],
            ufosKilled: false,
            componentsCollectedTotal: false,
          },
          wallClockMs: 0,
        });
      }
    }
  });
  await Promise.all(workers);
  return results;
}

async function main() {
  const { values } = parseArgs({
    args: process.argv.slice(2),
    options: {
      bot: { type: "string", short: "b", default: "aim" },
      seeds: { type: "string", short: "s", default: "0..9" },
      buyPolicy: { type: "string", short: "B", default: "cheapest-affordable" },
      magnetPolicy: { type: "string", short: "M", default: "bot-decides" },
      maxSimSeconds: { type: "string", short: "t", default: "600" },
      reactionTicks: { type: "string", short: "r", default: "0" },
      out: { type: "string", short: "o", default: "production/bench/asteroids" },
      jobs: { type: "string", short: "j", default: "1" },
      jsonl: { type: "boolean", default: false },
      help: { type: "boolean", short: "h" },
    },
    strict: true,
    allowPositionals: true,
  });

  if (values.help) {
    console.log(`
Usage: pnpm exec tsx scripts/asteroids-harness/cli.ts [options]

Options:
  -b, --bot <name>           Bot type: random | aim | dodge (default: aim)
  -s, --seeds <spec>         Seed spec: "0..999" or "0,1,2" (default: 0..9)
  -B, --buyPolicy <name>     Purchase policy: none | cheapest-affordable (default: cheapest-affordable)
  -M, --magnetPolicy <name>  Magnet policy: off | always-active | bot-decides (default: bot-decides)
  -t, --maxSimSeconds <n>    Max simulated seconds per run (default: 600)
  -r, --reactionTicks <n>    Bot reaction delay in ticks (default: 0)
  -o, --out <dir>            Output directory (default: production/bench/asteroids)
  -j, --jobs <n>             Parallel jobs (default: 1)
      --jsonl                Output JSONL to stdout instead of files
  -h, --help                 Show this help
`);
    process.exit(0);
  }

  const opts: CliOptions = {
    bot: values.bot as CliOptions["bot"],
    seeds: values.seeds,
    buyPolicy: values.buyPolicy as CliOptions["buyPolicy"],
    magnetPolicy: values.magnetPolicy as CliOptions["magnetPolicy"],
    maxSimSeconds: Number(values.maxSimSeconds),
    reactionTicks: Number(values.reactionTicks),
    out: values.out,
    jobs: Number(values.jobs),
    jsonl: values.jsonl,
  };

  // Validate
  const validBots = ["random", "aim", "dodge"] as const;
  if (!validBots.includes(opts.bot)) {
    console.error(`Invalid bot: ${opts.bot}. Must be one of: ${validBots.join(", ")}`);
    process.exit(1);
  }
  const validBuy = ["none", "cheapest-affordable"] as const;
  if (!validBuy.includes(opts.buyPolicy)) {
    console.error(`Invalid buyPolicy: ${opts.buyPolicy}`);
    process.exit(1);
  }
  const validMagnet = ["off", "always-active", "bot-decides"] as const;
  if (!validMagnet.includes(opts.magnetPolicy)) {
    console.error(`Invalid magnetPolicy: ${opts.magnetPolicy}`);
    process.exit(1);
  }
  if (opts.maxSimSeconds <= 0 || opts.maxSimSeconds > 3600) {
    console.error("maxSimSeconds must be 1..3600");
    process.exit(1);
  }
  if (opts.reactionTicks < 0 || opts.reactionTicks > 60) {
    console.error("reactionTicks must be 0..60");
    process.exit(1);
  }
  if (opts.jobs < 1 || opts.jobs > 64) {
    console.error("jobs must be 1..64");
    process.exit(1);
  }

  const seeds = parseSeeds(opts.seeds);
  if (seeds.length === 0) {
    console.error("No valid seeds");
    process.exit(1);
  }

  console.log(`[config] bot=${opts.bot} seeds=${seeds.length} buy=${opts.buyPolicy} magnet=${opts.magnetPolicy} maxSec=${opts.maxSimSeconds} reaction=${opts.reactionTicks} jobs=${opts.jobs}`);

  // Create bot factory
  const botFactory = (seed: number) => createBot(opts.bot, seed, opts.reactionTicks);

  // Build run configs
  const configs: RunConfig[] = seeds.map(seed => ({
    seed,
    bot: botFactory(seed),
    botName: opts.bot,
    buyPolicy: opts.buyPolicy,
    magnetPolicy: opts.magnetPolicy,
    maxSimSeconds: opts.maxSimSeconds,
    reactionTicks: opts.reactionTicks,
  }));

  // Run simulations
  const startAll = performance.now();
  const runs = await runParallel(configs, opts.jobs);
  const totalWallMs = Math.round(performance.now() - startAll);

  console.log(`[done] ${runs.length} runs in ${(totalWallMs / 1000).toFixed(1)}s wall time`);

  // Output
  if (opts.jsonl) {
    console.log(writeJsonl(runs));
  } else {
    const outDir = resolve(opts.out);
    mkdirSync(outDir, { recursive: true });

    // JSONL per run
    const jsonlPath = resolve(outDir, `runs_${opts.bot}_${opts.buyPolicy}_${opts.magnetPolicy}.jsonl`);
    writeFileSync(jsonlPath, writeJsonl(runs) + "\n");
    console.log(`[write] ${jsonlPath}`);

    // Summary
    const summaries = summarizeRuns(runs);
    const summaryPath = resolve(outDir, `summary_${opts.bot}_${opts.buyPolicy}_${opts.magnetPolicy}.txt`);
    writeFileSync(summaryPath, formatSummary(summaries));
    console.log(`[write] ${summaryPath}`);

    // Also write summary JSON for programmatic use
    const summaryJsonPath = resolve(outDir, `summary_${opts.bot}_${opts.buyPolicy}_${opts.magnetPolicy}.json`);
    writeFileSync(summaryJsonPath, JSON.stringify(summaries, null, 2));
    console.log(`[write] ${summaryJsonPath}`);

    // Print summary to console
    console.log("\n" + formatSummary(summaries));
  }
}

main().catch(err => {
  console.error("Fatal error:", err);
  process.exit(1);
});