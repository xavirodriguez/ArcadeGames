import {
  CoreComponentRegistry,
  EffectDrawer,
  TrailComponent,
  World,
  buildTrailRibbonGeometry,
  type TrailRibbonSegment
} from "@arcadekernel/core";
import { BlendMode, PaintStyle, SkCanvas, Skia, StrokeCap } from "@shopify/react-native-skia";

const DEFAULT_RIBBON_COLOR = "white";

/**
 * Options controlling how {@link drawSkiaTrailRibbon} renders a {@link TrailComponent} ring buffer.
 * Matches `TrailRibbonOptions` in `@arcadekernel/renderer-canvas` for visual parity.
 * @public
 */
export interface SkiaTrailRibbonOptions {
  color?: string;
  innerColor?: string;
  width?: number;
  opacity?: number;
  allowHotBlend?: boolean;
  headX?: number;
  headY?: number;
}

const reusableSegments: TrailRibbonSegment[] = [];

/**
 * Pure Skia ribbon renderer for {@link TrailComponent} ring buffers using the shared
 * {@link buildTrailRibbonGeometry} builder for exact Canvas/Skia geometric parity.
 * @public
 */
export function drawSkiaTrailRibbon(
  canvas: SkCanvas,
  trail: TrailComponent,
  options: SkiaTrailRibbonOptions = {}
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

  const paint = Skia.Paint();
  paint.setStyle(PaintStyle.Stroke);
  paint.setStrokeCap(StrokeCap.Round);
  paint.setAntiAlias(true);

  const renderPass = (isCore: boolean, color: string, additive: boolean) => {
    paint.setColor(Skia.Color(color));
    paint.setBlendMode(additive ? BlendMode.Plus : BlendMode.SrcOver);

    for (let i = 0; i < count; i++) {
      const seg = reusableSegments[i];
      if (seg.isCore !== isCore) continue;
      paint.setStrokeWidth(seg.width);
      paint.setAlphaf(seg.alpha);
      canvas.drawLine(seg.x0, seg.y0, seg.x1, seg.y1, paint);
    }
  };

  renderPass(false, outerColor, false);
  if (drawHotCore) {
    renderPass(
      true,
      innerColor ?? DEFAULT_RIBBON_COLOR,
      trail.hotBlend === true && allowHotBlend
    );
  }
}

/**
 * Skia world-effect drawer rendering all active {@link TrailComponent} ribbons in world space.
 * @public
 */
export const SkiaTrailWorldEffect: EffectDrawer<SkCanvas, CoreComponentRegistry> = {
  draw(canvas: SkCanvas, world: World<CoreComponentRegistry>): void {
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
      drawSkiaTrailRibbon(canvas, trail, {
        color: trail.color ?? render?.color,
        width: trail.width ?? defaultWidth,
        opacity,
        headX: transform.worldX ?? transform.x,
        headY: transform.worldY ?? transform.y,
      });
    }
  },
};
