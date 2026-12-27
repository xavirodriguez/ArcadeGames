// GENERATED FILE - DO NOT EDIT DIRECTLY.
// Regenerate with: pnpm run sprites:build -- --sheet=lancero
import type { SpriteImageSource, SpriteSheetDefinition } from "@arcadekernel/core";

function loadGeneratedImageSource(): SpriteImageSource {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("../../../../../assets/sprites/enemies/lancero.png");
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

export const LANCERO_SPRITE_SHEET: SpriteSheetDefinition = {
  "id": "lancero",
  "assetPath": "assets/sprites/enemies/lancero.png",
  "imageSource": loadGeneratedImageSource(),
  "frameWidth": 48,
  "frameHeight": 64,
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
          "x": 0,
          "y": 0,
          "w": 172,
          "h": 192
        },
        {
          "x": 172,
          "y": 0,
          "w": 172,
          "h": 192
        },
        {
          "x": 344,
          "y": 0,
          "w": 172,
          "h": 192
        },
        {
          "x": 516,
          "y": 0,
          "w": 172,
          "h": 192
        },
        {
          "x": 688,
          "y": 0,
          "w": 172,
          "h": 192
        },
        {
          "x": 860,
          "y": 0,
          "w": 172,
          "h": 192
        },
        {
          "x": 1032,
          "y": 0,
          "w": 172,
          "h": 192
        },
        {
          "x": 1204,
          "y": 0,
          "w": 172,
          "h": 192
        }
      ],
      "frameDuration": 0.12,
      "loop": true
    },
    "walk": {
      "name": "walk",
      "frames": [
        {
          "x": 0,
          "y": 192,
          "w": 172,
          "h": 192
        },
        {
          "x": 172,
          "y": 192,
          "w": 172,
          "h": 192
        },
        {
          "x": 344,
          "y": 192,
          "w": 172,
          "h": 192
        },
        {
          "x": 516,
          "y": 192,
          "w": 172,
          "h": 192
        },
        {
          "x": 688,
          "y": 192,
          "w": 172,
          "h": 192
        },
        {
          "x": 860,
          "y": 192,
          "w": 172,
          "h": 192
        },
        {
          "x": 1032,
          "y": 192,
          "w": 172,
          "h": 192
        },
        {
          "x": 1204,
          "y": 192,
          "w": 172,
          "h": 192
        }
      ],
      "frameDuration": 0.09,
      "loop": true
    },
    "attack": {
      "name": "attack",
      "frames": [
        {
          "x": 0,
          "y": 384,
          "w": 172,
          "h": 192
        },
        {
          "x": 172,
          "y": 384,
          "w": 172,
          "h": 192
        },
        {
          "x": 344,
          "y": 384,
          "w": 172,
          "h": 192
        },
        {
          "x": 516,
          "y": 384,
          "w": 172,
          "h": 192
        },
        {
          "x": 688,
          "y": 384,
          "w": 172,
          "h": 192
        },
        {
          "x": 860,
          "y": 384,
          "w": 172,
          "h": 192
        },
        {
          "x": 1032,
          "y": 384,
          "w": 172,
          "h": 192
        },
        {
          "x": 1204,
          "y": 384,
          "w": 172,
          "h": 192
        }
      ],
      "frameDuration": 0.07,
      "loop": false
    },
    "hurt": {
      "name": "hurt",
      "frames": [
        {
          "x": 0,
          "y": 576,
          "w": 172,
          "h": 192
        },
        {
          "x": 172,
          "y": 576,
          "w": 172,
          "h": 192
        },
        {
          "x": 344,
          "y": 576,
          "w": 172,
          "h": 192
        },
        {
          "x": 516,
          "y": 576,
          "w": 172,
          "h": 192
        },
        {
          "x": 688,
          "y": 576,
          "w": 172,
          "h": 192
        },
        {
          "x": 860,
          "y": 576,
          "w": 172,
          "h": 192
        }
      ],
      "frameDuration": 0.1,
      "loop": false
    }
  }
};
