// GENERATED FILE - DO NOT EDIT DIRECTLY.
// Regenerate with: pnpm run sprites:build -- --sheet=asset_56_asteroids_ui_asteroid
import type { SpriteImageSource, SpriteSheetDefinition } from "@arcadekernel/core";

function loadGeneratedImageSource(): SpriteImageSource {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("../../../../../assets/sprites/generated/ui/asset_56_asteroids_ui_asteroid.atlas.png");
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

export const ASSET_56_ASTEROIDS_UI_ASTEROID_SPRITE_SHEET: SpriteSheetDefinition = {
  "id": "asset_56_asteroids_ui_asteroid",
  "assetPath": "assets/sprites/generated/ui/asset_56_asteroids_ui_asteroid.atlas.png",
  "imageSource": loadGeneratedImageSource(),
  "frameWidth": 24,
  "frameHeight": 24,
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
          "w": 24,
          "h": 24
        }
      ],
      "frameDuration": 0.1,
      "loop": true
    }
  }
};
