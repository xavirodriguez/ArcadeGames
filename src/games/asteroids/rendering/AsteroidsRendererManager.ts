import {
  ShapeDrawer,
  EffectDrawer,
  Renderer,
  RendererUtils
} from "@tiny-aster/core";
import { AsteroidsComponentRegistry } from "../types/AsteroidRegistry";
import {
  drawAsteroidsPlayerShip as canvasDrawAsteroidsPlayerShip,
  drawAsteroidsAsteroid as canvasDrawAsteroidsAsteroid,
  drawAsteroidsBullet as canvasDrawAsteroidsBullet
} from "./AsteroidsCanvasVisuals";
import {
  drawSkiaAsteroidsPlayerShip as skiaDrawAsteroidsPlayerShip,
  drawSkiaAsteroidsAsteroid as skiaDrawAsteroidsAsteroid,
  drawSkiaAsteroidsBullet as skiaDrawAsteroidsBullet
} from "./AsteroidsSkiaVisuals";
import type { ThemeModule } from "../presentation/types";

interface BackendShapeDefaults<TContext> {
  player_ship: ShapeDrawer<TContext, AsteroidsComponentRegistry>;
  asteroid: ShapeDrawer<TContext, AsteroidsComponentRegistry>;
  bullet: ShapeDrawer<TContext, AsteroidsComponentRegistry>;
}

function registerBackendAssets<TContext>(
  targetBackend: "canvas" | "skia",
  r: {
    registerShape: (name: string, drawer: ShapeDrawer<TContext, AsteroidsComponentRegistry>) => void;
    registerBackgroundEffect: (name: string, effect: EffectDrawer<TContext, AsteroidsComponentRegistry>) => void;
  },
  defaults: BackendShapeDefaults<TContext>,
  themeModule?: ThemeModule,
  customDrawers?: Record<string, ShapeDrawer<TContext, AsteroidsComponentRegistry>>
): void {
  if (themeModule) {
    themeModule.registerDrawers((b, shape, drawer) => {
      if (b === targetBackend) {
        r.registerShape(shape, drawer);
      }
    });
    themeModule.registerBackgroundEffects?.((b, name, effect) => {
      if (b === targetBackend) r.registerBackgroundEffect(name, effect);
    });
    themeModule.registerHud?.((b, name, effect) => {
      if (b === targetBackend) r.registerBackgroundEffect(name, effect);
    });
  } else {
    for (const [shapeKey, drawer] of Object.entries(defaults)) {
      r.registerShape(shapeKey, drawer);
    }
  }

  for (const [key, drawer] of Object.entries(customDrawers ?? {})) {
    r.registerShape(key, drawer);
  }
}

/**
 * Registers Asteroids shape drawers and HUD for Canvas + Skia.
 * When a visual mod is provided, its drawers take precedence over the
 * classic defaults; HUD notifications live in DOM (HudAlertRail).
 *
 * @public
 */
export const initializeAsteroidsRenderer = (
  renderer: Renderer<AsteroidsComponentRegistry, any>,
  themeModule?: ThemeModule,
  customDrawers?: Record<string, ShapeDrawer<any, AsteroidsComponentRegistry>>
) => {
  RendererUtils.registerAssets(renderer, {
    canvas: (r) =>
      registerBackendAssets(
        "canvas",
        r,
        {
          player_ship: canvasDrawAsteroidsPlayerShip,
          asteroid: canvasDrawAsteroidsAsteroid,
          bullet: canvasDrawAsteroidsBullet,
        },
        themeModule,
        customDrawers
      ),
    skia: (r) =>
      registerBackendAssets(
        "skia",
        r,
        {
          player_ship: skiaDrawAsteroidsPlayerShip,
          asteroid: skiaDrawAsteroidsAsteroid,
          bullet: skiaDrawAsteroidsBullet,
        },
        themeModule,
        customDrawers
      ),
  });
};
