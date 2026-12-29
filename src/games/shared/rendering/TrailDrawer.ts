import {
  buildTrailRibbonGeometry,
  type CoreComponentRegistry,
  type EffectDrawer,
  type Entity,
  type RenderContext,
  type TrailComponent,
  type TrailRibbonSegment,
  type World
} from "@arcadekernel/core";
import { colors } from "../../../theme/colors";
import { getCachedCanvasDrawAdapter, getCachedSkiaDrawAdapter, type IDrawAdapter } from "./DrawAdapter";
import {
  resolveActiveVFXProfileId,
  resolveVFXHotBlendMode,
  resolveVFXPalette,
  type VFXVisualProfileId
} from "./VFXEffectIR";

const reusableTrailSegments: TrailRibbonSegment[] = [];

function drawAdapterPass(
  adapter: IDrawAdapter,
  segments: readonly TrailRibbonSegment[],
  count: number,
  isCore: boolean,
  strokeColor: string
): void {
  for (let i = 0; i < count; i++) {
    const seg = segments[i];
    if (seg.isCore !== isCore) continue;
    adapter.drawLine(seg.x0, seg.y0, seg.x1, seg.y1, strokeColor, seg.width, seg.alpha);
  }
}

/**
 * Draws the motion trail ribbon for a single entity using {@link IDrawAdapter} for Canvas/Skia parity.
 * Delegates ribbon geometry calculation to `@arcadekernel/core`'s {@link buildTrailRibbonGeometry}
 * and allocates zero heap objects per frame.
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

  const render = world.getComponent(entity, "Render");
  if (render && !render.visible) return;

  const opacity = render?.opacity ?? 1;
  if (opacity <= 0.01) return;

  const profileId = (render?.vfxProfile as VFXVisualProfileId | undefined) ?? resolveActiveVFXProfileId(world);
  const outerColor = trail.color ?? render?.color ?? colors.cyan;
  const palette = resolveVFXPalette(profileId, "traversal", outerColor);
  const hotBlendMode = resolveVFXHotBlendMode(profileId);
  const defaultWidth = Math.max(1.8, (render?.size ?? 8) * 0.28);
  const baseWidth = trail.width ?? defaultWidth;
  const drawHotCore = Boolean(trail.innerColor) || trail.hotBlend === true;

  const count = buildTrailRibbonGeometry(
    trail,
    {
      width: baseWidth,
      opacity,
      headX: transform.worldX ?? transform.x,
      headY: transform.worldY ?? transform.y,
      includeCorePass: drawHotCore,
    },
    reusableTrailSegments
  );
  if (count === 0) return;

  adapter.save();
  drawAdapterPass(adapter, reusableTrailSegments, count, false, outerColor);

  if (drawHotCore) {
    const innerColor = trail.innerColor ?? palette.core;
    if (hotBlendMode !== "source-over") {
      adapter.setBlendMode(hotBlendMode);
    }
    drawAdapterPass(adapter, reusableTrailSegments, count, true, innerColor);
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
