import {
  System,
  World,
  type CoreComponentRegistry
} from "@arcadekernel/core";
import type { BeltElevationComponent } from "../belt/BeltElevationComponent";

const LAND_SQUASH_WINDOW_SECONDS = 0.15;
const LAND_SQUASH_STRENGTH = 0.22;
const HIT_FLASH_DIM_OPACITY = 0.35;

/**
 * Presentation-phase bridge for belt-scroll entities rendered via `"sprite"`.
 * Projects BeltElevation.z and landing squash onto VisualOffset (consumed by both
 * CanvasRenderer and SkiaRenderer) and pulses opacity during hitFlashFrames.
 */
export class HitRunBeltSpriteVisualSystem extends System<CoreComponentRegistry> {
  public update(world: World<CoreComponentRegistry>, _deltaTime: number): void {
    const entities = world.query("Sprite", "Transform", "Render");

    for (let i = 0; i < entities.length; i++) {
      const entity = entities[i];
      const render = world.getComponent(entity, "Render");
      if (!render || render.shape !== "sprite" || !render.visible) continue;

      const elevation = world.getComponent(entity, "BeltElevation") as
        | BeltElevationComponent
        | undefined;
      const z = Math.max(0, elevation?.z ?? 0);
      const offsetY = -z;

      const landTimer = elevation?.landTimer ?? 0;
      const squashRatio =
        landTimer > 0
          ? Math.min(1, landTimer / LAND_SQUASH_WINDOW_SECONDS) * LAND_SQUASH_STRENGTH
          : 0;
      const juiceScaleX = 1 + squashRatio;
      const juiceScaleY = 1 - squashRatio * 0.85;

      if (!world.hasComponent(entity, "VisualOffset")) {
        world.getCommandBuffer().addComponent(entity, {
          type: "VisualOffset",
          offsetX: 0,
          offsetY,
          scaleX: 1,
          scaleY: 1,
          juiceScaleX,
          juiceScaleY
        });
      } else {
        const offset = world.getMutableComponent(entity, "VisualOffset");
        if (offset) {
          offset.offsetY = offsetY;
          if (!world.hasComponent(entity, "Juice")) {
            offset.juiceScaleX = juiceScaleX;
            offset.juiceScaleY = juiceScaleY;
          }
        }
      }

      const hitFlash = render.hitFlashFrames ?? 0;
      if (hitFlash > 0) {
        const mutableRender = world.getMutableComponent(entity, "Render");
        if (mutableRender) {
          mutableRender.opacity = (hitFlash >> 1) % 2 === 0 ? HIT_FLASH_DIM_OPACITY : 1;
        }
      } else if (
        render.opacity === HIT_FLASH_DIM_OPACITY &&
        !world.hasComponent(entity, "Dead") &&
        !world.hasComponent(entity, "EnemyDeathState")
      ) {
        const mutableRender = world.getMutableComponent(entity, "Render");
        if (mutableRender) {
          mutableRender.opacity = 1;
        }
      }
    }
  }
}
