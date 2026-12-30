import {
  CoreComponentRegistry,
  EffectDrawer,
  TrailComponent,
  World,
  buildTrailRibbonGeometry,
  forEachVisibleTrailEntity,
  type TrailRibbonSegment
} from "@arcadekernel/core";
import { BlendMode, PaintStyle, SkCanvas, Skia, SkPaint, StrokeCap } from "@shopify/react-native-skia";

const DEFAULT_RIBBON_COLOR = "white";
const MAX_TRAIL_COLOR_CACHE = 64;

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
  /** Optional caller-owned SkPaint to reuse instead of the module-shared stroke paint. */
  paint?: SkPaint;
}

const reusableSegments: TrailRibbonSegment[] = [];
const cachedTrailColors = new Map<string, ReturnType<typeof Skia.Color>>();
let sharedTrailPaint: SkPaint | null = null;

function getSharedTrailPaint(): SkPaint {
  if (!sharedTrailPaint) {
    sharedTrailPaint = Skia.Paint();
    sharedTrailPaint.setStyle(PaintStyle.Stroke);
    sharedTrailPaint.setStrokeCap(StrokeCap.Round);
    sharedTrailPaint.setAntiAlias(true);
  }
  return sharedTrailPaint;
}

function getCachedTrailColor(color: string): ReturnType<typeof Skia.Color> {
  const existing = cachedTrailColors.get(color);
  if (existing !== undefined) return existing;

  if (cachedTrailColors.size >= MAX_TRAIL_COLOR_CACHE) {
    const oldestKey = cachedTrailColors.keys().next().value;
    if (oldestKey !== undefined) {
      cachedTrailColors.delete(oldestKey);
    }
  }
  const parsed = Skia.Color(color);
  cachedTrailColors.set(color, parsed);
  return parsed;
}

function renderSkiaRibbonPass(
  canvas: SkCanvas,
  paint: SkPaint,
  segments: readonly TrailRibbonSegment[],
  count: number,
  isCore: boolean,
  color: string,
  additive: boolean
): void {
  paint.setColor(getCachedTrailColor(color));
  paint.setBlendMode(additive ? BlendMode.Plus : BlendMode.SrcOver);

  for (let i = 0; i < count; i++) {
    const seg = segments[i];
    if (seg.isCore !== isCore) continue;
    paint.setStrokeWidth(seg.width);
    paint.setAlphaf(seg.alpha);
    canvas.drawLine(seg.x0, seg.y0, seg.x1, seg.y1, paint);
  }
}

/**
 * Resets cached Skia paint and color entries (intended for unit tests swapping Skia mocks).
 * @internal
 */
export function resetSharedTrailPaintForTests(): void {
  sharedTrailPaint = null;
  cachedTrailColors.clear();
}

/**
 * Pure Skia ribbon renderer for {@link TrailComponent} ring buffers using the shared
 * {@link buildTrailRibbonGeometry} builder for exact Canvas/Skia geometric parity.
 * Reuses a single stroke `SkPaint`, cached `SkColor` entries, and segment buffer for
 * zero per-frame steady-state allocations.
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

  const paint = options.paint ?? getSharedTrailPaint();

  renderSkiaRibbonPass(canvas, paint, reusableSegments, count, false, outerColor, false);
  if (drawHotCore) {
    renderSkiaRibbonPass(
      canvas,
      paint,
      reusableSegments,
      count,
      true,
      innerColor ?? DEFAULT_RIBBON_COLOR,
      trail.hotBlend === true && allowHotBlend
    );
  }

  // Restore neutral state on shared paint so additive blend/alpha never leaks.
  paint.setBlendMode(BlendMode.SrcOver);
  paint.setAlphaf(1);
}

/**
 * Skia world-effect drawer rendering all active {@link TrailComponent} ribbons in world space.
 * @public
 */
export const SkiaTrailWorldEffect: EffectDrawer<SkCanvas, CoreComponentRegistry> = {
  draw(canvas: SkCanvas, world: World<CoreComponentRegistry>): void {
    forEachVisibleTrailEntity(world, (trail, drawOptions) => {
      drawSkiaTrailRibbon(canvas, trail, drawOptions);
    });
  },
};
