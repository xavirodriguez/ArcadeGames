/**
 * Registro de drawers/efectos de Space Invaders sobre un Renderer (presentación).
 *
 * Extraído de `SpaceInvadersGame.initializeRenderer` en el Paso 2.3: la clase
 * de simulación (paquete `@arcadekernel/games`) no importa rendering; este hook
 * lo registra la subclase cliente vía el recurso `SpaceInvadersRendererHook`.
 */
import { RendererUtils, type World, type Renderer } from "@arcadekernel/core";
import type { SpaceInvadersComponentRegistry, SpaceInvadersEventRegistry } from "@arcadekernel/games";
import type { SpaceInvadersThemeModuleLike } from "@arcadekernel/games";
import * as SharedVFX from "../../shared/rendering/SharedVFX";

export async function registerSpaceInvadersRenderer(
  renderer: Renderer<SpaceInvadersComponentRegistry>,
  world: World<SpaceInvadersComponentRegistry, SpaceInvadersEventRegistry>
): Promise<void> {
  // Read already-resolved resources (set in onRegisterSystems) instead of re-resolving.
  const activeThemeModule = world.getResource<SpaceInvadersThemeModuleLike>("SpaceInvadersThemeModule");

  // Preload theme-specific assets (sprite sheets, etc.) before registering drawers.
  await activeThemeModule?.preload?.();

  RendererUtils.registerAssets(renderer, {
    canvas: (r) => {
      const {
        drawSpaceInvadersPlayer,
        drawSpaceInvadersInvader,
        drawSpaceInvadersBoss,
        drawSpaceInvadersBullet,
        drawSpaceInvadersShield,
        drawSpaceInvadersParticle
      } = require("./SpaceInvadersCanvasVisuals");
      r.registerShape("player_ship", drawSpaceInvadersPlayer);
      r.registerShape("invader", drawSpaceInvadersInvader);
      r.registerShape("boss", drawSpaceInvadersBoss);
      r.registerShape("player_bullet", drawSpaceInvadersBullet);
      r.registerShape("enemy_bullet", drawSpaceInvadersBullet); // Reuse bullet drawer
      r.registerShape("shield_block", drawSpaceInvadersShield);
      r.registerShape("particle", drawSpaceInvadersParticle);

      const { drawExplosionBackgroundEffect } = require("./SpaceInvadersCanvasVisuals");
      r.registerBackgroundEffect("explosion_vfx", drawExplosionBackgroundEffect);

      activeThemeModule?.registerDrawers?.((backend, shape, drawer) => {
        if (backend === "canvas") {
          r.registerShape(shape, drawer);
        }
      });
      activeThemeModule?.registerBackgroundEffects?.((backend, name, effect) => {
        if (backend === "canvas") {
          r.registerBackgroundEffect(name, effect);
        }
      });
    },
    skia: (r) => {
      const {
        drawSkiaSpaceInvadersPlayer,
        drawSkiaSpaceInvadersInvader,
        drawSkiaSpaceInvadersBoss,
        drawSkiaSpaceInvadersBullet,
        drawSkiaSpaceInvadersShield,
        drawSkiaSpaceInvadersParticle,
        drawSkiaExplosionBackgroundEffect
      } = require("./SpaceInvadersSkiaVisuals");
      r.registerShape("player_ship", drawSkiaSpaceInvadersPlayer);
      r.registerShape("invader", drawSkiaSpaceInvadersInvader);
      r.registerShape("boss", drawSkiaSpaceInvadersBoss);
      r.registerShape("player_bullet", drawSkiaSpaceInvadersBullet);
      r.registerShape("enemy_bullet", drawSkiaSpaceInvadersBullet);
      r.registerShape("shield_block", drawSkiaSpaceInvadersShield);
      r.registerShape("particle", drawSkiaSpaceInvadersParticle);
      r.registerBackgroundEffect("explosion_vfx", drawSkiaExplosionBackgroundEffect);

      activeThemeModule?.registerDrawers?.((backend, shape, drawer) => {
        if (backend === "skia") {
          r.registerShape(shape, drawer);
        }
      });
      activeThemeModule?.registerBackgroundEffects?.((backend, name, effect) => {
        if (backend === "skia") {
          r.registerBackgroundEffect(name, effect);
        }
      });
    }
  });

  SharedVFX.registerSharedVFX(renderer);
}
