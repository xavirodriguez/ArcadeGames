/**
 * Pure 2D geometric queries and collision helpers decoupled from ECS `World`.
 * Follows ADR-024: stateless, deterministic, zero DOM, zero RNG.
 * @packageDocumentation
 */

import type { Vec2 } from "./fieldMath";

/** Axis-aligned bounding box descriptor. */
export interface Rect2D {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Circle descriptor. */
export interface Circle2D {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

/** Hit result from {@link raycastObstacles}. */
export interface RayRectHit2D {
  /** Normalized ray parameter `t` in `[0, 1]`. */
  readonly t: number;
  /** World-space intersection point. */
  readonly x: number;
  /** World-space intersection point. */
  readonly y: number;
  /** Index of the intersected obstacle inside the input array. */
  readonly obstacleIndex: number;
}

/** Resolution result from {@link resolveCircleRect}. */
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
 * Casts a segment against an array of AABBs and returns the closest hit, or `null`.
 * @public
 */
export function raycastObstacles(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  obstacles: readonly Rect2D[]
): RayRectHit2D | null {
  let bestT = Infinity;
  let bestIndex = -1;

  for (let i = 0; i < obstacles.length; i++) {
    const t = intersectSegmentRectT(x0, y0, x1, y1, obstacles[i]);
    if (t !== null && t < bestT) {
      bestT = t;
      bestIndex = i;
    }
  }

  if (bestIndex === -1) return null;
  return {
    t: bestT,
    x: x0 + (x1 - x0) * bestT,
    y: y0 + (y1 - y0) * bestT,
    obstacleIndex: bestIndex,
  };
}

/**
 * Returns `true` if no AABB obstacle blocks the segment `(x0, y0) -> (x1, y1)`.
 * @public
 */
export function hasLineOfSight(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  obstacles: readonly Rect2D[]
): boolean {
  for (let i = 0; i < obstacles.length; i++) {
    if (intersectSegmentRectT(x0, y0, x1, y1, obstacles[i]) !== null) {
      return false;
    }
  }
  return true;
}

/**
 * Squared distance from point `(px, py)` to segment `(x0, y0) -> (x1, y1)`.
 * Useful for continuous anti-tunneling checks against fast projectiles and beams.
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
    // Circle center is inside the rect; push out along the shallowest axis.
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
 * Checks whether direction vector `(dirX, dirY)` falls within `halfArcRadians` of `facingRadians`
 * (e.g. frontal shields, vision cones).
 * @public
 */
export function isWithinDirectionalArc(
  facingRadians: number,
  target: Vec2,
  origin: Vec2,
  halfArcRadians: number
): boolean {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-12) return true;
  const len = Math.sqrt(lenSq);
  const dot = (Math.cos(facingRadians) * dx + Math.sin(facingRadians) * dy) / len;
  return dot >= Math.cos(Math.max(0, Math.min(Math.PI, halfArcRadians)));
}

/**
 * Computes parabolic 2.5D height for normalized progress `t` in `[0, 1]`.
 * @public
 */
export function computeBallisticHeight(t: number, apexHeight: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 4 * apexHeight * clamped * (1 - clamped);
}
