import type { SpaceInvadersThemeModule } from "../types";
import { SystemPhase } from "@arcadekernel/core";
import type { EffectDrawer } from "@arcadekernel/core";
import { preloadAllSpriteSheets } from "../../../shared/sprites";
import { registerNauticalChartCanvasEffects, registerNauticalChartSkiaEffects } from "./rendering/registerNauticalChartEffects";
import { drawSeaDragonSpriteCanvas, drawSkiaSeaDragonSprite, SEA_DRAGON_SHAPE } from "../../rendering/SeaDragonVisuals";
import {
  drawGhostGalleonSpriteCanvas,
  drawSkiaGhostGalleonSprite,
  GHOST_GALLEON_SHAPE
} from "../../rendering/GhostGalleonVisuals";
import { NauticalSpriteAnimationSystem } from "./NauticalSpriteAnimationSystem";

/** Aquí hay dragones presentation module: parchment chart, nautical HUD and sprite drawers. */
export const nauticalTheme: SpaceInvadersThemeModule = {
  id: "nautical",
  displayName: "Aquí hay dragones (Nautical Chart)",

  registerBackgroundEffects(register) {
    registerNauticalChartCanvasEffects({
      registerBackgroundEffect: (name, effect) => register("canvas", name, effect as EffectDrawer)
    });
    registerNauticalChartSkiaEffects({
      registerBackgroundEffect: (name, effect) => register("skia", name, effect as EffectDrawer)
    });
  },

  registerDrawers(register) {
    void preloadAllSpriteSheets(["sea_dragon", "ghost_galleon"]);
    register("canvas", SEA_DRAGON_SHAPE, drawSeaDragonSpriteCanvas);
    register("skia", SEA_DRAGON_SHAPE, drawSkiaSeaDragonSprite);
    register("canvas", GHOST_GALLEON_SHAPE, drawGhostGalleonSpriteCanvas);
    register("skia", GHOST_GALLEON_SHAPE, drawSkiaGhostGalleonSprite);
    register("canvas", "ufo", drawGhostGalleonSpriteCanvas);
    register("skia", "ufo", drawSkiaGhostGalleonSprite);
  },

  registerPresentationSystems(world) {
    world.addSystem(new NauticalSpriteAnimationSystem(), { phase: SystemPhase.Presentation, group: "presentation" });
  },

  async preload() {
    await preloadAllSpriteSheets(["sea_dragon", "ghost_galleon"]);
  }
};
