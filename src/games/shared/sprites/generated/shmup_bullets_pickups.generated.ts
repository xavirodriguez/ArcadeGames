// GENERATED FILE - DO NOT EDIT DIRECTLY.
// Regenerate with: pnpm run sprites:build -- --sheet=shmup_bullets_pickups
import type { SpriteImageSource, SpriteSheetDefinition } from "@arcadekernel/core";

function loadGeneratedImageSource(): SpriteImageSource {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("../../../../../assets/sprites/generated/shmup/shmup_bullets_pickups.atlas.png");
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

export const SHMUP_BULLETS_PICKUPS_SPRITE_SHEET: SpriteSheetDefinition = {
  "id": "shmup_bullets_pickups",
  "assetPath": "assets/sprites/generated/shmup/shmup_bullets_pickups.atlas.png",
  "imageSource": loadGeneratedImageSource(),
  "frameWidth": 32,
  "frameHeight": 32,
  "sourceMode": "frames",
  "anchor": {
    "x": 0.5,
    "y": 0.5
  },
  "animations": {
    "player_shot": {
      "name": "player_shot",
      "frames": [
        {
          "x": 0,
          "y": 0,
          "w": 32,
          "h": 32
        },
        {
          "x": 32,
          "y": 0,
          "w": 32,
          "h": 32
        }
      ],
      "frameDuration": 0.1,
      "loop": true
    },
    "enemy_bullet": {
      "name": "enemy_bullet",
      "frames": [
        {
          "x": 64,
          "y": 0,
          "w": 32,
          "h": 32
        },
        {
          "x": 96,
          "y": 0,
          "w": 32,
          "h": 32
        },
        {
          "x": 128,
          "y": 0,
          "w": 32,
          "h": 32
        },
        {
          "x": 160,
          "y": 0,
          "w": 32,
          "h": 32
        },
        {
          "x": 192,
          "y": 0,
          "w": 32,
          "h": 32
        }
      ],
      "frameDuration": 0.1,
      "loop": true
    },
    "graze": {
      "name": "graze",
      "frames": [
        {
          "x": 224,
          "y": 0,
          "w": 32,
          "h": 32
        },
        {
          "x": 0,
          "y": 32,
          "w": 32,
          "h": 32
        },
        {
          "x": 32,
          "y": 32,
          "w": 32,
          "h": 32
        },
        {
          "x": 64,
          "y": 32,
          "w": 32,
          "h": 32
        },
        {
          "x": 96,
          "y": 32,
          "w": 32,
          "h": 32
        }
      ],
      "frameDuration": 0.1,
      "loop": true
    },
    "pickup": {
      "name": "pickup",
      "frames": [
        {
          "x": 0,
          "y": 32,
          "w": 32,
          "h": 32
        },
        {
          "x": 32,
          "y": 32,
          "w": 32,
          "h": 32
        }
      ],
      "frameDuration": 0.1,
      "loop": true
    }
  }
};
