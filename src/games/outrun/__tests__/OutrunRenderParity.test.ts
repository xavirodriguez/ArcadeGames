import { DEFAULT_OUTRUN_CONFIG } from "../types/OutrunConfigSchema";
import { createVisualPaletteResource } from "../utils/palette";
import {
  buildOutrunAtmosphereLayout,
  computeHighSpeedWheelWake,
} from "../rendering/OutrunAtmosphere";
import { resolveOutrunRoadSegmentArtwork } from "../rendering/OutrunRoadArtwork";
import {
  resolveLandscapeRoadsideKind,
  resolveOutrunRoadsideArtworkStyle,
} from "../rendering/OutrunRoadsideArtwork";
import {
  resolveCityLampGeometry,
  resolveCypressGeometry,
  resolveStoneWallGeometry,
} from "../rendering/OutrunVisualHelpers";
import { resolveOutrunPlayerRimLight } from "../rendering/OutrunVehicleArtwork";

import type { RaceStateComponent } from "../types/OutrunTypes";

const sampleRaceState: RaceStateComponent = {
  type: "RaceState",
  playerZ: 0,
  playerX: 0,
  speed: 0,
  lapTime: 0,
  isGameOver: false,
  position: 1,
  currentSegment: 0,
};

const sampleRoad = {
  trackLength: 1000,
  segments: [{ index: 0, length: 1000, curve: 0, hill: 0 }],
};

describe("OutRun Shogun-inspired presentation upgrades (Canvas + Skia shared)", () => {
  it("generates zero-GC regional atmosphere features and respects quality=low", () => {
    const visualHigh = createVisualPaletteResource(
      sampleRaceState,
      sampleRoad,
      DEFAULT_OUTRUN_CONFIG
    );
    const humidAtmo = buildOutrunAtmosphereLayout(
      { lapTime: 3.5, speed: 10000 },
      DEFAULT_OUTRUN_CONFIG,
      visualHigh,
      "forest.humid",
      270,
      40
    );
    expect(humidAtmo.mistWisps).toHaveLength(3);
    expect(humidAtmo.rainStreaks.length).toBeGreaterThan(0);
    expect(humidAtmo.horizonVeil.alpha).toBeGreaterThan(0.2);

    const urbanAtmo = buildOutrunAtmosphereLayout(
      { lapTime: 3.5, speed: 10000 },
      DEFAULT_OUTRUN_CONFIG,
      visualHigh,
      "urban.default",
      270,
      40
    );
    expect(urbanAtmo.horizonMotes.length).toBeGreaterThan(0);
    expect(urbanAtmo.rainStreaks).toHaveLength(0);

    const lowAtmo = buildOutrunAtmosphereLayout(
      { lapTime: 3.5, speed: 10000 },
      DEFAULT_OUTRUN_CONFIG,
      { ...visualHigh, quality: "low" },
      "forest.humid",
      270,
      40
    );
    expect(lowAtmo.mistWisps).toHaveLength(0);
    expect(lowAtmo.rainStreaks).toHaveLength(0);
    expect(lowAtmo.horizonMotes).toHaveLength(0);
  });

  it("emits high-speed wheel wake only on humid/desert surfaces above threshold", () => {
    expect(computeHighSpeedWheelWake(2.0, 0.5, "forest.humid")).toHaveLength(0);
    expect(computeHighSpeedWheelWake(2.0, 0.9, "coast.default")).toHaveLength(0);
    expect(computeHighSpeedWheelWake(2.0, 0.9, "forest.humid")).toHaveLength(4);
    expect(computeHighSpeedWheelWake(2.0, 0.9, "desert.canyon")).toHaveLength(4);
  });

  it("resolves regional road flank highlights, terrace lines, wet shimmer, and night light pools", () => {
    const visual = createVisualPaletteResource(
      sampleRaceState,
      sampleRoad,
      DEFAULT_OUTRUN_CONFIG
    );
    const med = resolveOutrunRoadSegmentArtwork(6, 0.2, visual, "coast.mediterranean");
    expect(med.terraceLineColor).not.toBeNull();

    const urban = resolveOutrunRoadSegmentArtwork(2, 0.2, visual, "urban.default");
    expect(urban.roadLightPoolColor).not.toBeNull();

    const humid = resolveOutrunRoadSegmentArtwork(4, 0.2, visual, "forest.humid");
    expect(humid.wetRoadShimmerColor).not.toBeNull();
  });

  it("resolves regional roadside kinds and shared cypress/stone_wall/city_lamp geometries", () => {
    expect(resolveLandscapeRoadsideKind("coast.mediterranean", 0.7)).toBe("cypress");
    expect(resolveLandscapeRoadsideKind("coast.mediterranean", 0.1)).toBe("stone_wall");
    expect(resolveLandscapeRoadsideKind("urban.default", 0.5)).toBe("city_lamp");

    const visual = createVisualPaletteResource(
      sampleRaceState,
      sampleRoad,
      DEFAULT_OUTRUN_CONFIG
    );
    const style = resolveOutrunRoadsideArtworkStyle(
      { offset: 1.5, side: 1, kind: "cypress" },
      visual,
      0.1,
      80,
      false
    );
    expect(style.kind).toBe("cypress");

    expect(resolveCypressGeometry(100, 300, 60).bodyPolygon).toHaveLength(5);
    expect(resolveStoneWallGeometry(100, 300, 40, 20).capPolygon).toHaveLength(4);
    expect(resolveCityLampGeometry(100, 300, 60).bulbRadius).toBeGreaterThan(0);
  });

  it("computes player car rim light without altering body palette tokens", () => {
    const visual = createVisualPaletteResource(
      sampleRaceState,
      sampleRoad,
      DEFAULT_OUTRUN_CONFIG
    );
    const rim = resolveOutrunPlayerRimLight(DEFAULT_OUTRUN_CONFIG, visual);
    expect(rim).not.toBeNull();
    expect(rim!.points).toHaveLength(4);
    expect(rim!.alpha).toBeGreaterThan(0);
  });
});
