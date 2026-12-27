// GENERATED FILE - DO NOT EDIT DIRECTLY.
// Regenerate with: pnpm run sprites:build -- --sheet=flappybird_ui_mission_hud
import type { SpriteImageSource, SpriteSheetDefinition } from "@arcadekernel/core";

function loadGeneratedImageSource(): SpriteImageSource {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("../../../../../assets/sprites/generated/flappybird/flappybird_ui_mission_hud.atlas.png");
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

export const FLAPPYBIRD_UI_MISSION_HUD_SPRITE_SHEET: SpriteSheetDefinition = {
  "id": "flappybird_ui_mission_hud",
  "assetPath": "assets/sprites/generated/flappybird/flappybird_ui_mission_hud.atlas.png",
  "imageSource": loadGeneratedImageSource(),
  "frameWidth": 200,
  "frameHeight": 60,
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
          "w": 200,
          "h": 60
        }
      ],
      "frameDuration": 0.1,
      "loop": true
    }
  }
};
