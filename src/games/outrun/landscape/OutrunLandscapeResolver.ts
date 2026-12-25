import type { OutrunConfig } from "../types/OutrunConfigSchema";
import type {
  OutrunLandscapeId,
  OutrunLandscapeResource,
  OutrunLandscapeRoute,
  OutrunLandscapeStage,
  OutrunLandscapeTransitionPolicy,
} from "../types/OutrunLandscapeTypes";
import type { RaceStateComponent, RoadData, RoadSegment } from "../types/OutrunTypes";
import { transitionBlendAtProgress } from "../utils/palette";
import {
  getHorizonTopologyGroup,
  getLandscapeDescriptor,
  resolveLegacyDecorLandscapeId,
} from "./OutrunLandscapeRegistry";

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function normalizeProgress(playerZ: number, trackLength: number): number {
  if (trackLength <= 0 || !Number.isFinite(trackLength)) return 0;
  return (((playerZ % trackLength) + trackLength) % trackLength) / trackLength;
}

/**
 * Resolves the authoritative landscape route from `config.visual`.
 * Uses `landscapeRoute` when configured; otherwise adapts legacy `visual.stages`.
 */
export function resolveOutrunLandscapeRoute(
  config: Pick<OutrunConfig, "visual">
): OutrunLandscapeRoute {
  const configured = config.visual.landscapeRoute;
  if (configured && configured.stages.length > 0) {
    return configured;
  }
  const stages: OutrunLandscapeStage[] = config.visual.stages.map((stage) => ({
    landscapeId: resolveLegacyDecorLandscapeId(stage.decor),
    hour: stage.hour,
  }));
  return {
    stages: stages.length > 0 ? stages : [{ landscapeId: "sierra.default", hour: "afternoon" }],
    transitionFraction: config.visual.transitionFraction,
  };
}

/** Resolves stage index, intra-stage progress, and stage objects for a normalized progress. */
export function landscapeStageAtProgress(
  route: OutrunLandscapeRoute,
  progress: number
): {
  stageIndex: number;
  stageProgress: number;
  current: OutrunLandscapeStage;
  next: OutrunLandscapeStage;
} {
  if (route.stages.length === 0) {
    throw new Error("OutRun landscape route must contain at least one stage.");
  }
  const normalized = ((progress % 1) + 1) % 1;
  const scaled = normalized * route.stages.length;
  const stageIndex = Math.min(route.stages.length - 1, Math.floor(scaled));
  const stageProgress = clamp01(scaled - stageIndex);
  const current = route.stages[stageIndex]!;
  const next = route.stages[(stageIndex + 1) % route.stages.length]!;
  return { stageIndex, stageProgress, current, next };
}

/** Computes the declarative transition policy between two regional descriptors. */
export function resolveTransitionPolicy(
  currentId: OutrunLandscapeId,
  nextId: OutrunLandscapeId
): OutrunLandscapeTransitionPolicy {
  const currentDesc = getLandscapeDescriptor(currentId);
  const nextDesc = getLandscapeDescriptor(nextId);
  const sameTopology =
    getHorizonTopologyGroup(currentDesc.horizonProfileId) ===
    getHorizonTopologyGroup(nextDesc.horizonProfileId);
  const hasPanorama =
    currentDesc.panoramaProfileId !== null || nextDesc.panoramaProfileId !== null;
  const samePanorama =
    currentDesc.panoramaProfileId !== null &&
    currentDesc.panoramaProfileId === nextDesc.panoramaProfileId;

  return {
    palette: "interpolate",
    horizon: sameTopology ? "compatible-morph" : "crossfade",
    panorama: hasPanorama && !samePanorama ? "crossfade" : "none",
    roadside: "progressive",
  };
}

/** Purely resolves the immutable `OutrunLandscapeResource` snapshot for the current frame. */
export function createOutrunLandscapeResource(
  state: Pick<RaceStateComponent, "playerZ">,
  roadData: Pick<RoadData, "trackLength">,
  config: Pick<OutrunConfig, "visual">
): OutrunLandscapeResource {
  const route = resolveOutrunLandscapeRoute(config);
  const progress = normalizeProgress(state.playerZ, roadData.trackLength);
  const { stageIndex, stageProgress, current, next } = landscapeStageAtProgress(route, progress);
  const transitionBlend = transitionBlendAtProgress(stageProgress, route.transitionFraction);
  const currentDesc = getLandscapeDescriptor(current.landscapeId);
  const nextDesc = getLandscapeDescriptor(next.landscapeId);

  return {
    stageIndex,
    stageProgress,
    transitionBlend,
    landscapeId: currentDesc.id,
    nextLandscapeId: nextDesc.id,
    family: currentDesc.family,
    variant: currentDesc.variant,
    nextFamily: nextDesc.family,
    nextVariant: nextDesc.variant,
    hour: current.hour,
    nextHour: next.hour,
    transition: resolveTransitionPolicy(currentDesc.id, nextDesc.id),
  };
}

/** Deterministic segment-level regional assignment from a route and normalized track ratio [0, 1). */
export function resolveSegmentLandscapeAtRatio(
  route: OutrunLandscapeRoute,
  ratio: number
): OutrunLandscapeId {
  return landscapeStageAtProgress(route, ratio).current.landscapeId;
}

/** Resolves the road segment at `playerZ` (wrapping safely across `trackLength`), avoiding `segments[0]`. */
export function resolveVisibleRoadSegment(
  roadData: Pick<RoadData, "segments" | "trackLength">,
  playerZ: number
): RoadSegment | undefined {
  const segments = roadData.segments;
  if (!segments || segments.length === 0) return undefined;
  const trackLength = roadData.trackLength > 0 ? roadData.trackLength : segments.reduce((s, seg) => s + seg.length, 0);
  if (trackLength <= 0) return segments[0];

  let z = playerZ % trackLength;
  if (z < 0) z += trackLength;

  let accum = 0;
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i]!;
    if (accum + seg.length > z) {
      return seg;
    }
    accum += seg.length;
  }
  return segments[segments.length - 1];
}
