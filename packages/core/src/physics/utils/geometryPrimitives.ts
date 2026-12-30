/**
 * Pure, zero-ECS 2D geometric kernels shared between `@arcadekernel/core` and `@arcadekernel/gameplay-kit`.
 * @packageDocumentation
 */

/** Axis-aligned bounding box descriptor. @public */
export interface Rect2D {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Circle descriptor. @public */
export interface Circle2D {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

/** Resolution result from {@link resolveCircleRect}. @public */
export interface CircleRectResolution {
  readonly collided: boolean;
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly nx: number;
  readonly ny: number;
  readonly penetration: number;
}

/**
 * Liang-Barsky segment-vs-AABB intersection returning the entry parameter `t` in `[0, 1]`,
 * or `null` when the segment misses the rectangle.
 * @public
 */
export function intersectSegmentRectT(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  rect: Rect2D
): number | null {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const minX = rect.x;
  const maxX = rect.x + rect.width;
  const minY = rect.y;
  const maxY = rect.y + rect.height;

  let tMin = 0;
  let tMax = 1;

  const p = [-dx, dx, -dy, dy];
  const q = [x0 - minX, maxX - x0, y0 - minY, maxY - y0];

  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) {
      if (q[i] < 0) return null;
    } else {
      const t = q[i] / p[i];
      if (p[i] < 0) {
        if (t > tMax) return null;
        if (t > tMin) tMin = t;
      } else {
        if (t < tMin) return null;
        if (t < tMax) tMax = t;
      }
    }
  }

  return tMin >= 0 && tMin <= 1 ? tMin : null;
}

/**
 * Squared distance from point `(px, py)` to segment `(x0, y0) -> (x1, y1)`.
 * @public
 */
export function pointToSegmentDistSq(
  px: number,
  py: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number
): number {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 0) {
    const ox = px - x0;
    const oy = py - y0;
    return ox * ox + oy * oy;
  }
  const t = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / lenSq));
  const cx = x0 + t * dx;
  const cy = y0 + t * dy;
  const rx = px - cx;
  const ry = py - cy;
  return rx * rx + ry * ry;
}

/**
 * Euclidean distance from point `(px, py)` to segment `(x0, y0) -> (x1, y1)`.
 * @public
 */
export function pointToSegmentDist(
  px: number,
  py: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number
): number {
  return Math.sqrt(pointToSegmentDistSq(px, py, x0, y0, x1, y1));
}

/**
 * Resolves overlap and velocity response between a moving circle and a static AABB.
 * @public
 */
export function resolveCircleRect(
  circle: Circle2D,
  vx: number,
  vy: number,
  rect: Rect2D,
  restitution = 0
): CircleRectResolution {
  const minX = rect.x;
  const maxX = rect.x + rect.width;
  const minY = rect.y;
  const maxY = rect.y + rect.height;

  const closestX = Math.max(minX, Math.min(maxX, circle.x));
  const closestY = Math.max(minY, Math.min(maxY, circle.y));
  const dx = circle.x - closestX;
  const dy = circle.y - closestY;
  const distSq = dx * dx + dy * dy;

  if (distSq >= circle.radius * circle.radius) {
    return { collided: false, x: circle.x, y: circle.y, vx, vy, nx: 0, ny: 0, penetration: 0 };
  }

  let nx = 0;
  let ny = 0;
  let penetration = 0;

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    nx = dx / dist;
    ny = dy / dist;
    penetration = circle.radius - dist;
  } else {
    const leftPen = circle.x - minX;
    const rightPen = maxX - circle.x;
    const topPen = circle.y - minY;
    const bottomPen = maxY - circle.y;
    const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
    if (minPen === leftPen) {
      nx = -1;
      penetration = leftPen + circle.radius;
    } else if (minPen === rightPen) {
      nx = 1;
      penetration = rightPen + circle.radius;
    } else if (minPen === topPen) {
      ny = -1;
      penetration = topPen + circle.radius;
    } else {
      ny = 1;
      penetration = bottomPen + circle.radius;
    }
  }

  const outX = circle.x + nx * penetration;
  const outY = circle.y + ny * penetration;

  let outVx = vx;
  let outVy = vy;
  const vDotN = vx * nx + vy * ny;
  if (vDotN < 0) {
    const impulse = -(1 + Math.max(0, restitution)) * vDotN;
    outVx += impulse * nx;
    outVy += impulse * ny;
  }

  return { collided: true, x: outX, y: outY, vx: outVx, vy: outVy, nx, ny, penetration };
}

/**
 * Rotates a 2D vector `(x, y)` by `radians`, optionally populating `out` to avoid allocations.
 * @public
 */
export function rotateVector2D(
  x: number,
  y: number,
  radians: number,
  out: { x: number; y: number } = { x: 0, y: 0 }
): { x: number; y: number } {
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  out.x = x * cos - y * sin;
  out.y = x * sin + y * cos;
  return out;
}
