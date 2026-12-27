// GENERATED FILE - DO NOT EDIT DIRECTLY.
// Regenerate with: pnpm run sprites:build -- --sheet=shmup_player_ships
import type { SpriteImageSource, SpriteSheetDefinition } from "@arcadekernel/core";

function loadGeneratedImageSource(): SpriteImageSource {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("../../../../../assets/sprites/generated/shmup/shmup_player_ships.atlas.png");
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

export const SHMUP_PLAYER_SHIPS_SPRITE_SHEET: SpriteSheetDefinition = {
  "id": "shmup_player_ships",
  "assetPath": "assets/sprites/generated/shmup/shmup_player_ships.atlas.png",
  "imageSource": loadGeneratedImageSource(),
  "frameWidth": 32,
  "frameHeight": 32,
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
      "frameDuration": 0.1,
      "loop": true
    },
    "type_b": {
      "name": "type_b",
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
    },
    "type_c": {
      "name": "type_c",
      "frames": [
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
    "option": {
      "name": "option",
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
        }
      ],
      "frameDuration": 0.1,
      "loop": true
    }
  }
};
