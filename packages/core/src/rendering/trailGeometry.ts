import type { CoreComponentRegistry, TrailComponent } from "../ecs/CoreComponents";
import type { World } from "../ecs/World";

const DEFAULT_MAX_DISCONTINUITY_SQ = 40000;
const DEFAULT_RIBBON_WIDTH = 3;

/**
 * Single geometric ribbon segment produced by {@link buildTrailRibbonGeometry}.
 * @public
 */
export interface TrailRibbonSegment {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  width: number;
  alpha: number;
  isCore: boolean;
}

/**
 * Backend-agnostic options controlling {@link buildTrailRibbonGeometry}.
 * @public
 */
export interface TrailRibbonGeometryOptions {
  width?: number;
  opacity?: number;
  headX?: number;
  headY?: number;
  includeCorePass?: boolean;
}

function appendPass(
  trail: TrailComponent,
  capacity: number,
  startIndex: number,
  headX: number | undefined,
  headY: number | undefined,
  hasHeadBridge: boolean,
  maxDiscSq: number,
  baseWidth: number,
  widthScale: number,
  baseAlpha: number,
  isCore: boolean,
  out: TrailRibbonSegment[],
  writeIndex: number
): number {
  const segmentCount = trail.count - 1;
  const totalSteps = segmentCount + (hasHeadBridge ? 1 : 0);
  if (totalSteps <= 0) return writeIndex;

  let idx = writeIndex;
  const writeSegment = (x0: number, y0: number, x1: number, y1: number, width: number, alpha: number) => {
    if (idx < out.length) {
      const seg = out[idx];
      seg.x0 = x0;
      seg.y0 = y0;
      seg.x1 = x1;
      seg.y1 = y1;
      seg.width = width;
      seg.alpha = alpha;
      seg.isCore = isCore;
    } else {
      out.push({ x0, y0, x1, y1, width, alpha, isCore });
    }
    idx++;
  };

  for (let k = 0; k < segmentCount; k++) {
    const i0 = (startIndex + k) % capacity;
    const i1 = (i0 + 1) % capacity;
    const p0 = trail.points[i0];
    const p1 = trail.points[i1];
    if (!p0 || !p1) continue;

    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    if (dx * dx + dy * dy > maxDiscSq) continue;

    const t = (k + 1) / totalSteps;
    writeSegment(
      p0.x,
      p0.y,
      p1.x,
      p1.y,
      Math.max(0.6, baseWidth * t * widthScale),
      baseAlpha * t
    );
  }

  if (hasHeadBridge && headX !== undefined && headY !== undefined) {
    const last = trail.points[trail.currentIndex];
    if (last) {
      const dx = headX - last.x;
      const dy = headY - last.y;
      const distSq = dx * dx + dy * dy;
      if (distSq > 0.25 && distSq <= maxDiscSq) {
        writeSegment(
          last.x,
          last.y,
          headX,
          headY,
          Math.max(0.6, baseWidth * widthScale),
          baseAlpha
        );
      }
    }
  }

  return idx;
}

/**
 * Shared Canvas/Skia geometry builder for {@link TrailComponent} ring buffers.
 * Writes segments into `out` reusing existing objects to avoid per-frame allocations
 * and returns the number of active segments written (`0..out.length`).
 * @public
 */
export function buildTrailRibbonGeometry(
  trail: TrailComponent,
  options: TrailRibbonGeometryOptions = {},
  out: TrailRibbonSegment[] = []
): number {
  if (trail.count < 2 || trail.maxLength <= 0 || trail.points.length === 0) {
    return 0;
  }

  const capacity = Math.min(trail.maxLength, trail.points.length);
  if (trail.currentIndex < 0 || trail.currentIndex >= capacity) {
    return 0;
  }

  const opacity = options.opacity ?? 1;
  if (opacity <= 0.01) {
    return 0;
  }

  const startIndex = (trail.currentIndex - trail.count + 1 + capacity * 2) % capacity;
  const maxDiscSq = trail.maxDiscontinuitySq ?? DEFAULT_MAX_DISCONTINUITY_SQ;
  const baseWidth = options.width ?? trail.width ?? DEFAULT_RIBBON_WIDTH;

  let hasHeadBridge = false;
  if (options.headX !== undefined && options.headY !== undefined) {
    const last = trail.points[trail.currentIndex];
    if (last) {
      const dx = options.headX - last.x;
      const dy = options.headY - last.y;
      const distSq = dx * dx + dy * dy;
      hasHeadBridge = distSq > 0.25 && distSq <= maxDiscSq;
    }
  }

  let count = appendPass(
    trail,
    capacity,
    startIndex,
    options.headX,
    options.headY,
    hasHeadBridge,
    maxDiscSq,
    baseWidth,
    1,
    opacity * 0.52,
    false,
    out,
    0
  );

  const includeCore = options.includeCorePass ?? (Boolean(trail.innerColor) || trail.hotBlend === true);
  if (includeCore) {
    count = appendPass(
      trail,
      capacity,
      startIndex,
      options.headX,
      options.headY,
      hasHeadBridge,
      maxDiscSq,
      baseWidth,
      0.45,
      opacity * 0.72,
      true,
      out,
      count
    );
  }

  return count;
}

/**
 * Iterates all visible `Transform + Trail` entities in `world` and yields normalized
 * ribbon options so Canvas and Skia world-effect drawers share identical entity filtering.
 * @public
 */
export function forEachVisibleTrailEntity(
  world: World<CoreComponentRegistry>,
  visitor: (
    trail: TrailComponent,
    drawOptions: { color?: string; width?: number; opacity: number; headX: number; headY: number }
  ) => void
): void {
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
    visitor(trail, {
      color: trail.color ?? render?.color,
      width: trail.width ?? defaultWidth,
      opacity,
      headX: transform.worldX ?? transform.x,
      headY: transform.worldY ?? transform.y,
    });
  }
}
