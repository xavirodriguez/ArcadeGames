// GENERATED FILE - DO NOT EDIT DIRECTLY.
// Regenerate with: pnpm run sprites:build -- --sheet=ghost_galleon
import type { SpriteImageSource, SpriteSheetDefinition } from "@arcadekernel/core";

function loadGeneratedImageSource(): SpriteImageSource {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("../../../../../assets/sprites/enemies/ghost_galleon.png");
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

export const GHOST_GALLEON_SPRITE_SHEET: SpriteSheetDefinition = {
  "id": "ghost_galleon",
  "assetPath": "assets/sprites/enemies/ghost_galleon.png",
  "imageSource": loadGeneratedImageSource(),
  "frameWidth": 40,
  "frameHeight": 32,
  "sourceMode": "frames",
  "anchor": {
    "x": 0.5,
    "y": 1
  },
  "animations": {
    "sail": {
      "name": "sail",
      "frames": [
        {
          "x": 0,
          "y": 0,
          "w": 40,
          "h": 32
        },
        {
          "x": 40,
          "y": 0,
          "w": 40,
          "h": 32
        },
        {
          "x": 80,
          "y": 0,
          "w": 40,
          "h": 32
        },
        {
          "x": 120,
          "y": 0,
          "w": 40,
          "h": 32
        },
        {
          "x": 160,
          "y": 0,
          "w": 40,
          "h": 32
        },
        {
          "x": 200,
          "y": 0,
          "w": 40,
          "h": 32
        },
        {
          "x": 240,
          "y": 0,
          "w": 40,
          "h": 32
        },
        {
          "x": 280,
          "y": 0,
          "w": 40,
          "h": 32
        }
      ],
      "frameDuration": 0.18,
      "loop": true
    },
    "hit": {
      "name": "hit",
      "frames": [
        {
          "x": 0,
          "y": 32,
          "w": 40,
          "h": 32
        },
        {
          "x": 40,
          "y": 32,
          "w": 40,
          "h": 32
        },
        {
          "x": 80,
          "y": 32,
          "w": 40,
          "h": 32
        }
      ],
      "frameDuration": 0.09,
      "loop": false
    },
    "death": {
      "name": "death",
      "frames": [
        {
          "x": 0,
          "y": 64,
          "w": 40,
          "h": 32
        },
        {
          "x": 40,
          "y": 64,
          "w": 40,
          "h": 32
        },
        {
          "x": 80,
          "y": 64,
          "w": 40,
          "h": 32
        },
        {
          "x": 120,
          "y": 64,
          "w": 40,
          "h": 32
        },
        {
          "x": 160,
          "y": 64,
          "w": 40,
          "h": 32
        },
        {
          "x": 200,
          "y": 64,
          "w": 40,
          "h": 32
        }
      ],
      "frameDuration": 0.12,
      "loop": false
    }
  }
};
