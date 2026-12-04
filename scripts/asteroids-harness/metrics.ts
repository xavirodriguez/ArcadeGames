import type { RunMetrics, SummaryMetrics } from "./types";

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
    });
  }

  return summaries;
}

/** Formats summary as human-readable text. */
export function formatSummary(summaries: SummaryMetrics[]): string {
  const lines: string[] = [];
  lines.push("# Asteroids Harness Summary");
  lines.push("");
  for (const s of summaries) {
    lines.push(`## ${s.bot} | buy=${s.buyPolicy} | magnet=${s.magnetPolicy} (n=${s.n})`);
    lines.push("");
    lines.push(`| Metric | p10 | p50 | p90 |`);
    lines.push(`|--------|-----|-----|-----|`);
    lines.push(`| durationSec | ${s.durationSec.p10.toFixed(2)} | ${s.durationSec.p50.toFixed(2)} | ${s.durationSec.p90.toFixed(2)} |`);
    lines.push(`| waveReached | ${s.waveReached.p10.toFixed(1)} | ${s.waveReached.p50.toFixed(1)} | ${s.waveReached.p90.toFixed(1)} |`);
    lines.push("");
    lines.push(`- Purchase rate: ${(s.purchaseRate * 100).toFixed(1)}%`);
    lines.push(`- Median firstPurchaseFrac (purchasers): ${(s.firstPurchaseFrac.p50 * 100).toFixed(1)}%`);
    lines.push(`- Timed out rate: ${(s.timedOutRate * 100).toFixed(1)}%`);
    lines.push(`- Component distribution: ${JSON.stringify(s.componentDistribution)}`);
    lines.push(`- Mission completion: ${JSON.stringify(s.missionCompletionRate)}`);
    lines.push("");
  }
  return lines.join("\n");
}

/** Writes JSONL lines for runs. */
export function writeJsonl(runs: RunMetrics[]): string {
  return runs.map(r => JSON.stringify(r)).join("\n");
}