/**
 * Walkable floor as WORLD geometry for Hit & Run.
 *
 * Registered through the renderer's world-effect pass (registerWorldEffect),
 * which applies the exact camera transform (position, zoom, VisualOffset) used
 * for entities BEFORE invoking these drawers. The floor band therefore stays
 * aligned with character feet during camera scroll and screen shake, on both
 * Canvas and Skia. The band bounds come from the resolved BeltMovementConfig
 * (level-authored walkableDepth), never from screen-space percentages.
 */
import type {
  EffectDrawer,
  CoreComponentRegistry,
  RenderContext
} from "@tiny-aster/core";
import {
  getHitRunTheme,
  hasActiveHitRunPresentationSession
} from "./theme/HitRunPresentationSession";
import { resolveMainCamera } from "./HitRunBackdropCanvas";
import { resolveActiveHitRunSkiaCanvas } from "./HitRunBackdropSkia";
import {
  BELT_MOVEMENT_CONFIG_RESOURCE,
  DEFAULT_BELT_MOVEMENT_CONFIG,
  type BeltMovementConfig
} from "../belt/BeltMovementTypes";

/**
 * Horizontal overdraw margin in world pixels so camera VisualOffset (screen
 * shake) never exposes a bare edge at the viewport sides.
 */
const FLOOR_OVERDRAW_MARGIN = 64;

interface FloorBounds {
  worldLeft: number;
  worldRight: number;
  depthMin: number;
  depthMax: number;
}

function resolveFloorBounds(world: {
  query: (t: string) => readonly number[];
  getComponent: (e: number, t: string) => unknown;
  getResource: <T>(key: string) => T | undefined;
}): FloorBounds {
  const movement =
    world.getResource<BeltMovementConfig>(BELT_MOVEMENT_CONFIG_RESOURCE) ??
    DEFAULT_BELT_MOVEMENT_CONFIG;
  const gameConfig = world.getResource<{ viewportWidth?: number }>("GameConfig");
  const viewportWidth = gameConfig?.viewportWidth ?? 800;
  const camera = resolveMainCamera(world);
  const camX = camera?.x ?? 0;
  const zoom = camera?.zoom && camera.zoom > 0 ? camera.zoom : 1;
  const visibleWorldWidth = viewportWidth / zoom;
  return {
    worldLeft: camX - FLOOR_OVERDRAW_MARGIN,
    worldRight: camX + visibleWorldWidth + FLOOR_OVERDRAW_MARGIN,
    depthMin: movement.depthMin,
    depthMax: movement.depthMax
  };
}

export const drawHitRunWalkableFloor: EffectDrawer<
  CanvasRenderingContext2D,
  CoreComponentRegistry
> = {
  draw(ctx, world) {
    if (!hasActiveHitRunPresentationSession(world)) return;
    const bounds = resolveFloorBounds(world);
    const theme = getHitRunTheme(world);
    theme.renderWalkableFloor(ctx, bounds.worldLeft, bounds.worldRight, {
      min: bounds.depthMin,
      max: bounds.depthMax
    });
  }
};

export const drawHitRunWalkableFloorSkia: EffectDrawer<RenderContext, CoreComponentRegistry> = {
  draw(context, world) {
    const canvas = resolveActiveHitRunSkiaCanvas(context, world);
    if (!canvas) return;
    const bounds = resolveFloorBounds(world);
    const theme = getHitRunTheme(world);
    theme.renderWalkableFloorSkia(canvas, bounds.worldLeft, bounds.worldRight, {
      min: bounds.depthMin,
      max: bounds.depthMax
    });
  }
};