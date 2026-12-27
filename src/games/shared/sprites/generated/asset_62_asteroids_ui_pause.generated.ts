// GENERATED FILE - DO NOT EDIT DIRECTLY.
// Regenerate with: pnpm run sprites:build -- --sheet=asset_62_asteroids_ui_pause
import type { SpriteImageSource, SpriteSheetDefinition } from "@arcadekernel/core";

function loadGeneratedImageSource(): SpriteImageSource {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("../../../../../assets/sprites/generated/ui/asset_62_asteroids_ui_pause.atlas.png");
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

export const ASSET_62_ASTEROIDS_UI_PAUSE_SPRITE_SHEET: SpriteSheetDefinition = {
  "id": "asset_62_asteroids_ui_pause",
  "assetPath": "assets/sprites/generated/ui/asset_62_asteroids_ui_pause.atlas.png",
  "imageSource": loadGeneratedImageSource(),
  "frameWidth": 20,
  "frameHeight": 20,
  "sourceMode": "frames",
  "anchor": {
    "x": 0.5,
    "y": 0.5
  },
  "animations": {
    "default": {
      "name": "default",
      "frames": [
        {
          "x": 0,
          "y": 0,
          "w": 20,
          "h": 20
        }
      ],
      "frameDuration": 0.1,
      "loop": true
    }
  }
};
