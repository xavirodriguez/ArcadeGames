// GENERATED FILE - DO NOT EDIT DIRECTLY.
// Regenerate with: pnpm run sprites:build -- --sheet=shmup_bg_stage1_parallax
import type { SpriteImageSource, SpriteSheetDefinition } from "@arcadekernel/core";

function loadGeneratedImageSource(): SpriteImageSource {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("../../../../../assets/sprites/generated/shmup/shmup_bg_stage1_parallax.atlas.png");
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

export const SHMUP_BG_STAGE1_PARALLAX_SPRITE_SHEET: SpriteSheetDefinition = {
  "id": "shmup_bg_stage1_parallax",
  "assetPath": "assets/sprites/generated/shmup/shmup_bg_stage1_parallax.atlas.png",
  "imageSource": loadGeneratedImageSource(),
  "frameWidth": 256,
  "frameHeight": 256,
  "sourceMode": "frames",
  "anchor": {
    "x": 0.5,
    "y": 0.5
  },
  "animations": {
    "mountains": {
      "name": "mountains",
      "frames": [
        {
          "x": 0,
          "y": 0,
          "w": 256,
          "h": 256
        }
      ],
      "frameDuration": 1,
      "loop": true
    },
    "clouds": {
      "name": "clouds",
      "frames": [
        {
          "x": 256,
          "y": 0,
          "w": 256,
          "h": 256
        }
      ],
      "frameDuration": 1,
      "loop": true
    }
  }
};
