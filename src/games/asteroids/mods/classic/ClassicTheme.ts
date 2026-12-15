import type { Theme } from "@tiny-aster/core";
import type { ThemeModule } from "../../presentation/types";
import {
  drawAsteroidsPlayerShip as canvasDrawAsteroidsPlayerShip,
  drawAsteroidsAsteroid as canvasDrawAsteroidsAsteroid,
  drawAsteroidsBullet as canvasDrawAsteroidsBullet
} from "../../rendering/AsteroidsCanvasVisuals";
import {
  drawSkiaAsteroidsPlayerShip as skiaDrawAsteroidsPlayerShip,
  drawSkiaAsteroidsAsteroid as skiaDrawAsteroidsAsteroid,
  drawSkiaAsteroidsBullet as skiaDrawAsteroidsBullet
} from "../../rendering/AsteroidsSkiaVisuals";

/** Existing neon/procedural look; drawer implementations remain unchanged. */
export const classicTheme: ThemeModule = {
  id: "classic",
  displayName: "Classic",
  particleStyle: "neon",

  createTheme(baseTheme: Theme): Theme {
    return baseTheme;
  },

  registerDrawers(register) {
    register("canvas", "player_ship", canvasDrawAsteroidsPlayerShip);
    register("canvas", "asteroid", canvasDrawAsteroidsAsteroid);
    register("canvas", "bullet", canvasDrawAsteroidsBullet);

    register("skia", "player_ship", skiaDrawAsteroidsPlayerShip);
    register("skia", "asteroid", skiaDrawAsteroidsAsteroid);
    register("skia", "bullet", skiaDrawAsteroidsBullet);
  }
};
