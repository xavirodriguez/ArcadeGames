/**
 * Registro de efectos de presentación de Asteroids sobre un Renderer.
 *
 * Vive en la capa de presentación (rendering/) a propósito: `AsteroidsGame`
 * (simulación) lo carga perezosamente solo en `initializeRenderer`, de modo que
 * el grafo de imports de la simulación no arrastra SharedVFX ni los visuals
 * Canvas/Skia al servidor headless (Fase 2.2). Mismo patrón que
 * GeometryWarsGame / SpaceInvadersGame.
 */
import { Renderer, RendererUtils, type RenderContext } from "@tiny-aster/core";
import type { AsteroidsComponentRegistry } from "../types/AsteroidRegistry";
import type { ThemeModule } from "../presentation/types";
import { initializeAsteroidsRenderer } from "./AsteroidsRendererManager";
import * as SharedVFX from "../../shared/rendering/SharedVFX";

export function registerAsteroidsRendererEffects(
  renderer: Renderer<AsteroidsComponentRegistry, RenderContext>,
  themeModule?: ThemeModule,
): void {
  initializeAsteroidsRenderer(renderer, themeModule);
  SharedVFX.registerSharedVFX(renderer);

  // Asteroids visual identity is cosmic / neon (SharedVFX layers below).
  // Sumi-e belongs to Hit & Run — do not register ink-wash here.

  if (renderer.type === "canvas") {
    renderer.registerBackgroundEffect("diffuse_milky_way", SharedVFX.DiffuseMilkyWayBackgroundEffect);
    renderer.registerBackgroundEffect("drifting_nebula", SharedVFX.DriftingNebulaBackgroundEffect);
    renderer.registerBackgroundEffect("starfield", SharedVFX.ScrollingStarfieldEffect);
    renderer.registerBackgroundEffect("distant_space_station", SharedVFX.DistantSpaceStationBackgroundEffect);
    renderer.registerBackgroundEffect("distant_asteroid_belt", SharedVFX.DistantAsteroidBeltBackgroundEffect);
    renderer.registerBackgroundEffect("ringing_planet", SharedVFX.RingingPlanetBackgroundEffect);
  } else if (renderer.type === "skia") {
    RendererUtils.registerAssets(renderer, {
      skia: (r) => {
        r.registerBackgroundEffect("diffuse_milky_way", SharedVFX.SkiaDiffuseMilkyWayBackgroundEffect);
        r.registerBackgroundEffect("drifting_nebula", SharedVFX.SkiaDriftingNebulaBackgroundEffect);
        r.registerBackgroundEffect("starfield", SharedVFX.SkiaScrollingStarfieldEffect);
        r.registerBackgroundEffect("distant_space_station", SharedVFX.SkiaDistantSpaceStationBackgroundEffect);
        r.registerBackgroundEffect("distant_asteroid_belt", SharedVFX.SkiaDistantAsteroidBeltBackgroundEffect);
        r.registerBackgroundEffect("ringing_planet", SharedVFX.SkiaRingingPlanetBackgroundEffect);
      }
    });
  }
}
