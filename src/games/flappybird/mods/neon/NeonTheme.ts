import type { FlappyThemeModule } from "../types";
import {
  drawFlappyBird,
  drawFlappyPipe,
  drawFlappyGround,
  scrollingScreenBackgroundEffect,
  scrollingViewportBackgroundEffect
} from "../../rendering/FlappyBirdCanvasVisuals";
import {
  drawSkiaFlappyBird,
  drawSkiaFlappyPipe,
  drawSkiaFlappyGround,
  scrollingSkiaScreenBackgroundEffect,
  scrollingSkiaViewportBackgroundEffect
} from "../../rendering/FlappyBirdSkiaVisuals";

/**
 * Default neon / cosmic aesthetic for Flappy Bird. Presentation only.
 */
export const neonThemeModule: FlappyThemeModule = {
  id: "neon",
  displayName: "Neon",
  canvas: {
    drawBird: drawFlappyBird,
    drawPipe: drawFlappyPipe,
    drawGround: drawFlappyGround,
    screenBackground: scrollingScreenBackgroundEffect,
    viewportBackground: scrollingViewportBackgroundEffect
  },
  skia: {
    drawBird: drawSkiaFlappyBird,
    drawPipe: drawSkiaFlappyPipe,
    drawGround: drawSkiaFlappyGround,
    screenBackground: scrollingSkiaScreenBackgroundEffect,
    viewportBackground: scrollingSkiaViewportBackgroundEffect
  }
};
