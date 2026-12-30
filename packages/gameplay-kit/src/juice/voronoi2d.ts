/**
 * Deterministic bounded Voronoi cell fracture helpers using Sutherland-Hodgman half-plane clipping.
 * Stateless and RNG-injected so identical seeds yield bit-identical craters and shards.
 * @packageDocumentation
 */

import type { Vec2 } from "../physics/fieldMath";

/** Minimal random source compatible with `SeededRandom`. */
export interface VoronoiRandomSource {
  next(): number;
}

/** Single Voronoi cell polygon paired with its generating site. */
export interface VoronoiCell {
  readonly site: Vec2;
  readonly polygon: Vec2[];
}

/** Shrapnel shard descriptor produced by {@link createVoronoiShards}. */
export interface VoronoiShard {
  readonly polygon: Vec2[];
  readonly centroid: Vec2;
  readonly vx: number;
  readonly vy: number;
  readonly spin: number;
}

/** Bounded retention budget for procedural craters and shrapnel shards. @public */
export interface VoronoiFXBudget {
  readonly maxCraters: number;
  readonly maxShards: number;
}

/**
 * Appends a Voronoi crater polygon to `target`, evicting oldest craters beyond `maxCraters`.
 * @public
 */
export function appendVoronoiCrater(
  target: Vec2[][],
  crater: Vec2[],
  maxCraters = 22
): void {
  const cap = Math.max(0, Math.floor(maxCraters));
  if (cap === 0) return;
  target.push(crater);
  if (target.length > cap) {
    target.splice(0, target.length - cap);
  }
}

/**
 * Appends Voronoi shards to `target`, evicting oldest shards beyond `maxShards`.
 * @public
 */
export function appendVoronoiShards(
  target: VoronoiShard[],
  shards: readonly VoronoiShard[],
  maxShards = 110
): void {
  const cap = Math.max(0, Math.floor(maxShards));
  if (cap === 0 || shards.length === 0) return;
  for (let i = 0; i < shards.length; i++) {
    target.push(shards[i]);
  }
  if (target.length > cap) {
    target.splice(0, target.length - cap);
  }
}

function clipPolygonHalfPlane(
  polygon: readonly Vec2[],
  px: number,
  py: number,
  nx: number,
  ny: number
): Vec2[] {
  if (polygon.length === 0) return [];
  const out: Vec2[] = [];

  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    const da = (a.x - px) * nx + (a.y - py) * ny;
    const db = (b.x - px) * nx + (b.y - py) * ny;
    const aIn = da <= 0;
    const bIn = db <= 0;

    if (aIn && bIn) {
      out.push(b);
    } else if (aIn && !bIn) {
      const denom = da - db;
      if (Math.abs(denom) > 1e-12) {
        const t = da / denom;
        out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      }
    } else if (!aIn && bIn) {
      const denom = da - db;
      if (Math.abs(denom) > 1e-12) {
        const t = da / denom;
        out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      }
      out.push(b);
    }
  }
  return out;
}

function computeCentroid(polygon: readonly Vec2[]): Vec2 {
  if (polygon.length === 0) return { x: 0, y: 0 };
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < polygon.length; i++) {
    sx += polygon[i].x;
    sy += polygon[i].y;
  }
  return { x: sx / polygon.length, y: sy / polygon.length };
}

/**
 * Computes bounded Voronoi cells for `sites` clipped inside a convex `bounds` polygon.
 * @public
 */
export function computeVoronoiCells(
  sites: readonly Vec2[],
  bounds: readonly Vec2[]
): VoronoiCell[] {
  const cells: VoronoiCell[] = [];
  for (let i = 0; i < sites.length; i++) {
    const si = sites[i];
    let poly: Vec2[] = bounds.map((pt) => ({ x: pt.x, y: pt.y }));

    for (let j = 0; j < sites.length; j++) {
      if (i === j || poly.length === 0) continue;
      const sj = sites[j];
      const mx = (si.x + sj.x) * 0.5;
      const my = (si.y + sj.y) * 0.5;
      const nx = sj.x - si.x;
      const ny = sj.y - si.y;
      poly = clipPolygonHalfPlane(poly, mx, my, nx, ny);
    }

    if (poly.length >= 3) {
      cells.push({ site: si, polygon: poly });
    }
  }
  return cells;
}

/**
 * Builds an octagonal convex crater polygon centered at `(cx, cy)` with deterministic radius jitter.
 * @public
 */
export function createVoronoiCrater(
  cx: number,
  cy: number,
  radius: number,
  rng: VoronoiRandomSource,
  sides = 8
): Vec2[] {
  const count = Math.max(3, Math.floor(sides));
  const polygon: Vec2[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const jitter = 0.78 + rng.next() * 0.34;
    const r = radius * jitter;
    polygon.push({ x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r });
  }
  return polygon;
}

/**
 * Fractures a crater/blast zone into deterministic Voronoi shrapnel shards with outward velocity.
 * @public
 */
export function createVoronoiShards(
  cx: number,
  cy: number,
  radius: number,
  shardCount: number,
  speed: number,
  rng: VoronoiRandomSource
): VoronoiShard[] {
  const count = Math.max(2, Math.floor(shardCount));
  const bounds = createVoronoiCrater(cx, cy, radius, rng, Math.max(6, count));
  const sites: Vec2[] = [];
  for (let i = 0; i < count; i++) {
    const angle = rng.next() * Math.PI * 2;
    const dist = Math.sqrt(rng.next()) * radius * 0.8;
    sites.push({ x: cx + Math.cos(angle) * dist, y: cy + Math.sin(angle) * dist });
  }

  return computeVoronoiCells(sites, bounds).map((cell) => {
    const centroid = computeCentroid(cell.polygon);
    const dx = centroid.x - cx;
    const dy = centroid.y - cy;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const shardSpeed = speed * (0.55 + rng.next() * 0.75);
    return {
      polygon: cell.polygon,
      centroid,
      vx: (dx / len) * shardSpeed,
      vy: (dy / len) * shardSpeed,
      spin: (rng.next() * 2 - 1) * 6,
    };
  });
}
