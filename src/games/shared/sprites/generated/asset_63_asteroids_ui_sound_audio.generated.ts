// GENERATED FILE - DO NOT EDIT DIRECTLY.
// Regenerate with: pnpm run sprites:build -- --sheet=asset_63_asteroids_ui_sound_audio
import type { SpriteImageSource, SpriteSheetDefinition } from "@arcadekernel/core";

function loadGeneratedImageSource(): SpriteImageSource {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("../../../../../assets/sprites/generated/ui/asset_63_asteroids_ui_sound_audio.atlas.png");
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

export const ASSET_63_ASTEROIDS_UI_SOUND_AUDIO_SPRITE_SHEET: SpriteSheetDefinition = {
  "id": "asset_63_asteroids_ui_sound_audio",
  "assetPath": "assets/sprites/generated/ui/asset_63_asteroids_ui_sound_audio.atlas.png",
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
