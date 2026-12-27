import {
  CoreComponentRegistry,
  EffectDrawer,
  TrailComponent,
  World
} from "@arcadekernel/core";

const DEFAULT_MAX_DISCONTINUITY_SQ = 40000;
const DEFAULT_RIBBON_WIDTH = 3;
const DEFAULT_RIBBON_COLOR = "white";

/**
 * Options controlling how {@link drawTrailRibbon} renders a {@link TrailComponent} ring buffer.
 * @public
 */
export interface TrailRibbonOptions {
  /** Outer stroke color override (defaults to `trail.color` or `"white"`). */
  color?: string;
  /** Optional incandescent inner core stroke color (defaults to `trail.innerColor` or `"white"` when `hotBlend` is enabled). */
  innerColor?: string;
  /** Head stroke width in world units (defaults to `trail.width` or `3`). */
  width?: number;
  /** Base opacity multiplier in `[0, 1]` (defaults to `1`). */
  opacity?: number;
  /** Whether `trail.hotBlend` may switch `globalCompositeOperation` to `"lighter"` (defaults to `true`). */
  allowHotBlend?: boolean;
  /** Optional live entity X coordinate used to bridge the newest sampled point to the entity head. */
  headX?: number;
  /** Optional live entity Y coordinate used to bridge the newest sampled point to the entity head. */
  headY?: number;
}

function drawPassSegments(
  ctx: CanvasRenderingContext2D,
  trail: TrailComponent,
  capacity: number,
  startIndex: number,
  headX: number | undefined,
  headY: number | undefined,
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

  ctx.strokeStyle = strokeColor;
  ctx.lineCap = "round";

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
    ctx.lineWidth = Math.max(0.6, baseWidth * t * widthScale);
    ctx.globalAlpha = baseAlpha * t;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }

  if (hasHeadBridge && headX !== undefined && headY !== undefined) {
    const last = trail.points[trail.currentIndex];
    if (last) {
      const dx = headX - last.x;
      const dy = headY - last.y;
      const distSq = dx * dx + dy * dy;
      if (distSq > 0.25 && distSq <= maxDiscSq) {
        ctx.lineWidth = Math.max(0.6, baseWidth * widthScale);
        ctx.globalAlpha = baseAlpha;
        ctx.beginPath();
        ctx.moveTo(last.x, last.y);
        ctx.lineTo(headX, headY);
        ctx.stroke();
      }
    }
  }
}

/**
 * Pure Canvas2D ribbon renderer for {@link TrailComponent} ring buffers.
 * Iterates the ring buffer chronologically without per-frame array allocations,
 * skips wrap/teleport discontinuities, and restores canvas state cleanly.
 * @public
 */
export function drawTrailRibbon(
  ctx: CanvasRenderingContext2D,
  trail: TrailComponent,
  options: TrailRibbonOptions = {}
): void {
  if (trail.count < 2 || trail.maxLength <= 0 || trail.points.length === 0) {
    return;
  }

  const capacity = Math.min(trail.maxLength, trail.points.length);
  if (trail.currentIndex < 0 || trail.currentIndex >= capacity) {
    return;
  }

  const opacity = options.opacity ?? 1;
  if (opacity <= 0.01) {
    return;
  }

  const startIndex = (trail.currentIndex - trail.count + 1 + capacity * 2) % capacity;
  const maxDiscSq = trail.maxDiscontinuitySq ?? DEFAULT_MAX_DISCONTINUITY_SQ;
  const baseWidth = options.width ?? trail.width ?? DEFAULT_RIBBON_WIDTH;
  const outerColor = options.color ?? trail.color ?? DEFAULT_RIBBON_COLOR;
  const innerColor = options.innerColor ?? trail.innerColor;
  const allowHotBlend = options.allowHotBlend ?? true;

  let hasHeadBridge = false;
  if (options.headX !== undefined && options.headY !== undefined) {
    const last = trail.points[trail.currentIndex];
    if (last) {
      const dx = options.headX - last.x;
      const dy = options.headY - last.y;
      const distSq = dx * dx + dy * dy;
      hasHeadBridge = distSq > 0.25 && distSq <= maxDiscSq;
    }
  }

  ctx.save();
  try {
    drawPassSegments(
      ctx,
      trail,
      capacity,
      startIndex,
      options.headX,
      options.headY,
      hasHeadBridge,
      maxDiscSq,
      outerColor,
      baseWidth,
      1,
      opacity * 0.52
    );

    const drawHotCore = Boolean(innerColor) || trail.hotBlend === true;
    if (drawHotCore) {
      if (trail.hotBlend === true && allowHotBlend) {
        ctx.globalCompositeOperation = "lighter";
      }
      drawPassSegments(
        ctx,
        trail,
        capacity,
        startIndex,
        options.headX,
        options.headY,
        hasHeadBridge,
        maxDiscSq,
        innerColor ?? DEFAULT_RIBBON_COLOR,
        baseWidth,
        0.45,
        opacity * 0.72
      );
    }
  } finally {
    ctx.restore();
  }
}

/**
 * Canvas world-effect drawer rendering all active {@link TrailComponent} ribbons in world space.
 * @public
 */
export const CanvasTrailWorldEffect: EffectDrawer<CanvasRenderingContext2D, CoreComponentRegistry> = {
  draw(ctx: CanvasRenderingContext2D, world: World<CoreComponentRegistry>): void {
    const entities = world.query("Transform", "Trail");
    for (let i = 0; i < entities.length; i++) {
      const entity = entities[i];
      const transform = world.getComponent(entity, "Transform");
      const trail = world.getComponent(entity, "Trail");
      if (!transform || !trail) continue;

      const render = world.getComponent(entity, "Render");
      if (render && !render.visible) continue;

      const opacity = render?.opacity ?? 1;
      if (opacity <= 0.01) continue;

      const defaultWidth = render?.size !== undefined ? Math.max(1.8, render.size * 0.28) : undefined;
      drawTrailRibbon(ctx, trail, {
        color: trail.color ?? render?.color,
        width: trail.width ?? defaultWidth,
        opacity,
        headX: transform.worldX ?? transform.x,
        headY: transform.worldY ?? transform.y
      });
    }
  }
};
