import type {
  OutrunLandscapeDescriptor,
  OutrunLandscapeId,
} from "../types/OutrunLandscapeTypes";
import type { RoadSegment } from "../types/OutrunTypes";
import type { OutrunDecor } from "../types/OutrunVisualTypes";

export type OutrunHorizonTopologyGroup =
  | "coastal-low"
  | "rolling-hills"
  | "arid-dunes"
  | "canyon-mesas"
  | "ridge-peaks"
  | "alpine-crags"
  | "forest-canopy"
  | "urban-skyline";

/**
 * Immutable catalog of the 10 canonical regional landscape descriptors.
 * Profile IDs are opaque registry keys; no drawing functions or backend resources live here.
 */
export const OUTRUN_LANDSCAPE_DESCRIPTORS: Readonly<
  Record<OutrunLandscapeId, OutrunLandscapeDescriptor>
> = {
  "coast.default": {
    id: "coast.default",
    family: "coast",
    variant: "default",
    legacyDecor: "coast",
    paletteProfileId: "coast.default",
    horizonProfileId: "coast.islands",
    roadsideProfileId: "coast.palms",
    panoramaProfileId: "coast.bay",
    atmosphereProfileId: "coast.shimmer",
  },
  "coast.mediterranean": {
    id: "coast.mediterranean",
    family: "coast",
    variant: "mediterranean",
    legacyDecor: "coast",
    paletteProfileId: "coast.mediterranean",
    horizonProfileId: "coast.mediterranean",
    roadsideProfileId: "coast.mediterranean",
    panoramaProfileId: "coast.mediterranean",
    atmosphereProfileId: "coast.shimmer",
  },
  "coast.tropical": {
    id: "coast.tropical",
    family: "coast",
    variant: "tropical",
    legacyDecor: "coast",
    paletteProfileId: "coast.tropical",
    horizonProfileId: "coast.tropical",
    roadsideProfileId: "coast.tropical",
    panoramaProfileId: "coast.tropical",
    atmosphereProfileId: "coast.tropical",
  },
  "desert.default": {
    id: "desert.default",
    family: "desert",
    variant: "default",
    legacyDecor: "desert",
    paletteProfileId: "desert.default",
    horizonProfileId: "desert.dunes",
    roadsideProfileId: "desert.scrub",
    panoramaProfileId: "desert.dunes",
    atmosphereProfileId: "desert.haze",
  },
  "desert.canyon": {
    id: "desert.canyon",
    family: "desert",
    variant: "canyon",
    legacyDecor: "desert",
    paletteProfileId: "desert.canyon",
    horizonProfileId: "desert.canyon",
    roadsideProfileId: "desert.canyon",
    panoramaProfileId: "desert.canyon",
    atmosphereProfileId: "desert.haze",
  },
  "sierra.default": {
    id: "sierra.default",
    family: "sierra",
    variant: "default",
    legacyDecor: "sierra",
    paletteProfileId: "sierra.default",
    horizonProfileId: "sierra.peaks",
    roadsideProfileId: "sierra.pines",
    panoramaProfileId: "sierra.peaks",
    atmosphereProfileId: "sierra.clear",
  },
  "sierra.alpine": {
    id: "sierra.alpine",
    family: "sierra",
    variant: "alpine",
    legacyDecor: "sierra",
    paletteProfileId: "sierra.alpine",
    horizonProfileId: "sierra.alpine",
    roadsideProfileId: "sierra.alpine",
    panoramaProfileId: "sierra.alpine",
    atmosphereProfileId: "sierra.mist",
  },
  "forest.humid": {
    id: "forest.humid",
    family: "forest",
    variant: "humid",
    legacyDecor: "sierra",
    paletteProfileId: "forest.humid",
    horizonProfileId: "forest.canopy",
    roadsideProfileId: "forest.humid",
    panoramaProfileId: "forest.humid",
    atmosphereProfileId: "forest.rain",
  },
  "forest.autumn": {
    id: "forest.autumn",
    family: "forest",
    variant: "autumn",
    legacyDecor: "sierra",
    paletteProfileId: "forest.autumn",
    horizonProfileId: "forest.autumn",
    roadsideProfileId: "forest.autumn",
    panoramaProfileId: "forest.autumn",
    atmosphereProfileId: "forest.mist",
  },
  "urban.default": {
    id: "urban.default",
    family: "urban",
    variant: "default",
    legacyDecor: "coast",
    paletteProfileId: "urban.default",
    horizonProfileId: "urban.skyline",
    roadsideProfileId: "urban.avenue",
    panoramaProfileId: "urban.skyline",
    atmosphereProfileId: "urban.motes",
  },
};

export const OUTRUN_LANDSCAPE_IDS: readonly OutrunLandscapeId[] = Object.keys(
  OUTRUN_LANDSCAPE_DESCRIPTORS
) as OutrunLandscapeId[];

const HORIZON_TOPOLOGY_BY_PROFILE: Readonly<Record<string, OutrunHorizonTopologyGroup>> = {
  "coast.islands": "coastal-low",
  "coast.tropical": "coastal-low",
  "coast.mediterranean": "rolling-hills",
  "forest.autumn": "rolling-hills",
  "desert.dunes": "arid-dunes",
  "desert.canyon": "canyon-mesas",
  "sierra.peaks": "ridge-peaks",
  "sierra.alpine": "alpine-crags",
  "forest.canopy": "forest-canopy",
  "urban.skyline": "urban-skyline",
};

/** Returns the immutable descriptor for a known landscape ID, falling back to `coast.default`. */
export function getLandscapeDescriptor(id: OutrunLandscapeId): OutrunLandscapeDescriptor {
  return OUTRUN_LANDSCAPE_DESCRIPTORS[id] ?? OUTRUN_LANDSCAPE_DESCRIPTORS["coast.default"];
}

/**
 * Returns the explicit topology group for a horizon profile ID.
 * Only profiles sharing the same topology group may use `compatible-morph`.
 */
export function getHorizonTopologyGroup(horizonProfileId: string): OutrunHorizonTopologyGroup {
  return HORIZON_TOPOLOGY_BY_PROFILE[horizonProfileId] ?? "ridge-peaks";
}

/** Exhaustive adapter from legacy `OutrunDecor` to canonical `OutrunLandscapeId`. */
export function resolveLegacyDecorLandscapeId(decor: OutrunDecor): OutrunLandscapeId {
  switch (decor) {
    case "coast":
      return "coast.default";
    case "desert":
      return "desert.default";
    case "sierra":
      return "sierra.default";
  }
}

/** Exhaustive adapter from legacy `RoadSegment.scenarioId` to canonical `OutrunLandscapeId`. */
export function resolveLegacyScenarioLandscapeId(
  scenarioId?: RoadSegment["scenarioId"]
): OutrunLandscapeId {
  switch (scenarioId) {
    case "coast":
    case "classic_coast":
      return "coast.default";
    case "desert":
    case "classic_desert":
      return "desert.default";
    case "mountain":
    case "classic_mountain":
      return "sierra.default";
    default:
      return "coast.default";
  }
}

/** Resolves a road segment's canonical regional ID, preferring `landscapeId` over legacy `scenarioId`. */
export function resolveSegmentLandscapeId(
  segment?: Pick<RoadSegment, "landscapeId" | "scenarioId">
): OutrunLandscapeId {
  if (segment?.landscapeId && segment.landscapeId in OUTRUN_LANDSCAPE_DESCRIPTORS) {
    return segment.landscapeId;
  }
  return resolveLegacyScenarioLandscapeId(segment?.scenarioId);
}
