import { EffectDrawer } from "@arcadekernel/core";
import { AsteroidsComponentRegistry } from "@arcadekernel/games";
import { createSkiaMissionHUD } from "../../shared/rendering/SharedMissionHUD";

/**
 * Overlay shape drawer for React Native Skia Mission HUD in Asteroids.
 * @public
 */
export const drawSkiaAsteroidsMissionHUD: EffectDrawer<any, AsteroidsComponentRegistry> = createSkiaMissionHUD();
