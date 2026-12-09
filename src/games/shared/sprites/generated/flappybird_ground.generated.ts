// GENERATED FILE - DO NOT EDIT DIRECTLY.
// Regenerate with: pnpm run sprites:build -- --sheet=flappybird_ground
import type { SpriteSheetDefinition } from "@tiny-aster/core";

export const FLAPPYBIRD_GROUND_SPRITE_SHEET: SpriteSheetDefinition = {
  "id": "flappybird_ground",
  "assetPath": "assets/sprites/generated/flappybird/flappybird_ground.atlas.png",
  "imageSource": require("../../../../../assets/sprites/generated/flappybird/flappybird_ground.atlas.png"),
  "frameWidth": 800,
  "frameHeight": 120,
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
          "w": 800,
          "h": 120
        }
      ],
      "frameDuration": 0.1,
      "loop": true
    }
  }
};
