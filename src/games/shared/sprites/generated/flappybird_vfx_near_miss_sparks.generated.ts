// GENERATED FILE - DO NOT EDIT DIRECTLY.
// Regenerate with: pnpm run sprites:build -- --sheet=flappybird_vfx_near_miss_sparks
import type { SpriteImageSource, SpriteSheetDefinition } from "@arcadekernel/core";

function loadGeneratedImageSource(): SpriteImageSource {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("../../../../../assets/sprites/generated/flappybird/flappybird_vfx_near_miss_sparks.atlas.png");
  } catch (error: unknown) {
    if (
      error instanceof SyntaxError ||
      (typeof error === "object" && error !== null && "name" in error && error.name === "SyntaxError")
    ) {
      return null;
    }
    throw error;
  }
}

export const FLAPPYBIRD_VFX_NEAR_MISS_SPARKS_SPRITE_SHEET: SpriteSheetDefinition = {
  "id": "flappybird_vfx_near_miss_sparks",
  "assetPath": "assets/sprites/generated/flappybird/flappybird_vfx_near_miss_sparks.atlas.png",
  "imageSource": loadGeneratedImageSource(),
  "frameWidth": 32,
  "frameHeight": 32,
  "sourceMode": "frames",
  "anchor": {
    "x": 0.5,
    "y": 0.5
  },
  "animations": {
    "default": {
      "name": "default",
      "frames": [
        {
          "x": 0,
          "y": 0,
          "w": 32,
          "h": 32
        }
      ],
      "frameDuration": 0.1,
      "loop": true
    }
  }
};
