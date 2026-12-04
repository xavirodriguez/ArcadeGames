import { test } from "node:test";
import assert from "node:assert/strict";
import { createBot } from "../bots";
import { runConfigs } from "../execute";
import { summarizeExecution } from "../metrics";
import type { RunConfig } from "../types";

const FAILING_SEED = 13;

function successfulConfig(seed: number): RunConfig {
  return {
    seed,
    bot: createBot("aim", seed, 0),
    botName: "aim",
    buyPolicy: "none",
    magnetPolicy: "off",
    maxSimSeconds: 1,
    reactionTicks: 0,
  };
}

function failingConfig(seed: number): RunConfig {
  return {
    seed,
    bot: () => {
      throw new Error(`deliberate harness failure for seed ${seed}`);
    },
    botName: "aim",
    buyPolicy: "none",
    magnetPolicy: "off",
    maxSimSeconds: 1,
    reactionTicks: 0,
  };
}

test("failed seeds are isolated from summary groups and n", async () => {
  const execution = await runConfigs(
    [successfulConfig(0), successfulConfig(1), failingConfig(FAILING_SEED)],
    2
  );
  const summary = summarizeExecution(execution);

  assert.strictEqual(execution.runs.length, 2);
  assert.strictEqual(execution.failures.length, 1);
  assert.strictEqual(summary.totals.total, 3);
  assert.strictEqual(summary.totals.succeeded, 2);
  assert.strictEqual(summary.totals.failed, 1);

  // Only the successful runs form a policy group, and n counts them exactly.
  assert.strictEqual(summary.groups.length, 1);
  assert.strictEqual(summary.groups[0].bot, "aim");
  assert.strictEqual(summary.groups[0].n, 2);
  assert.strictEqual(
    summary.groups.reduce((total, group) => total + group.n, 0),
    execution.runs.length
  );

  // The old defect produced phantom "bound" (or "custom") groups with 0-second rows.
  assert.ok(!summary.groups.some(group => group.bot === "bound"));
  assert.ok(!summary.groups.some(group => group.bot === "custom"));

  const failure = summary.failures.find(item => item.seed === FAILING_SEED);
  assert.ok(failure, "failures[] must contain the failing seed");
  assert.strictEqual(failure.bot, "aim");
  assert.strictEqual(failure.buyPolicy, "none");
  assert.strictEqual(failure.magnetPolicy, "off");
  assert.match(failure.error, /deliberate harness failure/);
  assert.ok(failure.stack !== null);
});

test("sequential execution also records failures instead of throwing", async () => {
  const execution = await runConfigs([successfulConfig(2), failingConfig(FAILING_SEED)], 1);
  const summary = summarizeExecution(execution);

  assert.strictEqual(execution.runs.length, 1);
  assert.strictEqual(execution.failures.length, 1);
  assert.strictEqual(summary.totals.succeeded, 1);
  assert.strictEqual(summary.totals.failed, 1);
  assert.strictEqual(summary.groups.length, 1);
  assert.strictEqual(summary.groups[0].n, 1);
  assert.strictEqual(summary.failures[0].seed, FAILING_SEED);
});
