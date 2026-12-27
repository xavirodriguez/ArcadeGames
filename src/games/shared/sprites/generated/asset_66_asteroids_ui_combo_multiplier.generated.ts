// GENERATED FILE - DO NOT EDIT DIRECTLY.
// Regenerate with: pnpm run sprites:build -- --sheet=asset_66_asteroids_ui_combo_multiplier
import type { SpriteImageSource, SpriteSheetDefinition } from "@arcadekernel/core";

function loadGeneratedImageSource(): SpriteImageSource {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("../../../../../assets/sprites/generated/ui/asset_66_asteroids_ui_combo_multiplier.atlas.png");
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

export const ASSET_66_ASTEROIDS_UI_COMBO_MULTIPLIER_SPRITE_SHEET: SpriteSheetDefinition = {
  "id": "asset_66_asteroids_ui_combo_multiplier",
  "assetPath": "assets/sprites/generated/ui/asset_66_asteroids_ui_combo_multiplier.atlas.png",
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
