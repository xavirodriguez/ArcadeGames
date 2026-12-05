import { runSimulation } from "./runner";
import type { HarnessExecution, RunConfig, RunFailure, RunMetrics } from "./types";

function describeError(error: unknown): { error: string; stack: string | null } {
  if (error instanceof Error) {
    return { error: error.message, stack: error.stack ?? null };
  }
  if (typeof error === "string") {
    return { error, stack: null };
  }
  try {
    return { error: JSON.stringify(error), stack: null };
  } catch {
    return { error: String(error), stack: null };
  }
}

/** Builds a failure record from a run config and the thrown value. */
export function createRunFailure(config: RunConfig, error: unknown): RunFailure {
  const described = describeError(error);
  return {
    seed: config.seed,
    bot: config.botName,
    buyPolicy: config.buyPolicy,
    magnetPolicy: config.magnetPolicy,
    error: described.error,
    stack: described.stack,
  };
}

/**
 * Executes configs with bounded parallelism.
 *
 * A thrown run becomes a `RunFailure`; it never becomes a synthetic metrics row.
 * Results preserve config order so repeated executions are directly comparable.
 */
export async function runConfigs(configs: readonly RunConfig[], jobs: number): Promise<HarnessExecution> {
  const runSlots: Array<RunMetrics | undefined> = new Array(configs.length);
  const failureSlots: Array<RunFailure | undefined> = new Array(configs.length);
  let nextIndex = 0;

  const workerCount = Math.max(1, Math.min(jobs, configs.length));
  const workers = Array.from({ length: workerCount }, async () => {
    while (true) {
      const index = nextIndex++;
      if (index >= configs.length) break;
      const config = configs[index];
      try {
        runSlots[index] = await runSimulation(config);
      } catch (error) {
        const failure = createRunFailure(config, error);
        failureSlots[index] = failure;
        console.error(`[fail] seed=${failure.seed} bot=${failure.bot}: ${failure.error}`);
      }
    }
  });

  await Promise.all(workers);

  const runs = runSlots.filter((run): run is RunMetrics => run !== undefined);
  const failures = failureSlots.filter((failure): failure is RunFailure => failure !== undefined);
  return { runs, failures };
}
