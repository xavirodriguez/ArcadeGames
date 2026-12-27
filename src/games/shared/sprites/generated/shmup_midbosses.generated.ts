// GENERATED FILE - DO NOT EDIT DIRECTLY.
// Regenerate with: pnpm run sprites:build -- --sheet=shmup_midbosses
import type { SpriteImageSource, SpriteSheetDefinition } from "@arcadekernel/core";

function loadGeneratedImageSource(): SpriteImageSource {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("../../../../../assets/sprites/generated/shmup/shmup_midbosses.atlas.png");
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

export const SHMUP_MIDBOSSES_SPRITE_SHEET: SpriteSheetDefinition = {
  "id": "shmup_midbosses",
  "assetPath": "assets/sprites/generated/shmup/shmup_midbosses.atlas.png",
  "imageSource": loadGeneratedImageSource(),
  "frameWidth": 128,
  "frameHeight": 128,
  "sourceMode": "frames",
  "anchor": {
    "x": 0.5,
    "y": 0.5
  },
  "animations": {
    "idle": {
      "name": "idle",
      "frames": [
        {
          "x": 0,
          "y": 0,
          "w": 128,
          "h": 128
        },
        {
          "x": 128,
          "y": 0,
          "w": 128,
          "h": 128
        }
      ],
      "frameDuration": 0.15,
      "loop": true
    },
    "hit": {
      "name": "hit",
      "frames": [
        {
          "x": 256,
          "y": 0,
          "w": 128,
          "h": 128
        },
        {
          "x": 384,
          "y": 0,
          "w": 128,
          "h": 128
        }
      ],
      "frameDuration": 0.15,
      "loop": false
    },
    "death": {
      "name": "death",
      "frames": [
        {
          "x": 0,
          "y": 128,
          "w": 128,
          "h": 128
        },
        {
          "x": 128,
          "y": 128,
          "w": 128,
          "h": 128
        }
      ],
      "frameDuration": 0.15,
      "loop": false
    },
    "idle_b": {
      "name": "idle_b",
      "frames": [
        {
          "x": 256,
          "y": 128,
          "w": 128,
          "h": 128
        },
        {
          "x": 384,
          "y": 128,
          "w": 128,
          "h": 128
        }
      ],
      "frameDuration": 0.15,
      "loop": true
    }
  }
};
