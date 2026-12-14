import type { ShapeDrawer, EffectDrawer, RenderContext } from "@tiny-aster/core";
import type { FlappyBirdComponentRegistry } from "../types/FlappyBirdTypes";

/** @deprecated Compatibility shape; use FlappyThemeModule.canvas for new consumers. */
export interface FlappyCanvasDrawers {
  drawBird: ShapeDrawer<CanvasRenderingContext2D, FlappyBirdComponentRegistry>;
  drawPipe: ShapeDrawer<CanvasRenderingContext2D, FlappyBirdComponentRegistry>;
  drawGround: ShapeDrawer<CanvasRenderingContext2D, FlappyBirdComponentRegistry>;
  scrollingBackground: EffectDrawer<CanvasRenderingContext2D, FlappyBirdComponentRegistry>;
}

/** @deprecated Compatibility shape; use FlappyThemeModule.skia for new consumers. */
export interface FlappySkiaDrawers {
  drawBird: ShapeDrawer<RenderContext, FlappyBirdComponentRegistry>;
  drawPipe: ShapeDrawer<RenderContext, FlappyBirdComponentRegistry>;
  drawGround: ShapeDrawer<RenderContext, FlappyBirdComponentRegistry>;
  scrollingBackground: EffectDrawer<RenderContext, FlappyBirdComponentRegistry>;
}
