import {
  CoreComponentRegistry,
  EffectDrawer,
  TrailComponent,
  World,
  buildTrailRibbonGeometry,
  type TrailRibbonSegment
} from "@arcadekernel/core";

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

const reusableSegments: TrailRibbonSegment[] = [];

function drawRibbonSegments(
  ctx: CanvasRenderingContext2D,
  segments: readonly TrailRibbonSegment[],
  count: number,
  isCore: boolean,
  strokeColor: string
): void {
  ctx.strokeStyle = strokeColor;
  ctx.lineCap = "round";

  for (let i = 0; i < count; i++) {
    const seg = segments[i];
    if (seg.isCore !== isCore) continue;
    ctx.lineWidth = seg.width;
    ctx.globalAlpha = seg.alpha;
    ctx.beginPath();
    ctx.moveTo(seg.x0, seg.y0);
    ctx.lineTo(seg.x1, seg.y1);
    ctx.stroke();
  }
}

/**
 * Pure Canvas2D ribbon renderer for {@link TrailComponent} ring buffers.
 * Delegates geometry calculation to shared {@link buildTrailRibbonGeometry},
 * avoiding per-frame array allocations and restoring canvas state cleanly.
 * @public
 */
export function drawTrailRibbon(
  ctx: CanvasRenderingContext2D,
  trail: TrailComponent,
  options: TrailRibbonOptions = {}
): void {
  const outerColor = options.color ?? trail.color ?? DEFAULT_RIBBON_COLOR;
  const innerColor = options.innerColor ?? trail.innerColor;
  const allowHotBlend = options.allowHotBlend ?? true;
  const drawHotCore = Boolean(innerColor) || trail.hotBlend === true;

  const count = buildTrailRibbonGeometry(
    trail,
    {
      width: options.width,
      opacity: options.opacity,
      headX: options.headX,
      headY: options.headY,
      includeCorePass: drawHotCore,
    },
    reusableSegments
  );
  if (count === 0) return;

  ctx.save();
  try {
    drawRibbonSegments(ctx, reusableSegments, count, false, outerColor);

    if (drawHotCore) {
      if (trail.hotBlend === true && allowHotBlend) {
        ctx.globalCompositeOperation = "lighter";
      }
      drawRibbonSegments(
        ctx,
        reusableSegments,
        count,
        true,
        innerColor ?? DEFAULT_RIBBON_COLOR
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
