import { RENDERER_COLOR_TOKENS } from "@arcadekernel/core";
import type { IRenderSurface2D, SurfacePoint2D } from "./IRenderSurface2D";

const ELLIPSE_SEGMENTS = 20;
const ellipseScratch: SurfacePoint2D[] = [];

function buildEllipsePoints(
  cx: number,
  cy: number,
  rx: number,
  ry: number
): readonly SurfacePoint2D[] {
  ellipseScratch.length = 0;
  for (let i = 0; i < ELLIPSE_SEGMENTS; i++) {
    const angle = (i / ELLIPSE_SEGMENTS) * Math.PI * 2;
    ellipseScratch.push({
      x: cx + Math.cos(angle) * rx,
      y: cy + Math.sin(angle) * ry,
    });
  }
  return ellipseScratch;
}

/**
 * Draws a 2.5D contact shadow + optional directional cast shadow scaled by elevation `z`.
 * @public
 */
export function drawSurfaceBeltShadow(
  surface: IRenderSurface2D,
  groundX: number,
  groundY: number,
  baseRadiusX: number,
  baseRadiusY: number,
  elevationZ = 0,
  options?: {
    color?: string;
    alpha?: number;
    sunDirX?: number;
    sunDirY?: number;
    castScale?: number;
  }
): void {
  const heightAtten = Math.max(0.35, 1 - Math.max(0, elevationZ) / 240);
  const alpha = (options?.alpha ?? 0.42) * heightAtten;
  const color = options?.color ?? RENDERER_COLOR_TOKENS.shadow;

  surface.save();
  try {
    surface.setFill(color);
    surface.setAlpha(alpha);
    surface.fillPolygon(
      buildEllipsePoints(
        groundX,
        groundY,
        baseRadiusX * heightAtten,
        baseRadiusY * heightAtten
      )
    );

    if (options?.sunDirX !== undefined || options?.sunDirY !== undefined) {
      const sunX = options.sunDirX ?? 0.55;
      const sunY = options.sunDirY ?? 0.25;
      const castDist = (12 + Math.max(0, elevationZ) * 0.4) * (options.castScale ?? 1);
      surface.setAlpha(alpha * 0.55);
      surface.fillPolygon(
        buildEllipsePoints(
          groundX + sunX * castDist,
          groundY + sunY * castDist,
          baseRadiusX * 0.85 * heightAtten,
          baseRadiusY * 0.75 * heightAtten
        )
      );
    }
  } finally {
    surface.restore();
  }
}

/**
 * Draws a perspective-foreshortened 2.5D ground shockwave ellipse (`ry = radius * perspectiveRatio`).
 * @public
 */
export function drawSurfaceGroundShockwave(
  surface: IRenderSurface2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
  lineWidth = 2.5,
  alpha = 0.85,
  perspectiveRatio = 0.38
): void {
  if (radius <= 0 || alpha <= 0) return;
  surface.save();
  try {
    surface.setAlpha(alpha);
    surface.setStroke(color, lineWidth);
    surface.strokePolygon(
      buildEllipsePoints(cx, cy, radius, radius * perspectiveRatio),
      true
    );
  } finally {
    surface.restore();
  }
}

/**
 * Draws a tapered melee swing arc centered at `(cx, cy)`.
 * @public
 */
export function drawSurfaceSwingArc(
  surface: IRenderSurface2D,
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number,
  color: string,
  width = 6,
  alpha = 0.85
): void {
  if (radius <= 0 || alpha <= 0) return;
  surface.save();
  try {
    surface.setAlpha(alpha);
    surface.setStroke(color, width);
    surface.strokeArc(cx, cy, radius, startAngle, endAngle);
    surface.setAlpha(alpha * 0.5);
    surface.setStroke(RENDERER_COLOR_TOKENS.white, Math.max(1, width * 0.4));
    surface.strokeArc(cx, cy, radius * 0.92, startAngle, endAngle);
  } finally {
    surface.restore();
  }
}

/**
 * Draws a ground telegraph ring/fill indicator showing attack windup `progress` (`0..1`).
 * @public
 */
export function drawSurfaceGroundTelegraph(
  surface: IRenderSurface2D,
  cx: number,
  cy: number,
  radiusX: number,
  progress: number,
  color: string = RENDERER_COLOR_TOKENS.dangerTelegraph,
  perspectiveRatio = 0.38
): void {
  const clamped = Math.max(0, Math.min(1, progress));
  const rx = Math.max(2, radiusX);
  const ry = rx * perspectiveRatio;

  surface.save();
  try {
    surface.setAlpha(0.25 + clamped * 0.35);
    surface.setStroke(color, 2);
    surface.strokePolygon(buildEllipsePoints(cx, cy, rx, ry), true);

    if (clamped > 0) {
      surface.setAlpha(0.18 + clamped * 0.28);
      surface.setFill(color);
      surface.fillPolygon(
        buildEllipsePoints(cx, cy, rx * clamped, ry * clamped)
      );
    }
  } finally {
    surface.restore();
  }
}

/**
 * Sample used by {@link drawSurfaceSilhouetteAfterimage}.
 * @public
 */
export interface SilhouetteAfterimageSample {
  readonly x: number;
  readonly y: number;
  readonly facing?: -1 | 1;
  readonly scale?: number;
  readonly alpha: number;
}

/**
 * Draws decaying ghost silhouettes for dash/special trails using a shared pose callback.
 * @public
 */
export function drawSurfaceSilhouetteAfterimage(
  surface: IRenderSurface2D,
  samples: readonly SilhouetteAfterimageSample[],
  drawSilhouette: (surface: IRenderSurface2D, sample: SilhouetteAfterimageSample) => void
): void {
  for (let i = 0; i < samples.length; i++) {
    const sample = samples[i];
    if (sample.alpha <= 0.01) continue;
    surface.save();
    try {
      surface.translate(sample.x, sample.y);
      const scale = sample.scale ?? 1;
      surface.scale((sample.facing ?? 1) * scale, scale);
      surface.setAlpha(sample.alpha);
      drawSilhouette(surface, sample);
    } finally {
      surface.restore();
    }
  }
}
