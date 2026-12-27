// GENERATED FILE - DO NOT EDIT DIRECTLY.
// Regenerate with: pnpm run sprites:build -- --sheet=shmup_boss_cloud_serpent
import type { SpriteImageSource, SpriteSheetDefinition } from "@arcadekernel/core";

function loadGeneratedImageSource(): SpriteImageSource {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("../../../../../assets/sprites/generated/shmup/shmup_boss_cloud_serpent.atlas.png");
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

export const SHMUP_BOSS_CLOUD_SERPENT_SPRITE_SHEET: SpriteSheetDefinition = {
  "id": "shmup_boss_cloud_serpent",
  "assetPath": "assets/sprites/generated/shmup/shmup_boss_cloud_serpent.atlas.png",
  "imageSource": loadGeneratedImageSource(),
  "frameWidth": 256,
  "frameHeight": 256,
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
          "w": 256,
          "h": 256
        },
        {
          "x": 256,
          "y": 0,
          "w": 256,
          "h": 256
        }
      ],
      "frameDuration": 0.12,
      "loop": true
    },
    "wind_attack": {
      "name": "wind_attack",
      "frames": [
        {
          "x": 512,
          "y": 0,
          "w": 256,
          "h": 256
        },
        {
          "x": 768,
          "y": 0,
          "w": 256,
          "h": 256
        },
        {
          "x": 0,
          "y": 256,
          "w": 256,
          "h": 256
        }
      ],
      "frameDuration": 0.12,
      "loop": true
    },
    "phase_break": {
      "name": "phase_break",
      "frames": [
        {
          "x": 256,
          "y": 256,
          "w": 256,
          "h": 256
        },
        {
          "x": 512,
          "y": 256,
          "w": 256,
          "h": 256
        },
        {
          "x": 768,
          "y": 256,
          "w": 256,
          "h": 256
        }
      ],
      "frameDuration": 0.12,
      "loop": true
    }
  }
};
