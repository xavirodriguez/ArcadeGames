import {
  OUTRUN_LANDSCAPE_DESCRIPTORS,
  OUTRUN_LANDSCAPE_IDS,
  getHorizonTopologyGroup,
  getLandscapeDescriptor,
  resolveLegacyDecorLandscapeId,
  resolveLegacyScenarioLandscapeId,
  resolveSegmentLandscapeId,
} from "../landscape/OutrunLandscapeRegistry";

describe("OutRun landscape registry (LANDSCAPE-02)", () => {
  it("registers all 10 canonical landscape IDs with consistent family/variant metadata", () => {
    expect(OUTRUN_LANDSCAPE_IDS).toHaveLength(10);
    for (const id of OUTRUN_LANDSCAPE_IDS) {
      const desc = getLandscapeDescriptor(id);
      expect(desc.id).toBe(id);
      expect(id.startsWith(`${desc.family}.`)).toBe(true);
      expect(desc.paletteProfileId.length).toBeGreaterThan(0);
      expect(desc.horizonProfileId.length).toBeGreaterThan(0);
      expect(desc.roadsideProfileId.length).toBeGreaterThan(0);
      expect(getHorizonTopologyGroup(desc.horizonProfileId)).toBeDefined();
    }
  });

  it("maps legacy decor and scenarioId exhaustively without inventing new regions", () => {
    expect(resolveLegacyDecorLandscapeId("coast")).toBe("coast.default");
    expect(resolveLegacyDecorLandscapeId("desert")).toBe("desert.default");
    expect(resolveLegacyDecorLandscapeId("sierra")).toBe("sierra.default");

    expect(resolveLegacyScenarioLandscapeId("coast")).toBe("coast.default");
    expect(resolveLegacyScenarioLandscapeId("classic_coast")).toBe("coast.default");
    expect(resolveLegacyScenarioLandscapeId("desert")).toBe("desert.default");
    expect(resolveLegacyScenarioLandscapeId("classic_desert")).toBe("desert.default");
    expect(resolveLegacyScenarioLandscapeId("mountain")).toBe("sierra.default");
    expect(resolveLegacyScenarioLandscapeId("classic_mountain")).toBe("sierra.default");
    expect(resolveLegacyScenarioLandscapeId(undefined)).toBe("coast.default");
  });

  it("prefers explicit RoadSegment.landscapeId over legacy scenarioId", () => {
    expect(
      resolveSegmentLandscapeId({ landscapeId: "forest.humid", scenarioId: "classic_coast" })
    ).toBe("forest.humid");
    expect(resolveSegmentLandscapeId({ scenarioId: "desert" })).toBe("desert.default");
    expect(Object.keys(OUTRUN_LANDSCAPE_DESCRIPTORS)).toHaveLength(10);
  });
});
