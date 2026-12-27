// GENERATED FILE - DO NOT EDIT DIRECTLY.
// Regenerate with: pnpm run sprites:build -- --sheet=shmup_vfx_explosions
import type { SpriteImageSource, SpriteSheetDefinition } from "@arcadekernel/core";

function loadGeneratedImageSource(): SpriteImageSource {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("../../../../../assets/sprites/generated/shmup/shmup_vfx_explosions.atlas.png");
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

export const SHMUP_VFX_EXPLOSIONS_SPRITE_SHEET: SpriteSheetDefinition = {
  "id": "shmup_vfx_explosions",
  "assetPath": "assets/sprites/generated/shmup/shmup_vfx_explosions.atlas.png",
  "imageSource": loadGeneratedImageSource(),
  "frameWidth": 64,
  "frameHeight": 64,
  "sourceMode": "frames",
  "anchor": {
    "x": 0.5,
    "y": 0.5
  },
  "animations": {
    "burst": {
      "name": "burst",
      "frames": [
        {
          "x": 0,
          "y": 0,
          "w": 64,
          "h": 64
        },
        {
          "x": 64,
          "y": 0,
          "w": 64,
          "h": 64
        },
        {
          "x": 128,
          "y": 0,
          "w": 64,
          "h": 64
        },
        {
          "x": 192,
          "y": 0,
          "w": 64,
          "h": 64
        }
      ],
      "frameDuration": 0.08,
      "loop": true
    },
    "bomb_flash": {
      "name": "bomb_flash",
      "frames": [
        {
          "x": 0,
          "y": 64,
          "w": 64,
          "h": 64
        },
        {
          "x": 64,
          "y": 64,
          "w": 64,
          "h": 64
        },
        {
          "x": 128,
          "y": 64,
          "w": 64,
          "h": 64
        },
        {
          "x": 192,
          "y": 64,
          "w": 64,
          "h": 64
        }
      ],
      "frameDuration": 0.08,
      "loop": true
    }
  }
};
