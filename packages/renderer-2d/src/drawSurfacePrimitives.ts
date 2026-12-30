import type { IRenderSurface2D, SurfacePoint2D } from "./IRenderSurface2D";

/**
 * Draws a beveled industrial rivet on any {@link IRenderSurface2D}.
 * @public
 */
export function drawSurfaceRivet(
  surface: IRenderSurface2D,
  x: number,
  y: number,
  radius: number,
  bodyColor: string,
  highlightColor?: string
): void {
  surface.setFill(bodyColor);
  surface.fillCircle(x, y, radius);
  if (highlightColor) {
    surface.setFill(highlightColor);
    surface.fillCircle(x - radius * 0.25, y - radius * 0.25, radius * 0.4);
  }
}

/**
 * Draws clipped diagonal hazard stripes inside the rectangle `(x, y, width, height)`.
 * @public
 */
export function drawSurfaceHazardStripes(
  surface: IRenderSurface2D,
  x: number,
  y: number,
  width: number,
  height: number,
  stripeWidth: number,
  baseColor: string,
  stripeColor: string
): void {
  if (width <= 0 || height <= 0 || stripeWidth <= 0) return;
  surface.save();
  try {
    surface.clipRect(x, y, width, height);
    surface.setFill(baseColor);
    surface.fillRect(x, y, width, height);

    surface.setStroke(stripeColor, stripeWidth);
    const step = stripeWidth * 2;
    const span = width + height;
    for (let offset = -height; offset <= span; offset += step) {
      surface.drawLine(x + offset, y + height, x + offset + height, y);
    }
  } finally {
    surface.restore();
  }
}

/**
 * Draws a directional contact/drop shadow projected along `(sunDirX, sunDirY)`.
 * @public
 */
export function drawSurfaceDirectionalShadow(
  surface: IRenderSurface2D,
  x: number,
  y: number,
  radius: number,
  sunDirX: number,
  sunDirY: number,
  offsetDist: number,
  color: string,
  alpha = 0.35
): void {
  surface.save();
  try {
    surface.setAlpha(alpha);
    surface.setFill(color);
    surface.fillCircle(x + sunDirX * offsetDist, y + sunDirY * offsetDist, radius);
  } finally {
    surface.restore();
  }
}

/**
 * Renders an array of convex Voronoi crater polygons with optional rim stroke.
 * @public
 */
export function drawSurfaceVoronoiCraters(
  surface: IRenderSurface2D,
  craters: ReadonlyArray<readonly SurfacePoint2D[]>,
  fillColor: string,
  rimColor?: string,
  rimWidth = 1.5
): void {
  if (craters.length === 0) return;
  surface.save();
  try {
    for (let i = 0; i < craters.length; i++) {
      const poly = craters[i];
      if (poly.length < 3) continue;
      surface.setFill(fillColor);
      surface.fillPolygon(poly);
      if (rimColor) {
        surface.setStroke(rimColor, rimWidth);
        surface.strokePolygon(poly, true);
      }
    }
  } finally {
    surface.restore();
  }
}
