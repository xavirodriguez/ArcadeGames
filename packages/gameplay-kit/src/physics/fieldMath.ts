/**
 * Pure, deterministic 2D force-field, reflection, aiming, shelter and scoring math.
 *
 * @remarks
 * All functions are side-effect free, zero-DOM, zero-RNG and platform agnostic,
 * so they can be used identically in authoritative simulation, headless server
 * and rollback resimulation. Promoted from the 20-scenario Asteroids campaign
 * (ADR-024); signatures use structural interfaces instead of game components.
 *
 * @example
 * ```ts
 * import { computeGravityForce, reflectVelocity } from "@arcadekernel/gameplay-kit";
 *
 * const pull = computeGravityForce(100, 0, 200, 240);
 * const bounce = reflectVelocity(10, -5, 1, 0); // { x: -10, y: -5 }
 * ```
 *
 * @public
 */

/** Plain 2D vector returned by force and reflection helpers. */
export interface Vec2 {
  x: number;
  y: number;
}

/** Structural shape of an environmental field zone (compatible with `AsteroidsFieldComponent`). */
export interface FieldZone {
  readonly kind: string;
  readonly radius: number;
  readonly dtScale?: number;
}

/** Structural shape of a shelter obstacle (compatible with `AsteroidsStructureComponent`). */
export interface ShelterObstacle {
  readonly radius: number;
}

/**
 * Computes softened inverse-square gravitational acceleration toward a well center.
 *
 * @param dx - Horizontal distance from actor to well center.
 * @param dy - Vertical distance from actor to well center.
 * @param radius - Effective field radius.
 * @param strength - Field strength scalar.
 * @returns Acceleration vector, or `{ x: 0, y: 0 }` outside the field.
 *
 * @example
 * ```ts
 * const force = computeGravityForce(100, 0, 200, 240);
 * world.getMutableComponent(entity, "Velocity")!.vx += force.x * deltaTime;
 * ```
 *
 * @public
 */
export function computeGravityForce(
  dx: number,
  dy: number,
  radius: number,
  strength: number,
): Vec2 {
  const distSq = dx * dx + dy * dy;
  if (distSq <= 0.0001 || distSq > radius * radius) {
    return { x: 0, y: 0 };
  }
  const dist = Math.sqrt(distSq);
  const falloff = 1 - dist / radius;
  const softened = Math.max(24, dist);
  const mag = (strength * falloff * radius) / (softened * 1.45);
  return {
    x: (dx / dist) * mag,
    y: (dy / dist) * mag,
  };
}

/**
 * Computes magnetic attraction (`polarity = 1`) or repulsion (`polarity = -1`) inside a field radius.
 *
 * @param dx - Horizontal distance from actor to field center.
 * @param dy - Vertical distance from actor to field center.
 * @param radius - Effective field radius.
 * @param strength - Field strength scalar.
 * @param polarity - `1` attracts, `-1` repels.
 * @returns Acceleration vector, or `{ x: 0, y: 0 }` outside the field.
 *
 * @example
 * ```ts
 * const force = computeMagnetForce(80, 0, 160, 200, -1);
 * velocity.vx += force.x * deltaTime;
 * ```
 *
 * @public
 */
export function computeMagnetForce(
  dx: number,
  dy: number,
  radius: number,
  strength: number,
  polarity: 1 | -1,
): Vec2 {
  const distSq = dx * dx + dy * dy;
  if (distSq <= 0.0001 || distSq > radius * radius) {
    return { x: 0, y: 0 };
  }
  const dist = Math.sqrt(distSq);
  const falloff = 1 - dist / radius;
  const mag = strength * falloff * polarity;
  return {
    x: (dx / dist) * mag,
    y: (dy / dist) * mag,
  };
}

/**
 * Computes directional particle stream acceleration (e.g. ring currents).
 *
 * @param dist - Distance from actor to field center.
 * @param radius - Effective field radius.
 * @param dirX - Direction vector X component.
 * @param dirY - Direction vector Y component.
 * @param strength - Peak acceleration scalar.
 * @returns Acceleration vector, or `{ x: 0, y: 0 }` outside the field or with a zero direction.
 *
 * @example
 * ```ts
 * const force = computeCurrentForce(50, 150, 1, 0, 180);
 * velocity.vx += force.x * deltaTime;
 * ```
 *
 * @public
 */
export function computeCurrentForce(
  dist: number,
  radius: number,
  dirX: number,
  dirY: number,
  strength: number,
): Vec2 {
  if (dist > radius) return { x: 0, y: 0 };
  const len = Math.hypot(dirX, dirY);
  if (len <= 0.0001) return { x: 0, y: 0 };
  const falloff = 0.45 + 0.55 * (1 - dist / radius);
  return {
    x: (dirX / len) * strength * falloff,
    y: (dirY / len) * strength * falloff,
  };
}

/**
 * Elastic reflection of velocity `(vx, vy)` against a contact normal `(nx, ny)`.
 *
 * @param vx - Incoming velocity X.
 * @param vy - Incoming velocity Y.
 * @param nx - Normal X (need not be normalized).
 * @param ny - Normal Y (need not be normalized).
 * @returns Reflected velocity; returns the input unchanged for a degenerate normal.
 *
 * @example
 * ```ts
 * const bounced = reflectVelocity(10, -5, 1, 0); // { x: -10, y: -5 }
 * ```
 *
 * @public
 */
export function reflectVelocity(vx: number, vy: number, nx: number, ny: number): Vec2 {
  const nLen = Math.hypot(nx, ny);
  if (nLen <= 0.0001) return { x: vx, y: vy };
  const ux = nx / nLen;
  const uy = ny / nLen;
  const dot = vx * ux + vy * uy;
  return {
    x: vx - 2 * dot * ux,
    y: vy - 2 * dot * uy,
  };
}

/**
 * Predictive aiming angle for a projectile leading a moving target.
 *
 * @param sx - Shooter X.
 * @param sy - Shooter Y.
 * @param tx - Target X.
 * @param ty - Target Y.
 * @param tvx - Target velocity X.
 * @param tvy - Target velocity Y.
 * @param projSpeed - Projectile speed; non-positive values fall back to direct aim.
 * @returns Angle in radians suitable for `Math.cos`/`Math.sin`.
 *
 * @example
 * ```ts
 * const angle = computeLeadAngle(0, 0, 200, 0, 0, 120, 300);
 * velocity.vx = Math.cos(angle) * 300;
 * ```
 *
 * @public
 */
export function computeLeadAngle(
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  tvx: number,
  tvy: number,
  projSpeed: number,
): number {
  const dx = tx - sx;
  const dy = ty - sy;
  const dist = Math.hypot(dx, dy);
  if (projSpeed <= 0.01) return Math.atan2(dy, dx);
  const t = Math.min(1.2, dist / projSpeed);
  const predX = tx + tvx * t * 0.65;
  const predY = ty + tvy * t * 0.65;
  return Math.atan2(predY - sy, predX - sx);
}

/**
 * Returns the local time scale at `(x, y)` from active time distortion zones.
 *
 * @remarks
 * Last matching zone wins; this is intentional for deterministic overlap
 * resolution and avoids global `deltaTime` mutation.
 *
 * @param x - Actor X.
 * @param y - Actor Y.
 * @param zones - Zone centers with their `field` descriptor.
 * @returns Scale factor (`1` when no zone covers the point).
 *
 * @example
 * ```ts
 * const scale = computeDtScaleAt(t.x, t.y, zones);
 * t.x += v.vx * (scale - 1) * deltaTime;
 * ```
 *
 * @public
 */
export function computeDtScaleAt(
  x: number,
  y: number,
  zones: ReadonlyArray<{ readonly x: number; readonly y: number; readonly field: FieldZone }>,
): number {
  let scale = 1;
  for (let i = 0; i < zones.length; i++) {
    const z = zones[i];
    if (z.field.kind !== 'time_zone') continue;
    const dx = x - z.x;
    const dy = y - z.y;
    if (dx * dx + dy * dy <= z.field.radius * z.field.radius) {
      scale = z.field.dtScale ?? 1;
    }
  }
  return scale;
}

/**
 * Checks whether a point is sheltered from a vertical solar flare beam by any solid structure.
 *
 * @param px - Point X.
 * @param py - Point Y.
 * @param solarX - Beam center X.
 * @param solarWidth - Beam width.
 * @param structures - Solid structure centers with their `comp` descriptor.
 * @returns `true` when outside the beam or shielded by a structure.
 *
 * @example
 * ```ts
 * if (!isPointShelteredFromSolar(pt.x, pt.y, solarX, 92, structures)) {
 *   applyFlareDamage();
 * }
 * ```
 *
 * @public
 */
export function isPointShelteredFromSolar(
  px: number,
  py: number,
  solarX: number,
  solarWidth: number,
  structures: ReadonlyArray<{
    readonly x: number;
    readonly y: number;
    readonly comp: ShelterObstacle;
  }>,
): boolean {
  if (Math.abs(px - solarX) > solarWidth * 0.5) return true;
  for (let i = 0; i < structures.length; i++) {
    const st = structures[i];
    const dx = px - st.x;
    const dy = py - st.y;
    if (Math.abs(dx) <= st.comp.radius * 1.15 && Math.abs(dy) <= st.comp.radius * 1.45) {
      return true;
    }
  }
  return false;
}

/**
 * Computes a 1..3 arcade star rating for clearing a scenario.
 *
 * @param hitsTaken - Number of hits received during the scenario.
 * @param maxCombo - Best combo reached during the scenario.
 * @returns `3` for no hits with combo ≥ 4, `2` for at most one hit, otherwise `1`.
 *
 * @example
 * ```ts
 * const stars = computeScenarioStars(0, 5); // 3
 * ```
 *
 * @public
 */
export function computeScenarioStars(hitsTaken: number, maxCombo: number): number {
  if (hitsTaken === 0 && maxCombo >= 4) return 3;
  if (hitsTaken <= 1) return 2;
  return 1;
}
