// GENERATED FILE - DO NOT EDIT DIRECTLY.
// Regenerate with: pnpm run sprites:build -- --sheet=shmup_ui_hud
import type { SpriteImageSource, SpriteSheetDefinition } from "@arcadekernel/core";

function loadGeneratedImageSource(): SpriteImageSource {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("../../../../../assets/sprites/generated/shmup/shmup_ui_hud.atlas.png");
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

export const SHMUP_UI_HUD_SPRITE_SHEET: SpriteSheetDefinition = {
  "id": "shmup_ui_hud",
  "assetPath": "assets/sprites/generated/shmup/shmup_ui_hud.atlas.png",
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
        },
        {
          "x": 224,
          "y": 0,
          "w": 32,
          "h": 32
        }
      ],
      "frameDuration": 1,
      "loop": true
    },
    "hud_b": {
      "name": "hud_b",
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
        },
        {
          "x": 128,
          "y": 32,
          "w": 32,
          "h": 32
        },
        {
          "x": 160,
          "y": 32,
          "w": 32,
          "h": 32
        },
        {
          "x": 192,
          "y": 32,
          "w": 32,
          "h": 32
        },
        {
          "x": 224,
          "y": 32,
          "w": 32,
          "h": 32
        }
      ],
      "frameDuration": 1,
      "loop": true
    }
  }
};
