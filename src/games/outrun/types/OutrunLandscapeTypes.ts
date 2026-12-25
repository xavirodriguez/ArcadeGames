import type { OutrunHour } from "./OutrunVisualTypes";

/**
 * Stable visual identity for a region/variant pair.
 *
 * Keep time-of-day, weather, quality and gameplay scenario out of this ID.
 * Adding a variant is an art/content decision; adding a family is an
 * architectural decision that should require a distinct landscape grammar.
 */
export type OutrunLandscapeId =
  | "coast.default"
  | "coast.mediterranean"
  | "coast.tropical"
  | "desert.default"
  | "desert.canyon"
  | "sierra.default"
  | "sierra.alpine"
  | "forest.humid"
  | "forest.autumn"
  | "urban.default";

export type OutrunLandscapeFamily =
  | "coast"
  | "desert"
  | "sierra"
  | "forest"
  | "urban";

export type OutrunLandscapeVariant =
  | "default"
  | "mediterranean"
  | "tropical"
  | "canyon"
  | "alpine"
  | "humid"
  | "autumn";

export type OutrunLandscapeLegacyDecor = "coast" | "desert" | "sierra";

/**
 * Profile references are registry keys, not drawing functions or assets.
 * Their registries are introduced by later implementation increments.
 */
interface OutrunLandscapeIdentityMap {
  "coast.default": { family: "coast"; variant: "default"; legacyDecor: "coast" };
  "coast.mediterranean": { family: "coast"; variant: "mediterranean"; legacyDecor: "coast" };
  "coast.tropical": { family: "coast"; variant: "tropical"; legacyDecor: "coast" };
  "desert.default": { family: "desert"; variant: "default"; legacyDecor: "desert" };
  "desert.canyon": { family: "desert"; variant: "canyon"; legacyDecor: "desert" };
  "sierra.default": { family: "sierra"; variant: "default"; legacyDecor: "sierra" };
  "sierra.alpine": { family: "sierra"; variant: "alpine"; legacyDecor: "sierra" };
  "forest.humid": { family: "forest"; variant: "humid"; legacyDecor: "sierra" };
  "forest.autumn": { family: "forest"; variant: "autumn"; legacyDecor: "sierra" };
  "urban.default": { family: "urban"; variant: "default"; legacyDecor: "coast" };
}

type OutrunLandscapeProfileReferences = {
  /** Profile keys, never drawing functions or graphics resources. */
  readonly paletteProfileId: string;
  readonly horizonProfileId: string;
  readonly roadsideProfileId: string;
  /** Null until the panorama pipeline has a registered profile. */
  readonly panoramaProfileId: string | null;
  /** Null until a regional atmosphere profile is registered. */
  readonly atmosphereProfileId: string | null;
};

/**
 * Descriptor identity is discriminated by ID: impossible family/variant
 * combinations are rejected by TypeScript.
 */
export type OutrunLandscapeDescriptor = {
  [Id in OutrunLandscapeId]: {
    readonly id: Id;
  } & OutrunLandscapeIdentityMap[Id] & OutrunLandscapeProfileReferences;
}[OutrunLandscapeId];

/** One ordered route stage. Hour is intentionally independent of region. */
export interface OutrunLandscapeStage {
  readonly landscapeId: OutrunLandscapeId;
  readonly hour: OutrunHour;
}

/**
 * Declarative regional itinerary for a race.
 * Stage boundaries are evenly distributed, matching the current visual-stage
 * selection model; transitionFraction retains the existing 0..1 semantics.
 */
export interface OutrunLandscapeRoute {
  readonly stages: readonly OutrunLandscapeStage[];
  readonly transitionFraction: number;
}

/** Transition policy is data-only; renderers must not choose regional identity. */
export interface OutrunLandscapeTransitionPolicy {
  readonly palette: "interpolate";
  readonly horizon: "crossfade" | "compatible-morph";
  readonly panorama: "crossfade" | "none";
  readonly roadside: "progressive";
}

/** Immutable presentation snapshot resolved for one frame. */
export interface OutrunLandscapeResource {
  readonly stageIndex: number;
  readonly stageProgress: number;
  readonly transitionBlend: number;
  readonly landscapeId: OutrunLandscapeId;
  readonly nextLandscapeId: OutrunLandscapeId;
  readonly family: OutrunLandscapeFamily;
  readonly variant: OutrunLandscapeVariant;
  readonly nextFamily: OutrunLandscapeFamily;
  readonly nextVariant: OutrunLandscapeVariant;
  readonly hour: OutrunHour;
  readonly nextHour: OutrunHour;
  readonly transition: OutrunLandscapeTransitionPolicy;
}

/**
 * Road segments may carry the resolved identity once route assignment is
 * migrated. Optionality preserves existing serialized/generated road data.
 */
export type OutrunLandscapeSegmentId = OutrunLandscapeId;
