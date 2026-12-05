import type { HarnessExecution, HarnessSummary, RunFailure, RunMetrics, SummaryMetrics } from "./types";

/** Computes quantile (p10, p50, p90) from sorted array. */
function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil(q * sorted.length) - 1);
  return sorted[Math.max(0, idx)];
}

/** Median (p50). */
function median(sorted: number[]): number {
  return quantile(sorted, 0.5);
}

/** Summarizes runs grouped by (bot, buyPolicy, magnetPolicy). */
export function summarizeRuns(runs: RunMetrics[]): SummaryMetrics[] {
  // Group by key
  const groups = new Map<string, RunMetrics[]>();
  for (const run of runs) {
    const key = `${run.bot}|${run.buyPolicy}|${run.magnetPolicy}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(run);
  }

  const summaries: SummaryMetrics[] = [];
  for (const [key, group] of groups) {
    const [bot, buyPolicy, magnetPolicy] = key.split("|");
    const n = group.length;

    // Duration and wave quantiles
    const durations = group.map(r => r.durationSec).sort((a, b) => a - b);
    const waves = group.map(r => r.waveReached).sort((a, b) => a - b);

    // Purchase rate
    const purchasers = group.filter(r => r.upgradesBought.length > 0);
    const purchaseRate = purchasers.length / n;

    // First purchase fraction among purchasers
    const firstPurchaseFracs = purchasers
      .map(r => r.firstPurchaseFrac)
      .filter((f): f is number => f !== null)
      .sort((a, b) => a - b);

    // Component distribution
    const componentDist: Record<string, number> = {};
    for (const run of group) {
      for (const upg of run.upgradesBought) {
        componentDist[upg.id] = (componentDist[upg.id] ?? 0) + 1;
      }
    }

    // Per-mission completion rate
    const missionCompletionRate: Record<string, number> = {};
    const allMissionIds = new Set<string>();
    for (const run of group) {
      for (const m of run.missionsCompleted) {
        allMissionIds.add(m.id);
      }
    }
    for (const id of allMissionIds) {
      const completed = group.filter(r => r.missionsCompleted.some(m => m.id === id)).length;
      missionCompletionRate[id] = completed / n;
    }

    // Timed out rate
    const timedOutCount = group.filter(r => r.timedOut).length;
    const timedOutRate = timedOutCount / n;

    // Decision-quality distributions
    const maxComboMultipliers = group.map(r => r.maxComboMultiplier).sort((a, b) => a - b);
    const waveDeltas = group.flatMap(r => r.timeBetweenWavesSec).sort((a, b) => a - b);
    const survivalAfterPurchase = group
      .map(r => r.survivalAfterFirstPurchaseSec)
      .filter((value): value is number => value !== null)
      .sort((a, b) => a - b);

    const deathCauseCounts: Record<string, number> = {};
    for (const run of group) {
      const cause = run.deathCause ?? "survived";
      deathCauseCounts[cause] = (deathCauseCounts[cause] ?? 0) + 1;
    }

    const shotsFiredVals = group.map(r => r.shotsFired).sort((a, b) => a - b);
    const shotsHitVals = group.map(r => r.shotsHit).sort((a, b) => a - b);
    const hitRates = group.map(r => r.shotsFired > 0 ? r.shotsHit / r.shotsFired : 0).sort((a, b) => a - b);
    const killsBySize = group.reduce(
      (acc, r) => ({ large: acc.large + r.killsBySize.large, medium: acc.medium + r.killsBySize.medium, small: acc.small + r.killsBySize.small }),
      { large: 0, medium: 0, small: 0 }
    );
    const shipDistVals = group.map(r => r.shipDistanceTraveled).sort((a, b) => a - b);

    summaries.push({
      bot,
      buyPolicy: buyPolicy as "none" | "cheapest-affordable",
      magnetPolicy: magnetPolicy as "off" | "always-active" | "bot-decides",
      n,
      durationSec: {
        p10: quantile(durations, 0.1),
        p50: median(durations),
        p90: quantile(durations, 0.9),
      },
      waveReached: {
        p10: quantile(waves, 0.1),
        p50: median(waves),
        p90: quantile(waves, 0.9),
      },
      purchaseRate,
      firstPurchaseFrac: { p50: firstPurchaseFracs.length > 0 ? median(firstPurchaseFracs) : 0 },
      componentDistribution: componentDist,
      missionCompletionRate,
      timedOutRate,
      deathCauseCounts,
      maxComboMultiplier: {
        p10: quantile(maxComboMultipliers, 0.1),
        p50: median(maxComboMultipliers),
        p90: quantile(maxComboMultipliers, 0.9),
      },
      timeBetweenWavesSec: {
        count: waveDeltas.length,
        p10: quantile(waveDeltas, 0.1),
        p50: median(waveDeltas),
        p90: quantile(waveDeltas, 0.9),
      },
      survivalAfterFirstPurchaseSec: {
        count: survivalAfterPurchase.length,
        p10: quantile(survivalAfterPurchase, 0.1),
        p50: median(survivalAfterPurchase),
        p90: quantile(survivalAfterPurchase, 0.9),
      },
      shotsFired: {
        p10: quantile(shotsFiredVals, 0.1),
        p50: median(shotsFiredVals),
        p90: quantile(shotsFiredVals, 0.9),
      },
      shotsHit: {
        p10: quantile(shotsHitVals, 0.1),
        p50: median(shotsHitVals),
        p90: quantile(shotsHitVals, 0.9),
      },
      hitRate: {
        p10: quantile(hitRates, 0.1),
        p50: median(hitRates),
        p90: quantile(hitRates, 0.9),
      },
      killsBySize,
      shipDistanceTraveled: {
        p10: quantile(shipDistVals, 0.1),
        p50: median(shipDistVals),
        p90: quantile(shipDistVals, 0.9),
      },
    });
  }

  return summaries;
}

/** Builds the complete summary payload, keeping failures outside every aggregate. */
export function summarizeExecution(execution: HarnessExecution): HarnessSummary {
  return {
    totals: {
      total: execution.runs.length + execution.failures.length,
      succeeded: execution.runs.length,
      failed: execution.failures.length,
    },
    groups: summarizeRuns(execution.runs),
    failures: execution.failures,
  };
}

function formatFailure(failure: RunFailure): string[] {
  const lines: string[] = [];
  lines.push(`### seed=${failure.seed} | bot=${failure.bot} | buy=${failure.buyPolicy} | magnet=${failure.magnetPolicy}`);
  lines.push("");
  lines.push(`Error: ${failure.error}`);
  if (failure.stack !== null) {
    lines.push("");
    lines.push("```");
    lines.push(failure.stack);
    lines.push("```");
  }
  lines.push("");
  return lines;
}

/** Formats summary as human-readable text. */
export function formatSummary(summary: HarnessSummary): string {
  const lines: string[] = [];
  lines.push("# Asteroids Harness Summary");
  lines.push("");
  lines.push(
    `Totals: ${summary.totals.total} runs — ${summary.totals.succeeded} succeeded, ${summary.totals.failed} failed`
  );
  lines.push("");

  for (const s of summary.groups) {
    lines.push(`## ${s.bot} | buy=${s.buyPolicy} | magnet=${s.magnetPolicy} (n=${s.n})`);
    lines.push("");
    lines.push(`| Metric | p10 | p50 | p90 |`);
    lines.push(`|--------|-----|-----|-----|`);
    lines.push(`| durationSec | ${s.durationSec.p10.toFixed(2)} | ${s.durationSec.p50.toFixed(2)} | ${s.durationSec.p90.toFixed(2)} |`);
    lines.push(`| waveReached | ${s.waveReached.p10.toFixed(1)} | ${s.waveReached.p50.toFixed(1)} | ${s.waveReached.p90.toFixed(1)} |`);
    lines.push(`| maxComboMultiplier | ${s.maxComboMultiplier.p10.toFixed(2)} | ${s.maxComboMultiplier.p50.toFixed(2)} | ${s.maxComboMultiplier.p90.toFixed(2)} |`);
    lines.push(`| shotsFired | ${s.shotsFired.p10.toFixed(0)} | ${s.shotsFired.p50.toFixed(0)} | ${s.shotsFired.p90.toFixed(0)} |`);
    lines.push(`| shotsHit | ${s.shotsHit.p10.toFixed(0)} | ${s.shotsHit.p50.toFixed(0)} | ${s.shotsHit.p90.toFixed(0)} |`);
    lines.push(`| hitRate | ${s.hitRate.p10.toFixed(3)} | ${s.hitRate.p50.toFixed(3)} | ${s.hitRate.p90.toFixed(3)} |`);
    lines.push(`| shipDistanceTraveled | ${s.shipDistanceTraveled.p10.toFixed(0)} | ${s.shipDistanceTraveled.p50.toFixed(0)} | ${s.shipDistanceTraveled.p90.toFixed(0)} |`);
    lines.push("");
    lines.push(`- Purchase rate: ${(s.purchaseRate * 100).toFixed(1)}%`);
    lines.push(`- Median firstPurchaseFrac (purchasers): ${(s.firstPurchaseFrac.p50 * 100).toFixed(1)}%`);
    lines.push(`- Timed out rate: ${(s.timedOutRate * 100).toFixed(1)}%`);
    lines.push(`- Death causes: ${JSON.stringify(s.deathCauseCounts)}`);
    lines.push(`- Kills by size (totals): ${JSON.stringify(s.killsBySize)}`);
    lines.push(`- Wave transition deltas (count=${s.timeBetweenWavesSec.count}): p10=${s.timeBetweenWavesSec.p10.toFixed(2)}s p50=${s.timeBetweenWavesSec.p50.toFixed(2)}s p90=${s.timeBetweenWavesSec.p90.toFixed(2)}s`);
    lines.push(`- Survival after first purchase (count=${s.survivalAfterFirstPurchaseSec.count}): p10=${s.survivalAfterFirstPurchaseSec.p10.toFixed(2)}s p50=${s.survivalAfterFirstPurchaseSec.p50.toFixed(2)}s p90=${s.survivalAfterFirstPurchaseSec.p90.toFixed(2)}s`);
    lines.push(`- Component distribution: ${JSON.stringify(s.componentDistribution)}`);
    lines.push(`- Mission completion: ${JSON.stringify(s.missionCompletionRate)}`);
    lines.push("");
  }

  lines.push(`## Failures (${summary.failures.length})`);
  lines.push("");
  if (summary.failures.length === 0) {
    lines.push("None.");
    lines.push("");
  } else {
    for (const failure of summary.failures) {
      lines.push(...formatFailure(failure));
    }
  }

  return lines.join("\n");
}

/** Writes JSONL lines for runs. */
export function writeJsonl(runs: RunMetrics[]): string {
  return runs.map(r => JSON.stringify(r)).join("\n");
}