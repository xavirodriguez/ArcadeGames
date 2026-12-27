// GENERATED FILE - DO NOT EDIT DIRECTLY.
// Regenerate with: pnpm run sprites:build -- --sheet=flappybird_bg_nebula_set
import type { SpriteImageSource, SpriteSheetDefinition } from "@arcadekernel/core";

function loadGeneratedImageSource(): SpriteImageSource {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("../../../../../assets/sprites/generated/flappybird/flappybird_bg_nebula_set.atlas.png");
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

export const FLAPPYBIRD_BG_NEBULA_SET_SPRITE_SHEET: SpriteSheetDefinition = {
  "id": "flappybird_bg_nebula_set",
  "assetPath": "assets/sprites/generated/flappybird/flappybird_bg_nebula_set.atlas.png",
  "imageSource": loadGeneratedImageSource(),
  "frameWidth": 256,
  "frameHeight": 256,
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
          "w": 256,
          "h": 256
        }
      ],
      "frameDuration": 0.1,
      "loop": true
    }
  }
};
