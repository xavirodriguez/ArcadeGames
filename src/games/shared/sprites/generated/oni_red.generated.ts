// GENERATED FILE - DO NOT EDIT DIRECTLY.
// Regenerate with: pnpm run sprites:build -- --sheet=oni_red
import type { SpriteImageSource, SpriteSheetDefinition } from "@arcadekernel/core";

function loadGeneratedImageSource(): SpriteImageSource {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("../../../../../assets/sprites/enemies/enemy2.png");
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

export const ONI_RED_SPRITE_SHEET: SpriteSheetDefinition = {
  "id": "oni_red",
  "assetPath": "assets/sprites/enemies/enemy2.png",
  "imageSource": loadGeneratedImageSource(),
  "frameWidth": 56,
  "frameHeight": 90,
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
          "x": 128,
          "y": 19,
          "w": 54,
          "h": 82
        },
        {
          "x": 224,
          "y": 19,
          "w": 54,
          "h": 82
        },
        {
          "x": 320,
          "y": 19,
          "w": 54,
          "h": 82
        },
        {
          "x": 416,
          "y": 19,
          "w": 54,
          "h": 82
        },
        {
          "x": 512,
          "y": 19,
          "w": 54,
          "h": 82
        },
        {
          "x": 608,
          "y": 19,
          "w": 54,
          "h": 82
        },
        {
          "x": 704,
          "y": 19,
          "w": 54,
          "h": 82
        },
        {
          "x": 800,
          "y": 19,
          "w": 54,
          "h": 82
        }
      ],
      "frameDuration": 0.12,
      "loop": true
    },
    "walk": {
      "name": "walk",
      "frames": [
        {
          "x": 128,
          "y": 124,
          "w": 54,
          "h": 86
        },
        {
          "x": 224,
          "y": 124,
          "w": 54,
          "h": 86
        },
        {
          "x": 320,
          "y": 124,
          "w": 54,
          "h": 86
        },
        {
          "x": 416,
          "y": 124,
          "w": 54,
          "h": 86
        },
        {
          "x": 512,
          "y": 124,
          "w": 54,
          "h": 86
        },
        {
          "x": 608,
          "y": 124,
          "w": 54,
          "h": 86
        },
        {
          "x": 704,
          "y": 124,
          "w": 54,
          "h": 86
        },
        {
          "x": 800,
          "y": 124,
          "w": 54,
          "h": 86
        }
      ],
      "frameDuration": 0.09,
      "loop": true
    },
    "attack": {
      "name": "attack",
      "frames": [
        {
          "x": 128,
          "y": 236,
          "w": 54,
          "h": 91
        },
        {
          "x": 224,
          "y": 236,
          "w": 54,
          "h": 91
        },
        {
          "x": 320,
          "y": 236,
          "w": 54,
          "h": 91
        },
        {
          "x": 416,
          "y": 236,
          "w": 54,
          "h": 91
        },
        {
          "x": 512,
          "y": 236,
          "w": 54,
          "h": 91
        },
        {
          "x": 608,
          "y": 236,
          "w": 54,
          "h": 91
        },
        {
          "x": 704,
          "y": 236,
          "w": 54,
          "h": 91
        },
        {
          "x": 800,
          "y": 236,
          "w": 54,
          "h": 91
        }
      ],
      "frameDuration": 0.07,
      "loop": false
    },
    "hurt": {
      "name": "hurt",
      "frames": [
        {
          "x": 128,
          "y": 352,
          "w": 54,
          "h": 83
        },
        {
          "x": 224,
          "y": 352,
          "w": 54,
          "h": 83
        },
        {
          "x": 320,
          "y": 352,
          "w": 54,
          "h": 83
        },
        {
          "x": 416,
          "y": 352,
          "w": 54,
          "h": 83
        },
        {
          "x": 512,
          "y": 352,
          "w": 54,
          "h": 83
        },
        {
          "x": 608,
          "y": 352,
          "w": 54,
          "h": 83
        }
      ],
      "frameDuration": 0.1,
      "loop": false
    },
    "death": {
      "name": "death",
      "frames": [
        {
          "x": 128,
          "y": 467,
          "w": 54,
          "h": 63
        },
        {
          "x": 224,
          "y": 467,
          "w": 54,
          "h": 63
        },
        {
          "x": 320,
          "y": 467,
          "w": 54,
          "h": 63
        },
        {
          "x": 416,
          "y": 467,
          "w": 54,
          "h": 63
        },
        {
          "x": 512,
          "y": 467,
          "w": 54,
          "h": 63
        },
        {
          "x": 608,
          "y": 467,
          "w": 54,
          "h": 63
        },
        {
          "x": 704,
          "y": 467,
          "w": 54,
          "h": 63
        },
        {
          "x": 800,
          "y": 467,
          "w": 54,
          "h": 63
        }
      ],
      "frameDuration": 0.12,
      "loop": false
    }
  }
};
