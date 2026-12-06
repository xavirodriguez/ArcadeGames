import { World, Entity, RenderComponent } from "@tiny-aster/core";
import type { SpaceInvadersComponentRegistry } from "../types/SpaceInvadersTypes";
import { colors } from "../../../theme/colors";
import { Skia } from "../../shared/rendering/SkiaContext";
import { preloadSpriteSheetCanvas } from "../../shared/sprites/SpriteDrawer";

/**
 * Safely extracts the RenderComponent for an entity if React Native Skia is available.
 */
export function safeGetRenderComponent(
  world: World,
  entity: Entity
): RenderComponent | null {
  if (!Skia) return null;
  return (world.getComponent(entity, "Render") as RenderComponent | undefined) ?? null;
}

/** Reads an entity's visible RenderComponent, returning null while unusable. */
export function readVisibleRender(
  world: World<SpaceInvadersComponentRegistry>,
  entity: number
): RenderComponent | null {
  const render = world.getComponent(entity, "Render");
  if (!render || !render.visible) return null;
  return render;
}

/**
 * Creates an idempotent Canvas sprite preload kicker for a single sprite sheet.
 * The shared drawer also retries on cache miss, so one attempt per session is enough.
 */
export function createCanvasPreloadKicker(spriteId: string): () => void {
  let started = false;
  return () => {
    if (started || typeof Image === "undefined") return;
    started = true;
    preloadSpriteSheetCanvas(spriteId).catch(() => {
      started = false;
    });
  };
}

/**
 * Calculates hit flash presentation properties (color, opacity, size) given drawer defaults.
 */
export function getRenderFlash(
  render: RenderComponent,
  defaultColor: string,
  defaultSize: number
): { color: string; opacity: number; size: number } {
  let colorStr = render.color || defaultColor;
  let opacity = render.opacity ?? 1.0;
  if (render.hitFlashFrames && render.hitFlashFrames > 0) {
    if ((render.hitFlashFrames >> 1) % 2 === 0) opacity = 0.3;
    colorStr = colors.white;
  }
  return { color: colorStr, opacity, size: render.size || defaultSize };
}
