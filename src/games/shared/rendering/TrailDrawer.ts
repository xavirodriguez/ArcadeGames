import type {
  CoreComponentRegistry,
  EffectDrawer,
  Entity,
  RenderContext,
  TrailComponent,
  World
} from "@arcadekernel/core";
import { colors } from "../../../theme/colors";
import { getCachedCanvasDrawAdapter, getCachedSkiaDrawAdapter, type IDrawAdapter } from "./DrawAdapter";
import {
  resolveActiveVFXProfileId,
  resolveVFXHotBlendMode,
  resolveVFXPalette,
  type VFXVisualProfileId
} from "./VFXEffectIR";

const DEFAULT_MAX_DISCONTINUITY_SQ = 40000;

function drawSegments(
  adapter: IDrawAdapter,
  trail: TrailComponent,
  capacity: number,
  startIndex: number,
  headX: number,
  headY: number,
  hasHeadBridge: boolean,
  maxDiscSq: number,
  strokeColor: string,
  baseWidth: number,
  widthScale: number,
  baseAlpha: number
): void {
  const segmentCount = trail.count - 1;
  const totalSteps = segmentCount + (hasHeadBridge ? 1 : 0);
  if (totalSteps <= 0) return;

  for (let k = 0; k < segmentCount; k++) {
    const i0 = (startIndex + k) % capacity;
    const i1 = (i0 + 1) % capacity;
    const p0 = trail.points[i0];
    const p1 = trail.points[i1];
    if (!p0 || !p1) continue;

    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    if (dx * dx + dy * dy > maxDiscSq) continue;

    const t = (k + 1) / totalSteps;
    const width = Math.max(0.6, baseWidth * t * widthScale);
    const alpha = baseAlpha * t;
    adapter.drawLine(p0.x, p0.y, p1.x, p1.y, strokeColor, width, alpha);
  }

  if (hasHeadBridge) {
    const last = trail.points[trail.currentIndex];
    if (last) {
      const dx = headX - last.x;
      const dy = headY - last.y;
      const distSq = dx * dx + dy * dy;
      if (distSq > 0.25 && distSq <= maxDiscSq) {
        const width = Math.max(0.6, baseWidth * widthScale);
        adapter.drawLine(last.x, last.y, headX, headY, strokeColor, width, baseAlpha);
      }
    }
  }
}

/**
 * Draws the motion trail ribbon for a single entity using {@link IDrawAdapter} for Canvas/Skia parity.
 * Allocates zero heap objects per frame.
 * @public
 */
export function drawEntityTrail(
  adapter: IDrawAdapter,
  world: World<CoreComponentRegistry>,
  entity: Entity
): void {
  const transform = world.getComponent(entity, "Transform");
  const trail = world.getComponent(entity, "Trail");
  if (!transform || !trail) return;
  if (trail.count < 2 || trail.maxLength <= 0 || trail.points.length === 0) return;

  const render = world.getComponent(entity, "Render");
  if (render && !render.visible) return;

  const capacity = Math.min(trail.maxLength, trail.points.length);
  if (trail.currentIndex < 0 || trail.currentIndex >= capacity) return;

  const opacity = render?.opacity ?? 1;
  if (opacity <= 0.01) return;

  const profileId = (render?.vfxProfile as VFXVisualProfileId | undefined) ?? resolveActiveVFXProfileId(world);
  const outerColor = trail.color ?? render?.color ?? colors.cyan;
  const palette = resolveVFXPalette(profileId, "traversal", outerColor);
  const hotBlendMode = resolveVFXHotBlendMode(profileId);

  const headX = transform.worldX ?? transform.x;
  const headY = transform.worldY ?? transform.y;
  const startIndex = (trail.currentIndex - trail.count + 1 + capacity * 2) % capacity;
  const maxDiscSq = trail.maxDiscontinuitySq ?? DEFAULT_MAX_DISCONTINUITY_SQ;

  const last = trail.points[trail.currentIndex];
  let hasHeadBridge = false;
  if (last) {
    const dx = headX - last.x;
    const dy = headY - last.y;
    const distSq = dx * dx + dy * dy;
    hasHeadBridge = distSq > 0.25 && distSq <= maxDiscSq;
  }

  const defaultWidth = Math.max(1.8, (render?.size ?? 8) * 0.28);
  const baseWidth = trail.width ?? defaultWidth;

  adapter.save();
  drawSegments(
    adapter,
    trail,
    capacity,
    startIndex,
    headX,
    headY,
    hasHeadBridge,
    maxDiscSq,
    outerColor,
    baseWidth,
    1,
    opacity * 0.52
  );

  const drawHotCore = Boolean(trail.innerColor) || trail.hotBlend === true;
  if (drawHotCore) {
    const innerColor = trail.innerColor ?? palette.core;
    if (hotBlendMode !== "source-over") {
      adapter.setBlendMode(hotBlendMode);
    }
    drawSegments(
      adapter,
      trail,
      capacity,
      startIndex,
      headX,
      headY,
      hasHeadBridge,
      maxDiscSq,
      innerColor,
      baseWidth,
      0.45,
      opacity * 0.72
    );
    if (hotBlendMode !== "source-over") {
      adapter.setBlendMode("source-over");
    }
  }
  adapter.restore();
}

/**
 * Draws all entity trails in world space using the unified {@link IDrawAdapter}.
 * Registered under `"entity_trails"` world effects for both Canvas and Skia renderers.
 * @public
 */
export function drawWorldTrails(
  adapter: IDrawAdapter,
  world: World<CoreComponentRegistry>
): void {
  const entities = world.query("Transform", "Trail");
  for (let i = 0; i < entities.length; i++) {
    drawEntityTrail(adapter, world, entities[i]);
  }
}

/**
 * Canvas world-effect drawer rendering ECS {@link TrailComponent} ribbons behind entities.
 * @public
 */
export const CanvasWorldTrailEffect: EffectDrawer<CanvasRenderingContext2D, CoreComponentRegistry> = {
  draw(ctx, world) {
    drawWorldTrails(getCachedCanvasDrawAdapter(ctx), world);
  }
};

/**
 * Skia world-effect drawer rendering ECS {@link TrailComponent} ribbons behind entities.
 * @public
 */
export const SkiaWorldTrailEffect: EffectDrawer<RenderContext, CoreComponentRegistry> = {
  draw(canvas, world) {
    drawWorldTrails(getCachedSkiaDrawAdapter(canvas), world);
  }
};
