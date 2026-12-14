#!/usr/bin/env node
/**
 * ST-014 analyzer: reads ../raw/*.json run records (produced by
 * run-measurements.mjs and soak-estimator-probe.ts) and prints baseline
 * tables + hypothesis statistics. Also writes ../raw/stats.json.
 *
 * Usage: node analyze.mjs
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RAW = path.join(HERE, "..", "raw");

const files = readdirSync(RAW).filter((f) => f.endsWith(".json") && f !== "stats.json");
const runs = [];
const probes = [];
for (const f of files) {
  const data = JSON.parse(readFileSync(path.join(RAW, f), "utf8"));
  if (data.probe === "soak-estimator-null") probes.push(data);
  else if (data.suite) runs.push(data);
}

const sortNum = (a) => a.slice().sort((x, y) => x - y);
const median = (a) => {
  const s = sortNum(a);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const percentile = (a, p) => {
  const s = sortNum(a);
  const idx = Math.min(s.length - 1, Math.max(0, Math.ceil((p / 100) * s.length) - 1));
  return s[idx];
};
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const sd = (a) => {
  const m = mean(a);
  return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / Math.max(1, a.length - 1));
};
const quantile = (a, q) => {
  const s = sortNum(a);
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return lo === hi ? s[lo] : s[lo] + (s[hi] - s[lo]) * (pos - lo);
};
function stats(a) {
  if (!a.length) return null;
  const m = mean(a);
  const s = sd(a);
  return {
    n: a.length,
    min: Math.min(...a),
    p25: +quantile(a, 0.25).toFixed(4),
    median: +median(a).toFixed(4),
    p95: +percentile(a, 95).toFixed(4),
    max: Math.max(...a),
    mean: +m.toFixed(4),
    sd: +s.toFixed(4),
    iqr: +(quantile(a, 0.75) - quantile(a, 0.25)).toFixed(4),
    cv: m === 0 ? null : +(s / Math.abs(m)).toFixed(4),
  };
}
function ranks(a) {
  const indexed = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]);
  const r = new Array(a.length);
  let i = 0;
  while (i < indexed.length) {
    let j = i;
    while (j + 1 < indexed.length && indexed[j + 1][0] === indexed[i][0]) j++;
    const avgRank = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) r[indexed[k][1]] = avgRank;
    i = j + 1;
  }
  return r;
}
function spearman(x, y) {
  if (x.length < 3) return null;
  const rx = ranks(x);
  const ry = ranks(y);
  const mx = mean(rx);
  const my = mean(ry);
  const num = rx.reduce((acc, v, i) => acc + (v - mx) * (ry[i] - my), 0);
  const den = Math.sqrt(rx.reduce((a, v) => a + (v - mx) ** 2, 0) * ry.reduce((a, v) => a + (v - my) ** 2, 0));
  return den === 0 ? null : +(num / den).toFixed(3);
}
function mannWhitney(a, b) {
  // Normal approximation; returns U for group a and two-sided p.
  const combined = [...a.map((v) => [v, 0]), ...b.map((v) => [v, 1])].sort((x, y) => x[0] - y[0]);
  const r = ranks(combined.map((c) => c[0]));
  let rankSumA = 0;
  combined.forEach((c, i) => {
    if (c[1] === 0) rankSumA += r[i];
  });
  const U = rankSumA - (a.length * (a.length + 1)) / 2;
  const mu = (a.length * b.length) / 2;
  const sigma = Math.sqrt((a.length * b.length * (a.length + b.length + 1)) / 12);
  const z = (U - mu) / sigma;
  const p = 2 * (1 - normalCdf(Math.abs(z)));
  return { U: +U.toFixed(1), z: +z.toFixed(2), p: +p.toExponential(2) };
}
function normalCdf(x) {
  // Abramowitz-Stegun 26.2.17 via erf approximation.
  const t = 1 / (1 + 0.2316419 * x);
  const d = 0.3989422804014327 * Math.exp(-x * x / 2);
  const p = d * t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return 1 - p;
}

const metricOf = (r) => r.msPerFrame ?? r.medianMsPerTick ?? r.p95 ?? null;

const groups = {};
for (const r of runs) {
  const key = `${r.suite}/${r.condition}`;
  (groups[key] ??= []).push(r);
}

const out = { generatedAt: new Date().toISOString(), groups: {}, comparisons: [], probes: [] };
console.log("# ST-014 baseline tables\n");
console.log("| suite/condition | n | pass | failRate | metric median | metric p95 | metric IQR | metric CV | wall median s | meanLoad1 median |");
console.log("|---|---|---|---|---|---|---|---|---|---|");
for (const key of Object.keys(groups).sort()) {
  const rs = groups[key];
  const metrics = rs.map(metricOf).filter((v) => v !== null);
  const walls = rs.map((r) => r.wallMs / 1000);
  const loads = rs.map((r) => r.loadDuring.meanLoad1).filter((v) => v !== null);
  const ms = stats(metrics);
  const ws = stats(walls);
  const ls = stats(loads);
  const fails = rs.filter((r) => !r.passed).length;
  out.groups[key] = { n: rs.length, fails, failRate: +(fails / rs.length).toFixed(2), metric: ms, wallSec: ws, meanLoad1: ls };
  console.log(
    `| ${key} | ${rs.length} | ${rs.length - fails} | ${(fails / rs.length).toFixed(2)} | ${ms?.median ?? "n/a"} | ${ms?.p95 ?? "n/a"} | ${ms?.iqr ?? "n/a"} | ${ms?.cv ?? "n/a"} | ${ws.median} | ${ls?.median ?? "n/a"} |`,
  );
}

console.log("\n## Comparisons (idle vs loaded, Mann-Whitney on the budget metric)\n");
for (const suiteName of [...new Set(runs.map((r) => r.suite))]) {
  const metricValues = (cond) =>
    (groups[`${suiteName}/${cond}`] ?? []).map(metricOf).filter((v) => v !== null);
  const idle = metricValues("idle");
  for (const cond of Object.keys(groups).map((k) => k.split("/")[1]).filter((c) => c !== "idle")) {
    const loaded = metricValues(cond);
    if (!idle.length || !loaded.length) continue;
    const mw = mannWhitney(idle, loaded);
    const ratio = +(median(loaded) / median(idle)).toFixed(2);
    const entry = { suite: suiteName, idleMedian: median(idle), loadedCondition: cond, loadedMedian: median(loaded), medianRatio: ratio, mannWhitney: mw };
    out.comparisons.push(entry);
    console.log(
      `- ${suiteName}: idle median=${entry.idleMedian} vs ${cond} median=${entry.loadedMedian} (ratio ${ratio}x), MWU p=${mw.p}`,
    );
  }
}

console.log("\n## Correlation: budget metric vs mean load1 sampled during the run (Spearman)\n");
for (const key of Object.keys(groups).sort()) {
  const pairs = groups[key]
    .map((r) => [metricOf(r), r.loadDuring.meanLoad1])
    .filter(([m, l]) => m !== null && l !== null && l !== undefined);
  if (pairs.length < 3) continue;
  const rho = spearman(pairs.map((p) => p[0]), pairs.map((p) => p[1]));
  const rhoIdx = spearman(pairs.map((p) => p[0]), pairs.map((_, i) => i));
  out.groups[key].spearmanMetricVsLoad = rho;
  out.groups[key].spearmanMetricVsRunIndex = rhoIdx;
  console.log(`- ${key}: rho(metric, load1)=${rho} rho(metric, runIndex)=${rhoIdx} (n=${pairs.length})`);
}

console.log("\n## Soak estimator probe (back-to-back null pairs; wouldFail = estimator false-failure)\n");
for (const p of probes) {
  const ratioHint = p.records.map((r) => r.ratioHint);
  const ratioSeg = p.records.map((r) => r.ratioSeg);
  const entry = {
    label: p.label,
    pairs: p.pairs,
    spinners: p.spinners,
    loadBefore: p.loadBefore,
    loadAfter: p.loadAfter,
    wouldFailSeg: p.wouldFailSegCount,
    wouldFailHint: p.wouldFailHintCount,
    wouldFailSegRate: +(p.wouldFailSegCount / p.pairs).toFixed(4),
    wouldFailHintRate: +(p.wouldFailHintCount / p.pairs).toFixed(4),
    ratioSeg: stats(ratioSeg),
    ratioHint: stats(ratioHint),
    baselineHintMs: stats(p.records.map((r) => r.baselineHint)),
    postHintMs: stats(p.records.map((r) => r.postHint)),
  };
  out.probes.push(entry);
  console.log(
    `- ${p.label} (spinners=${p.spinners}): pairs=${p.pairs} falseFailSeg=${entry.wouldFailSegRate} falseFailHint=${entry.wouldFailHintRate} ` +
      `ratioHint median=${entry.ratioHint.median} p95=${entry.ratioHint.p95} max=${entry.ratioHint.max}; baselineHint median=${entry.baselineHintMs.median}ms`,
  );
}

writeFileSync(path.join(RAW, "stats.json"), JSON.stringify(out, null, 2));
console.log(`\nWrote ${path.join(RAW, "stats.json")}`);
