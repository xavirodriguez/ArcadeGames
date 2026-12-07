import { registerHitRunRenderers } from "../HitAndRunGame";
import {
  drawLanceroSpriteCanvas,
  drawSkiaLanceroSprite,
  LANCERO_SHAPE
} from "../../shared/sprites/LanceroSpriteVisuals";
import {
  drawHitRunWalkableFloor,
  drawHitRunWalkableFloorSkia
} from "../rendering/HitRunWalkableFloor";
import {
  drawHitRunSpriteShadows,
  drawHitRunSpriteShadowsSkia
} from "../rendering/HitRunSpriteShadows";

function createRenderer(type: "canvas" | "skia") {
  return {
    type,
    registerBackgroundEffect: jest.fn(),
    registerWorldEffect: jest.fn(),
    registerShape: jest.fn()
  };
}

describe("Hit & Run Lancero renderer registration", () => {
  it("registers the Canvas drawer for the Canvas backend and the Skia drawer for Skia", () => {
    const canvasRenderer = createRenderer("canvas");
    registerHitRunRenderers(canvasRenderer as never);
    expect(canvasRenderer.registerShape).toHaveBeenCalledWith(
      LANCERO_SHAPE,
      drawLanceroSpriteCanvas
    );

    const skiaRenderer = createRenderer("skia");
    registerHitRunRenderers(skiaRenderer as never);
    expect(skiaRenderer.registerShape).toHaveBeenCalledWith(
      LANCERO_SHAPE,
      drawSkiaLanceroSprite
    );
  });

  it("registers the walkable floor through the world-effect pass on both backends", () => {
    const canvasRenderer = createRenderer("canvas");
    registerHitRunRenderers(canvasRenderer as never);
    expect(canvasRenderer.registerWorldEffect).toHaveBeenCalledWith(
      "hit_run_walkable_floor",
      drawHitRunWalkableFloor
    );
    expect(canvasRenderer.registerWorldEffect).toHaveBeenCalledWith(
      "hit_run_sprite_shadows",
      drawHitRunSpriteShadows
    );

    const skiaRenderer = createRenderer("skia");
    registerHitRunRenderers(skiaRenderer as never);
    expect(skiaRenderer.registerWorldEffect).toHaveBeenCalledWith(
      "hit_run_walkable_floor",
      drawHitRunWalkableFloorSkia
    );
    expect(skiaRenderer.registerWorldEffect).toHaveBeenCalledWith(
      "hit_run_sprite_shadows",
      drawHitRunSpriteShadowsSkia
    );
  });

  it("fails loudly when the renderer lacks the world-effect pass (no silent floor loss)", () => {
    const legacyRenderer = {
      type: "canvas",
      registerBackgroundEffect: jest.fn(),
      registerShape: jest.fn()
    };
    expect(() => registerHitRunRenderers(legacyRenderer as never)).toThrow(
      /registerWorldEffect/
    );
  });
});
