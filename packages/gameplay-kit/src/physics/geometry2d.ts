/**
 * Pure 2D geometric queries and collision helpers decoupled from ECS `World`.
 * Re-exports canonical zero-alloc primitives from `@arcadekernel/core` (ADR-024 / ADR-025).
 * @packageDocumentation
 */

import {
  intersectSegmentRectT,
  pointToSegmentDistSq,
  pointToSegmentDist,
  resolveCircleRect,
  rotateVector2D,
  type Circle2D,
  type CircleRectResolution,
  type Rect2D,
} from "@arcadekernel/core";
import type { Vec2 } from "./fieldMath";

export {
  intersectSegmentRectT,
  pointToSegmentDistSq,
  pointToSegmentDist,
  resolveCircleRect,
  rotateVector2D,
  type Circle2D,
  type CircleRectResolution,
  type Rect2D,
};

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
