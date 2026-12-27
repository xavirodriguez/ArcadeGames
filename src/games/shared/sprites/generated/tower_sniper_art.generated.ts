// GENERATED FILE - DO NOT EDIT DIRECTLY.
// Regenerate with: pnpm run sprites:build -- --sheet=tower_sniper_art
import type { SpriteImageSource, SpriteSheetDefinition } from "@arcadekernel/core";

function loadGeneratedImageSource(): SpriteImageSource {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("../../../../../assets/sprites/towers/tower2.png");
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

export const TOWER_SNIPER_ART_SPRITE_SHEET: SpriteSheetDefinition = {
  "id": "tower_sniper_art",
  "assetPath": "assets/sprites/towers/tower2.png",
  "imageSource": loadGeneratedImageSource(),
  "frameWidth": 34,
  "frameHeight": 34,
  "sourceMode": "full-image",
  "anchor": {
    "x": 0.5,
    "y": 0.5
  },
  "animations": {
    "idle": {
      "name": "idle",
      "frames": [],
      "frameDuration": 1,
      "loop": true
    }
  }
};
