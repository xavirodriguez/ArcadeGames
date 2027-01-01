import {
  DEFAULT_SCENARIOS,
  formatMarkdownReport,
  runRenderPlanBenchmark,
} from "../src/__benchmarks__/renderPlanBenchmark";

describe("RenderPlanBenchmark smoke check", () => {
  it("runs deterministic scenarios, preserves ordering parity, and produces valid percentile stats", async () => {
    const subset = DEFAULT_SCENARIOS.filter((s) =>
      [
        "small-steady-reused",
        "medium-cull-50-reused",
        "large-churn-reused",
        "large-structural-churn-reused",
        "small-steady-fresh",
      ].includes(s.id)
    );

    const report = await runRenderPlanBenchmark({
      warmupIterations: 5,
      sampleCount: 15,
      allocationBatchFrames: 10,
      scenarios: subset,
    });

    expect(report.scenarios).toHaveLength(subset.length);
    expect(typeof report.environment.nodeEnv).toBe("string");
    expect(typeof report.environment.isDev).toBe("boolean");

    for (const s of report.scenarios) {
      expect(s.parityVerified).toBe(true);
      expect(s.endToEnd.minMs).toBeLessThanOrEqual(s.endToEnd.p50Ms);
      expect(s.endToEnd.p50Ms).toBeLessThanOrEqual(s.endToEnd.p95Ms);
      expect(s.endToEnd.p95Ms).toBeLessThanOrEqual(s.endToEnd.p99Ms);
      expect(s.endToEnd.p99Ms).toBeLessThanOrEqual(s.endToEnd.maxMs);
      expect(s.stages.queryAndContext.p50Ms).toBeGreaterThanOrEqual(0);
      expect(s.stages.componentReadsAndFilter.p50Ms).toBeGreaterThanOrEqual(0);
      expect(s.stages.sortOnly.p50Ms).toBeGreaterThanOrEqual(0);
      if (s.config.bufferMode === "reused-buffer") {
        expect(s.allocations.bufferAliasRate).toBe(1);
      } else {
        expect(s.allocations.bufferAliasRate).toBeNull();
      }
    }

    const md = formatMarkdownReport(report);
    expect(md).toContain("buildRenderPlan Performance Baseline");
    expect(md).toContain("small-steady-reused");
  });
});
