import type { ComponentRegistry } from "../ecs/Component";
import type { World } from "../ecs/World";
import { buildRenderPlan, type RenderCameraState } from "./RendererUtils";

/**
 * Snapshot representing rendering state for a given tick.
 *
 * @public
 */
export interface RenderSnapshot {
  /** Target tick index. */
  tick: number;
  /** Array of visible entity IDs. */
  entities: number[];
}

/**
 * Immutable per-entity visual state extracted for decoupled renderers or DOM/Canvas bridges.
 * @public
 */
export interface VisualRenderEntitySnapshot<TExtra = Record<string, unknown>> {
  readonly entity: number;
  readonly x: number;
  readonly y: number;
  readonly rotation: number;
  readonly scaleX: number;
  readonly scaleY: number;
  readonly shape?: string;
  readonly color: string;
  readonly size: number;
  readonly opacity: number;
  readonly order: number;
  readonly depthSort: boolean;
  readonly hitFlashFrames: number;
  readonly ignoreCamera: boolean;
  readonly extra?: TExtra;
}

/**
 * Complete frame-level visual snapshot decoupled from live ECS World queries.
 * @public
 */
export interface VisualRenderSnapshot<TExtra = Record<string, unknown>> {
  readonly tick: number;
  readonly viewportWidth: number;
  readonly viewportHeight: number;
  readonly camera: RenderCameraState | null;
  readonly entities: readonly VisualRenderEntitySnapshot<TExtra>[];
}

/**
 * Extracts a deterministic {@link VisualRenderSnapshot} from a `World` using {@link buildRenderPlan}.
 *
 * @param world - ECS world to snapshot for presentation.
 * @param mapExtra - Optional mapper attaching game-specific visual metadata per entity.
 * @public
 */
export function extractVisualRenderSnapshot<
  TRegistry extends ComponentRegistry,
  TExtra = Record<string, unknown>
>(
  world: World<TRegistry>,
  mapExtra?: (world: World<TRegistry>, entity: number) => TExtra | undefined
): VisualRenderSnapshot<TExtra> {
  const plan = buildRenderPlan(world);
  const entities: VisualRenderEntitySnapshot<TExtra>[] = new Array(plan.entries.length);

  for (let i = 0; i < plan.entries.length; i++) {
    const entry = plan.entries[i];
    const t = entry.transform;
    const r = entry.render;
    entities[i] = {
      entity: entry.entity,
      x: t.worldX ?? t.x,
      y: t.worldY ?? t.y,
      rotation: t.worldRotation ?? t.rotation,
      scaleX: t.worldScaleX ?? t.scaleX,
      scaleY: t.worldScaleY ?? t.scaleY,
      shape: r.shape,
      color: r.color ?? "white",
      size: r.size ?? 0,
      opacity: r.opacity ?? 1,
      order: entry.order,
      depthSort: entry.depthSort,
      hitFlashFrames: r.hitFlashFrames ?? 0,
      ignoreCamera: r.ignoreCamera ?? false,
      ...(mapExtra ? { extra: mapExtra(world, entry.entity) } : {}),
    };
  }

  return {
    tick: world.tick,
    viewportWidth: plan.viewportWidth,
    viewportHeight: plan.viewportHeight,
    camera: plan.mainCamera,
    entities,
  };
}
