// GENERATED FILE - DO NOT EDIT DIRECTLY.
// Regenerate with: pnpm run sprites:build -- --sheet=flappybird_ground
import type { SpriteImageSource, SpriteSheetDefinition } from "@arcadekernel/core";

function loadGeneratedImageSource(): SpriteImageSource {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("../../../../../assets/sprites/generated/flappybird/flappybird_ground.atlas.png");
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

export const FLAPPYBIRD_GROUND_SPRITE_SHEET: SpriteSheetDefinition = {
  "id": "flappybird_ground",
  "assetPath": "assets/sprites/generated/flappybird/flappybird_ground.atlas.png",
  "imageSource": loadGeneratedImageSource(),
  "frameWidth": 800,
  "frameHeight": 120,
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
          "w": 800,
          "h": 120
        }
      ],
      "frameDuration": 0.1,
      "loop": true
    }
  }
};
