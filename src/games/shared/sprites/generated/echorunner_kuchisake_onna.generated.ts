// GENERATED FILE - DO NOT EDIT DIRECTLY.
// Regenerate with: pnpm run sprites:build -- --sheet=echorunner_kuchisake_onna
import type { SpriteImageSource, SpriteSheetDefinition } from "@arcadekernel/core";

function loadGeneratedImageSource(): SpriteImageSource {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("../../../../../assets/sprites/enemies/kichisake-onna.png");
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

export const ECHORUNNER_KUCHISAKE_ONNA_SPRITE_SHEET: SpriteSheetDefinition = {
  "id": "echorunner_kuchisake_onna",
  "assetPath": "assets/sprites/enemies/kichisake-onna.png",
  "imageSource": loadGeneratedImageSource(),
  "frameWidth": 160,
  "frameHeight": 143,
  "sourceMode": "frames",
  "anchor": {
    "x": 0.5,
    "y": 1
  },
  "animations": {
    "idle": {
      "name": "idle",
      "frames": [
        {
          "x": 360,
          "y": 55,
          "w": 145,
          "h": 143
        }
      ],
      "frameDuration": 1,
      "loop": true
    },
    "walk": {
      "name": "walk",
      "frames": [
        {
          "x": 695,
          "y": 60,
          "w": 160,
          "h": 138
        }
      ],
      "frameDuration": 0.12,
      "loop": true
    },
    "attack": {
      "name": "attack",
      "frames": [
        {
          "x": 680,
          "y": 438,
          "w": 180,
          "h": 127
        }
      ],
      "frameDuration": 0.12,
      "loop": false
    },
    "hurt": {
      "name": "hurt",
      "frames": [
        {
          "x": 850,
          "y": 250,
          "w": 165,
          "h": 125
        }
      ],
      "frameDuration": 0.1,
      "loop": false
    },
    "death": {
      "name": "death",
      "frames": [
        {
          "x": 325,
          "y": 645,
          "w": 185,
          "h": 90
        }
      ],
      "frameDuration": 0.12,
      "loop": false
    }
  }
};
