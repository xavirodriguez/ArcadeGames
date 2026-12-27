import type { Theme } from "@arcadekernel/core";
import type { ThemeModule } from "../../presentation/types";
import {
  drawAsteroidsPlayerShip as canvasDrawAsteroidsPlayerShip,
  drawAsteroidsAsteroid as canvasDrawAsteroidsAsteroid,
  drawAsteroidsBullet as canvasDrawAsteroidsBullet,
  drawAsteroidsUfo as canvasDrawAsteroidsUfo
} from "../../rendering/AsteroidsCanvasVisuals";
import {
  drawSkiaAsteroidsPlayerShip as skiaDrawAsteroidsPlayerShip,
  drawSkiaAsteroidsAsteroid as skiaDrawAsteroidsAsteroid,
  drawSkiaAsteroidsBullet as skiaDrawAsteroidsBullet,
  drawSkiaAsteroidsUfo as skiaDrawAsteroidsUfo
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
    register("canvas", "ufo", canvasDrawAsteroidsUfo);

    register("skia", "player_ship", skiaDrawAsteroidsPlayerShip);
    register("skia", "asteroid", skiaDrawAsteroidsAsteroid);
    register("skia", "bullet", skiaDrawAsteroidsBullet);
    register("skia", "ufo", skiaDrawAsteroidsUfo);
  }
};
