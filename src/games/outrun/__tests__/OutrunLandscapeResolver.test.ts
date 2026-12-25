import { DEFAULT_OUTRUN_CONFIG } from "../types/OutrunConfigSchema";
import type { OutrunLandscapeRoute } from "../types/OutrunLandscapeTypes";
import type { RoadData } from "../types/OutrunTypes";
import {
  createOutrunLandscapeResource,
  landscapeStageAtProgress,
  resolveOutrunLandscapeRoute,
  resolveSegmentLandscapeAtRatio,
  resolveTransitionPolicy,
  resolveVisibleRoadSegment,
} from "../landscape/OutrunLandscapeResolver";

const sampleRoad: RoadData = {
  trackLength: 1000,
  segments: [
    { index: 0, length: 250, curve: 0, hill: 0, scenarioId: "classic_coast", landscapeId: "coast.default" },
    { index: 1, length: 250, curve: 0, hill: 0, scenarioId: "coast", landscapeId: "coast.mediterranean" },
    { index: 2, length: 250, curve: 0, hill: 0, scenarioId: "desert", landscapeId: "desert.canyon" },
    { index: 3, length: 250, curve: 0, hill: 0, scenarioId: "mountain", landscapeId: "sierra.alpine" },
  ],
};

describe("OutRun landscape resolver (LANDSCAPE-02)", () => {
  it("adapts legacy visual.stages when landscapeRoute is absent", () => {
    const route = resolveOutrunLandscapeRoute(DEFAULT_OUTRUN_CONFIG);
    expect(route.stages).toHaveLength(DEFAULT_OUTRUN_CONFIG.visual.stages.length);
    expect(route.stages[0]).toEqual({ landscapeId: "sierra.default", hour: "dawn" });
    expect(route.transitionFraction).toBe(DEFAULT_OUTRUN_CONFIG.visual.transitionFraction);
  });

  it("prefers configured landscapeRoute and preserves determinism", () => {
    const customRoute: OutrunLandscapeRoute = {
      stages: [
        { landscapeId: "coast.mediterranean", hour: "noon" },
        { landscapeId: "forest.humid", hour: "twilight" },
      ],
      transitionFraction: 0.25,
    };
    const config = {
      visual: {
        ...DEFAULT_OUTRUN_CONFIG.visual,
        landscapeRoute: customRoute,
      },
    };
    const resA = createOutrunLandscapeResource({ playerZ: 450 }, sampleRoad, config);
    const resB = createOutrunLandscapeResource({ playerZ: 450 }, sampleRoad, config);
    expect(resA).toEqual(resB);
    expect(resA.landscapeId).toBe("coast.mediterranean");
    expect(resA.nextLandscapeId).toBe("forest.humid");
    expect(resA.transitionBlend).toBeGreaterThan(0);
    expect(resA.transitionBlend).toBeLessThanOrEqual(1);
    expect(resA.transition.horizon).toBe("crossfade");
  });

  it("uses compatible-morph only for matching horizon topology groups", () => {
    expect(resolveTransitionPolicy("coast.default", "coast.tropical").horizon).toBe("compatible-morph");
    expect(resolveTransitionPolicy("coast.mediterranean", "forest.autumn").horizon).toBe("compatible-morph");
    expect(resolveTransitionPolicy("coast.default", "desert.canyon").horizon).toBe("crossfade");
    expect(resolveTransitionPolicy("sierra.default", "urban.default").horizon).toBe("crossfade");
  });

  it("handles 1-stage routes and boundary ratios cleanly", () => {
    const singleRoute: OutrunLandscapeRoute = {
      stages: [{ landscapeId: "urban.default", hour: "night" }],
      transitionFraction: 0.2,
    };
    expect(landscapeStageAtProgress(singleRoute, 0).current.landscapeId).toBe("urban.default");
    expect(landscapeStageAtProgress(singleRoute, 0.999).current.landscapeId).toBe("urban.default");
    expect(resolveSegmentLandscapeAtRatio(singleRoute, 0.5)).toBe("urban.default");
  });

  it("resolves the visible road segment at playerZ instead of always segments[0]", () => {
    expect(resolveVisibleRoadSegment(sampleRoad, 0)?.landscapeId).toBe("coast.default");
    expect(resolveVisibleRoadSegment(sampleRoad, 300)?.landscapeId).toBe("coast.mediterranean");
    expect(resolveVisibleRoadSegment(sampleRoad, 600)?.landscapeId).toBe("desert.canyon");
    expect(resolveVisibleRoadSegment(sampleRoad, 1300)?.landscapeId).toBe("coast.mediterranean");
  });
});
