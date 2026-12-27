import type { ShapeDrawer, EffectDrawer } from "@arcadekernel/core";
import type { SkCanvas } from "@shopify/react-native-skia";
import type { FlappyBirdComponentRegistry } from "../types/FlappyBirdTypes";
import type { ThemeModuleDescriptor } from "../../shared/presentation/AestheticModules";
import { OFFICE_PAPER_THEME_ID } from "../theme/FlappyThemeShared";

/** Stable theme identifiers for Flappy Bird presentation. */
export type FlappyThemeId = "neon" | typeof OFFICE_PAPER_THEME_ID;

/** Presentation-only contract: drawers and background effects. No gameplay systems. */
export interface FlappyThemeModule extends ThemeModuleDescriptor {
  readonly id: FlappyThemeId;
  readonly canvas: {
    drawBird: ShapeDrawer<CanvasRenderingContext2D, FlappyBirdComponentRegistry>;
    drawPipe: ShapeDrawer<CanvasRenderingContext2D, FlappyBirdComponentRegistry>;
    drawGround: ShapeDrawer<CanvasRenderingContext2D, FlappyBirdComponentRegistry>;
    screenBackground: EffectDrawer<CanvasRenderingContext2D, FlappyBirdComponentRegistry>;
    viewportBackground: EffectDrawer<CanvasRenderingContext2D, FlappyBirdComponentRegistry>;
  };
  readonly skia: {
    drawBird: ShapeDrawer<SkCanvas, FlappyBirdComponentRegistry>;
    drawPipe: ShapeDrawer<SkCanvas, FlappyBirdComponentRegistry>;
    drawGround: ShapeDrawer<SkCanvas, FlappyBirdComponentRegistry>;
    screenBackground: EffectDrawer<SkCanvas, FlappyBirdComponentRegistry>;
    viewportBackground: EffectDrawer<SkCanvas, FlappyBirdComponentRegistry>;
  };
}
