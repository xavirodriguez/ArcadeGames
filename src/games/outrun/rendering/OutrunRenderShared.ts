import type { World, RenderComponent } from "@arcadekernel/core";
import { resolveThemeColorWithFallback } from "@arcadekernel/core";
import type { OutrunComponentRegistry, RoadData, ProjectedSegment, RaceStateComponent, RacerComponent, RoadSegmentSprite } from "../types/OutrunTypes";
import type { OutrunVisualMod, OutrunBitmapSpriteSpec } from "../mods/types";
import type { OutrunConfig } from "../types/OutrunConfigSchema";
import { DEFAULT_OUTRUN_CONFIG } from "../types/OutrunConfigSchema";
import { createProjectionBuffer, projectRoad } from "./RoadProjection";
import { COAST_PALETTE, getScenarioPaletteAtZ, applyDayPhase, scenarioHash, type ScenarioPalette, type ModulatedPalette } from "./OutrunPalettes";
import {
  computePlayerCarGeometry,
  computeRacerProjection,
  computeOutrunCurvatureParallaxPx,
  computeCloudParams,
  computeHeatHazeLines,
  resolveOutrunBitmapSpriteBounds,
  type CloudParam,
  type HeatHazeLine
} from "./OutrunVisualHelpers";
import { colors } from "../../../theme/colors";
import type { OutrunVisualPaletteResource } from "../types/OutrunVisualTypes";
import { createVisualPaletteResource } from "../utils/palette";
import { shouldDrawOutrunRoadsideSprite } from "./OutrunRoadsideArtwork";
import { getLandscapeDescriptor, resolveSegmentLandscapeId } from "../landscape/OutrunLandscapeRegistry";
import { resolveVisibleRoadSegment } from "../landscape/OutrunLandscapeResolver";

/** Standard racer vehicle body color options. */
/** Capacity of module-level projection buffer. */
export const PROJECTION_CAPACITY = 400;

/** Module-level reusable buffer — avoids per-frame allocations. */
export const projectionBuffer: ProjectedSegment[] = createProjectionBuffer(PROJECTION_CAPACITY);

export interface OutrunBitmapSpriteAsset {
  rawImg: unknown;
  bounds: NonNullable<ReturnType<typeof resolveOutrunBitmapSpriteBounds>>;
}

/** Resolves the asset and destination bounds shared by the Canvas and Skia bitmap sprite drawers. */
export function resolveOutrunBitmapSpriteAsset(
  world: World<OutrunComponentRegistry>,
  spec: OutrunBitmapSpriteSpec,
  sx: number,
  sy: number,
  sw: number,
  clipY: number
): OutrunBitmapSpriteAsset | null {
  const assetLoader = world.getResource<import("@arcadekernel/core").AssetLoader>("AssetLoader");
  if (!assetLoader) return null;

  const rawImg = assetLoader.get<unknown>(spec.assetKey);
  if (!rawImg) return null;

  const bounds = resolveOutrunBitmapSpriteBounds(spec, sx, sy, sw, clipY);
  if (!bounds) return null;

  return { rawImg, bounds };
}

export interface OutrunRoadsideModResolution {
  /** True when the active mod rendered the sprite itself. */
  handled: boolean;
  /** Bitmap spec the shared renderer should draw when the mod only declared a catalog entry. */
  catalogSpec?: OutrunBitmapSpriteSpec;
}

/**
 * Shared roadside mod dispatch for both canvas and Skia renderers.
 * Keeps backend-specific drawing in the callers while centralizing mod resolution.
 */
export function resolveOutrunRoadsideModOverride(
  backend: "canvas" | "skia",
  ctx: unknown,
  sprite: RoadSegmentSprite,
  sx: number,
  sy: number,
  sw: number,
  clipY: number,
  visualPalette: OutrunVisualPaletteResource,
  depth: number,
  lightsOn: boolean,
  activeMod: OutrunVisualMod | undefined,
  world: World<OutrunComponentRegistry> | undefined
): OutrunRoadsideModResolution {
  if (activeMod?.drawRoadsideSprite) {
    const handled = activeMod.drawRoadsideSprite({
      backend,
      ctx,
      sprite,
      sx,
      sy,
      sw,
      clipY,
      visualPalette,
      depth,
      lightsOn,
      world
    });
    if (handled) return { handled: true };
  }

  const catalogSpec = activeMod?.spriteCatalog?.[sprite.kind];
  if (catalogSpec && world) return { handled: false, catalogSpec };

  return { handled: false };
}

/** Calculates rumble strip color based on segment index and rumble length. */
export function rumbleColor(index: number, rumbleLength: number, dark: string, light: string): string {
  return Math.floor(index / rumbleLength) % 2 === 0 ? dark : light;
}

/** Calculates road surface color based on segment index and scenario palette. */
export function roadColor(index: number, rumbleLength: number, palette: ScenarioPalette): string {
  return Math.floor(index / rumbleLength) % 2 === 0 ? palette.roadDark : palette.roadLight;
}

/** Projects road segments into projectionBuffer using standard Outrun parameters. */
export function projectOutrunRoad(
  segments: import("../types/OutrunTypes").RoadSegment[],
  playerZ: number,
  playerX: number,
  config: OutrunConfig,
  screenW: number,
  screenH: number
): number {
  return projectRoad(
    segments,
    playerZ,
    playerX,
    config.cameraHeight,
    config.cameraDepth,
    config.roadWidth,
    Math.min(config.drawDistance, PROJECTION_CAPACITY),
    screenW,
    screenH,
    projectionBuffer
  );
}

export interface FacetedPeak {
  px: number;
  peakY: number;
  peakSpacing: number;
  horizonY: number;
  h1: number;
  h2: number;
}

/** Generates faceted peak mountain parameters for horizon pass. */
export function computeFacetedPeaks(
  screenW: number,
  horizonY: number,
  playerZ: number,
  playerX: number,
  paletteId: string,
  curveParallax = 0
): FacetedPeak[] {
  const numPeaks = 12;
  const peakSpacing = screenW / 4;
  const mountainOffsetX = ((playerZ * 0.00015) % peakSpacing) + playerX * 25 + curveParallax;
  const peaks: FacetedPeak[] = [];

  for (let m = -2; m < numPeaks + 2; m++) {
    const h1 = scenarioHash(paletteId, m);
    const h2 = scenarioHash(paletteId, m + 100);
    const px = m * peakSpacing - mountainOffsetX;
    const peakY = horizonY - 40 - h1 * 60;
    peaks.push({ px, peakY, peakSpacing, horizonY, h1, h2 });
  }
  return peaks;
}

/** Returns 2D polygon vertex coordinates for faceted peak base and facet triangles. */
export function getFacetedPeakPolygons(p: FacetedPeak): {
  base: [number, number][];
  facet: [number, number][];
} {
  return {
    base: [
      [p.px - p.peakSpacing * 0.6, p.horizonY],
      [p.px, p.peakY],
      [p.px + p.peakSpacing * 0.6, p.horizonY]
    ],
    facet: [
      [p.px, p.peakY],
      [p.px + p.peakSpacing * 0.6, p.horizonY],
      [p.px + (p.h2 - 0.5) * 20, p.horizonY]
    ]
  };
}

export interface CoastalBuilding {
  bx: number;
  bw: number;
  bh: number;
  bIndex: number;
}

/** Computes coastal building rectangle parameters along the horizon. */
export function computeCoastalBuildings(
  screenW: number,
  horizonY: number,
  playerZ: number,
  playerX: number,
  curveParallax = 0
): { spacing: number; horizonOffset: number; buildings: CoastalBuilding[] } {
  const spacing = screenW / 6;
  const horizonOffset = ((playerZ * 0.0001) % spacing) + playerX * 20 + curveParallax;
  const buildings: CoastalBuilding[] = [];

  for (let b = -2; b < 8; b++) {
    const bx = b * spacing - horizonOffset;
    const bw = 18 + scenarioHash("coast_b", b) * 20;
    const bh = 15 + scenarioHash("coast_bh", b) * 35;
    buildings.push({ bx, bw, bh, bIndex: b });
  }

  return { spacing, horizonOffset, buildings };
}

export interface MountainCliff {
  mx: number;
  mw: number;
  mh: number;
  mIndex: number;
}

/** Computes mountain cliff silhouette parameters along the horizon. */
export function computeMountainCliffs(
  screenW: number,
  horizonY: number,
  playerZ: number,
  playerX: number
): { spacing: number; offset: number; cliffs: MountainCliff[] } {
  const spacing = screenW / 5;
  const offset = ((playerZ * 0.00015) % spacing) + playerX * 25;
  const cliffs: MountainCliff[] = [];

  for (let m = -2; m < 7; m++) {
    const mx = m * spacing - offset;
    const mh = 35 + scenarioHash("mtn_h", m) * 55;
    const mw = 30 + scenarioHash("mtn_w", m) * 25;
    cliffs.push({ mx, mw, mh, mIndex: m });
  }

  return { spacing, offset, cliffs };
}

export interface OffroadDustParticle {
  dx: number;
  dy: number;
  radius: number;
  isLeft: boolean;
  alpha: number;
}

/** Calculates offroad dust particle offsets and alpha opacity for vehicle wheels. */
export function computeOffroadDust(playerZ: number, speedRatio: number = 1.0): OffroadDustParticle[] {
  const particles: OffroadDustParticle[] = [];
  const baseZ = Math.floor(playerZ * 0.1);
  for (let d = 0; d < 12; d++) {
    const h1 = scenarioHash("dust_x", d + baseZ);
    const h2 = scenarioHash("dust_y", d + baseZ);
    const dx = (h1 - 0.5) * 45;
    const dy = h2 * 25 + 5;
    const alpha = (1 - h2) * 0.6 * Math.min(1, speedRatio * 1.5);
    particles.push({
      dx,
      dy,
      radius: 2 + h1 * 2,
      isLeft: d % 2 === 0,
      alpha
    });
  }
  return particles;
}

/** Resolves dust color and offroad particle list from active World and vehicle state. */
export function resolveOffroadDustParams(
  world: World<OutrunComponentRegistry>,
  playerZ: number,
  speedRatio: number
): { dustColor: string; particles: OffroadDustParticle[] } {
  const roadData = world.getResource<RoadData>("RoadData");
  const basePal = roadData ? getScenarioPaletteAtZ(playerZ, roadData) : COAST_PALETTE;
  const dustColor = basePal.id === "coast" ? colors.amber : basePal.id === "desert" ? colors.yellow : colors.slate;
  const particles = computeOffroadDust(playerZ, speedRatio);
  return { dustColor, particles };
}

/** Resolved Outrun road render context payload. */
export interface OutrunRoadRenderContext {
  state: RaceStateComponent;
  roadData: RoadData;
  config: OutrunConfig;
  screenW: number;
  screenH: number;
  rumbleLength: number;
  palette: ModulatedPalette;
  visualPalette: OutrunVisualPaletteResource;
}

export interface OutrunHorizonContext {
  horizonY: number;
  bands: string[];
  bandHeight: number;
  curveParallax: number;
  scenarioId: string;
  clouds: CloudParam[] | null;
  peaks: FacetedPeak[] | null;
  buildings: CoastalBuilding[] | null;
  hazeLines: HeatHazeLine[] | null;
}

export function resolveOutrunHorizonContext(
  roadCtx: OutrunRoadRenderContext
): OutrunHorizonContext {
  const { state, roadData, screenW, screenH, palette, config } = roadCtx;
  const horizonY = screenH * 0.45;
  const bands = palette.skyBands;
  const bandHeight = horizonY / Math.max(1, bands.length);
  const curveParallax = computeOutrunCurvatureParallaxPx(roadData, state.playerZ, config);

  const clouds = palette.cloudColor
    ? computeCloudParams(screenW, screenH, state.playerZ, state.playerX, 8, curveParallax * 0.4)
    : null;

  const visibleSegment = resolveVisibleRoadSegment(roadData, state.playerZ);
  const landscapeId = resolveSegmentLandscapeId(visibleSegment);
  const descriptor = getLandscapeDescriptor(landscapeId);
  const scenarioId = visibleSegment?.scenarioId ?? palette.id;
  let peaks: FacetedPeak[] | null = null;
  let buildings: CoastalBuilding[] | null = null;
  let hazeLines: HeatHazeLine[] | null = null;

  if (descriptor.family === "sierra" || descriptor.family === "forest") {
    peaks = computeFacetedPeaks(screenW, horizonY, state.playerZ, state.playerX, palette.id, curveParallax);
  } else if (descriptor.family === "coast" || descriptor.family === "urban") {
    buildings = computeCoastalBuildings(screenW, horizonY, state.playerZ, state.playerX, curveParallax).buildings;
  } else if (descriptor.family === "desert") {
    hazeLines = computeHeatHazeLines(screenW, screenH, state.playerZ, state.playerX);
  }

  return { horizonY, bands, bandHeight, curveParallax, scenarioId, clouds, peaks, buildings, hazeLines };
}

export interface OutrunSegmentColors {
  grassCol: string;
  rumbleCol: string;
  roadCol: string;
}

/** Computes grass, rumble strip, and road colors for a projected segment. */
export function computeRoadSegmentColors(
  pIndex: number,
  rumbleLength: number,
  palette: ScenarioPalette & { groundDark: string; groundLight: string; rumbleDark: string; rumbleLight: string }
): OutrunSegmentColors {
  return {
    grassCol: rumbleColor(pIndex, rumbleLength, palette.groundDark, palette.groundLight),
    rumbleCol: rumbleColor(pIndex, rumbleLength, palette.rumbleDark, palette.rumbleLight),
    roadCol: roadColor(pIndex, rumbleLength, palette)
  };
}

/** Resolves race state, road data, and scenario palette context for road drawers. */
export function resolveOutrunRoadContext(
  world: World<OutrunComponentRegistry>
): OutrunRoadRenderContext | null {
  const state = world.getSingleton("RaceState");
  const roadData = world.getResource<RoadData>("RoadData");
  const config = world.getResource<OutrunConfig>("GameConfig") ?? DEFAULT_OUTRUN_CONFIG;

  if (!state || !roadData || !roadData.segments || roadData.segments.length === 0) {
    if (!state) console.warn("[resolveOutrunRoadContext] Missing 'RaceState' singleton.");
    if (!roadData) console.warn("[resolveOutrunRoadContext] Missing 'RoadData' resource.");
    else if (!roadData.segments || roadData.segments.length === 0) console.warn("[resolveOutrunRoadContext] 'RoadData' contains zero segments.");
    return null;
  }

  const basePalette = getScenarioPaletteAtZ(state.playerZ, roadData);
  const progress = state.playerZ / roadData.trackLength;
  const palette = applyDayPhase(basePalette, progress);
  const visualPalette = world.getResource<OutrunVisualPaletteResource>("VisualPalette") ??
    createVisualPaletteResource(state, roadData, config);

  return {
    state,
    roadData,
    config,
    screenW: config.WIDTH,
    screenH: config.HEIGHT,
    rumbleLength: config.rumbleLength,
    palette,
    visualPalette
  };
}

/** Resolved Outrun racer entity render context payload. */
export interface OutrunRacerRenderContext {
  racer: RacerComponent;
  state: RaceStateComponent;
  roadData: RoadData;
  config: OutrunConfig;
}

/** Resolves racer component, race state, and road data for racer entity drawers. */
export interface OutrunCarRenderContext {
  render: RenderComponent;
  state: RaceStateComponent;
  config: OutrunConfig;
  carColor: string;
  geom: ReturnType<typeof computePlayerCarGeometry>;
}

export function resolveOutrunCarContext(
  world: World<OutrunComponentRegistry>,
  entity: number
): OutrunCarRenderContext | null {
  const render = world.getComponent(entity, "Render");
  if (!render || !render.visible) return null;

  const state = world.getSingleton("RaceState");
  if (!state) return null;

  const config =
    world.getResource<OutrunConfig>("GameConfig") ?? DEFAULT_OUTRUN_CONFIG;

  const carColor = resolveThemeColorWithFallback(
    world,
    render.color || colors.red,
    "outrun_car",
    "player",
    "primary"
  );

  const visualOffset = world.getComponent(entity, "VisualOffset");
  const geom = computePlayerCarGeometry(state, config, visualOffset);

  return { render, state, config, carColor, geom };
}

export function resolveRacerRenderContext(
  world: World<OutrunComponentRegistry>,
  entity: number
): OutrunRacerRenderContext | null {
  const racer = world.getComponent(entity, "Racer");
  const render = world.getComponent(entity, "Render");
  if (!racer || !racer.active || !render || !render.visible) return null;

  const state = world.getSingleton("RaceState");
  const roadData = world.getResource<RoadData>("RoadData");
  const config = world.getResource<OutrunConfig>("GameConfig") ?? DEFAULT_OUTRUN_CONFIG;
  if (!state || !roadData) return null;

  return { racer, state, roadData, config };
}

export interface OutrunHudContext {
  state: RaceStateComponent;
  config: OutrunConfig;
  speedKmh: number;
  timeStr: string;
  phase: string;
  progressFraction: number;
  resultTitle: string;
  resultDetail: string;
  visualPalette: OutrunVisualPaletteResource;
  hudBg: string;
  hudAccent: string;
}

export function resolveOutrunHudContext(
  world: World<OutrunComponentRegistry>
): OutrunHudContext | null {
  const state = world.getSingleton("RaceState");
  if (!state) return null;

  const config =
    world.getResource<OutrunConfig>("GameConfig") ?? DEFAULT_OUTRUN_CONFIG;
  const roadData = world.getResource<RoadData>("RoadData");
  if (!roadData || roadData.trackLength <= 0) return null;

  const visualPalette = world.getResource<OutrunVisualPaletteResource>("VisualPalette") ??
    createVisualPaletteResource(state, roadData, config);
  const progressFraction = Math.max(0, Math.min(1, state.playerZ / roadData.trackLength));
  const speedKmh = Math.round((state.speed / config.maxSpeed) * 280);
  const timeStr = Math.max(0, state.timeLeft ?? config.raceTimeLimitSeconds).toFixed(1);
  const phase = state.racePhase ?? "racing";
  const resultTitle = state.finishReason === "finish"
    ? "Carrera completada"
    : state.finishReason === "timeout"
      ? "Tiempo agotado"
      : "Fin de la carrera";
  const resultDetail = `Tiempo ${state.lapTime.toFixed(1)} s · Posición ${state.position} · Checkpoints ${state.checkpointsPassed ?? 0}/${state.checkpointsTotal ?? 0}`;

  return {
    state, config, speedKmh, timeStr, phase, progressFraction,
    resultTitle, resultDetail, visualPalette,
    hudBg: visualPalette.shared.branchPanel,
    hudAccent: visualPalette.shared.cream
  };
}

export interface OutrunRacerDrawContext {
  proj: NonNullable<ReturnType<typeof computeRacerProjection>>;
  vehicleStyleIndex: number;
  config: OutrunConfig;
}

export function resolveOutrunRacerDrawContext(
  world: World<OutrunComponentRegistry>,
  entity: number
): OutrunRacerDrawContext | null {
  const ctxPayload = resolveRacerRenderContext(world, entity);
  if (!ctxPayload) return null;

  const { racer, state, roadData, config } = ctxPayload;

  const proj = computeRacerProjection(
    racer,
    state,
    roadData,
    config,
    projectionBuffer,
    PROJECTION_CAPACITY
  );
  if (!proj) return null;

  const vehicleStyleIndex = Math.abs(Math.trunc(racer.colorIndex));

  return { proj, vehicleStyleIndex, config };
}

/** Visitor callback signature for back-to-front sprite passes. */
export interface SpritePassVisitor<TCtx> {
  (
    ctx: TCtx,
    sprite: import("../types/OutrunTypes").RoadSegmentSprite,
    sx: number,
    sy: number,
    sw: number,
    roadWidth: number,
    lightsOn: boolean,
    clipY: number,
    depth: number,
    segmentIndex: number
  ): void;
}

/** Iterates road segment roadside sprites back-to-front with ridge occlusion clipping. */
export function iterateOutrunSprites<TCtx>(
  ctx: TCtx,
  count: number,
  roadData: RoadData,
  config: OutrunConfig,
  lightsOn: boolean,
  visitor: SpritePassVisitor<TCtx>
): void {
  for (let i = count - 1; i >= 0; i--) {
    const p = projectionBuffer[i];
    const seg = roadData.segments[p.index];
    if (!seg || !seg.sprites || seg.sprites.length === 0) continue;

    for (const sp of seg.sprites) {
      if (!shouldDrawOutrunRoadsideSprite(sp.kind, p.index, config.visual.quality)) continue;
      let sx = p.x1;
      if (sp.kind !== "arch" && sp.kind !== "banner") {
        sx = p.x1 + sp.side * (p.w1 * sp.offset);
      }
      const sy = p.y1;
      const sw = p.w1;

      // Ridge occlusion occurs when a prior hill crest reaches below the segment base
      // (higher pixel Y on screen). On flat terrain p.clip equals p.y1 (the segment base),
      // so strict inequality (sy > p.clip) ensures roadside sprites placed at sy = p.y1
      // are not falsely self-occluded while still being culled behind genuine crests.
      if (sy > p.clip || sw < 2) continue;

      visitor(ctx, sp, sx, sy, sw, config.roadWidth, lightsOn, p.clip, p.fog, p.index);
    }
  }
}
