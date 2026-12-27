// GENERATED FILE - DO NOT EDIT DIRECTLY.
// Regenerate with: pnpm run sprites:build -- --sheet=shmup_enemies_common
import type { SpriteImageSource, SpriteSheetDefinition } from "@arcadekernel/core";

function loadGeneratedImageSource(): SpriteImageSource {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("../../../../../assets/sprites/generated/shmup/shmup_enemies_common.atlas.png");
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

export const SHMUP_ENEMIES_COMMON_SPRITE_SHEET: SpriteSheetDefinition = {
  "id": "shmup_enemies_common",
  "assetPath": "assets/sprites/generated/shmup/shmup_enemies_common.atlas.png",
  "imageSource": loadGeneratedImageSource(),
  "frameWidth": 32,
  "frameHeight": 32,
  "sourceMode": "frames",
  "anchor": {
    "x": 0.5,
    "y": 0.5
  },
  "animations": {
    "drone": {
      "name": "drone",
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
        },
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
        }
      ],
      "frameDuration": 0.12,
      "loop": true
    },
    "interceptor": {
      "name": "interceptor",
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
      "frameDuration": 0.12,
      "loop": true
    },
    "turret": {
      "name": "turret",
      "frames": [
        {
          "x": 0,
          "y": 64,
          "w": 32,
          "h": 32
        },
        {
          "x": 32,
          "y": 64,
          "w": 32,
          "h": 32
        },
        {
          "x": 64,
          "y": 64,
          "w": 32,
          "h": 32
        },
        {
          "x": 96,
          "y": 64,
          "w": 32,
          "h": 32
        }
      ],
      "frameDuration": 0.12,
      "loop": true
    },
    "carrier": {
      "name": "carrier",
      "frames": [
        {
          "x": 0,
          "y": 96,
          "w": 32,
          "h": 32
        },
        {
          "x": 32,
          "y": 96,
          "w": 32,
          "h": 32
        },
        {
          "x": 64,
          "y": 96,
          "w": 32,
          "h": 32
        },
        {
          "x": 96,
          "y": 96,
          "w": 32,
          "h": 32
        }
      ],
      "frameDuration": 0.12,
      "loop": true
    },
    "diver": {
      "name": "diver",
      "frames": [
        {
          "x": 0,
          "y": 128,
          "w": 32,
          "h": 32
        },
        {
          "x": 32,
          "y": 128,
          "w": 32,
          "h": 32
        },
        {
          "x": 64,
          "y": 128,
          "w": 32,
          "h": 32
        },
        {
          "x": 96,
          "y": 128,
          "w": 32,
          "h": 32
        }
      ],
      "frameDuration": 0.12,
      "loop": true
    },
    "escort": {
      "name": "escort",
      "frames": [
        {
          "x": 0,
          "y": 160,
          "w": 32,
          "h": 32
        },
        {
          "x": 32,
          "y": 160,
          "w": 32,
          "h": 32
        },
        {
          "x": 64,
          "y": 160,
          "w": 32,
          "h": 32
        },
        {
          "x": 96,
          "y": 160,
          "w": 32,
          "h": 32
        }
      ],
      "frameDuration": 0.12,
      "loop": true
    }
  }
};
