import {
  buildTrailRibbonGeometry,
  type TrailComponent,
  type TrailRibbonSegment,
} from "@arcadekernel/core";
import type { IRenderSurface2D } from "./IRenderSurface2D";

const DEFAULT_RIBBON_COLOR = "white";
const reusableSegments: TrailRibbonSegment[] = [];

/**
 * Options controlling how {@link drawSurfaceTrailRibbon} draws a {@link TrailComponent} ring buffer.
 * @public
 */
export interface SurfaceTrailRibbonOptions {
  readonly color?: string;
  readonly innerColor?: string;
  readonly width?: number;
  readonly opacity?: number;
  readonly allowHotBlend?: boolean;
  readonly headX?: number;
  readonly headY?: number;
}

function drawPass(
  surface: IRenderSurface2D,
  segments: readonly TrailRibbonSegment[],
  count: number,
  isCore: boolean,
  color: string
): void {
  for (let i = 0; i < count; i++) {
    const seg = segments[i];
    if (seg.isCore !== isCore) continue;
    surface.setAlpha(seg.alpha);
    surface.setStroke(color, seg.width);
    surface.drawLine(seg.x0, seg.y0, seg.x1, seg.y1);
  }
}

/**
 * Backend-agnostic ribbon renderer over {@link IRenderSurface2D} using shared {@link buildTrailRibbonGeometry}.
 * @public
 */
export function drawSurfaceTrailRibbon(
  surface: IRenderSurface2D,
  trail: TrailComponent,
  options: SurfaceTrailRibbonOptions = {}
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

  surface.save();
  try {
    drawPass(surface, reusableSegments, count, false, outerColor);
    if (drawHotCore) {
      if (trail.hotBlend === true && allowHotBlend) {
        surface.setBlendMode("add");
      }
      drawPass(surface, reusableSegments, count, true, innerColor ?? DEFAULT_RIBBON_COLOR);
    }
  } finally {
    surface.restore();
  }
}
