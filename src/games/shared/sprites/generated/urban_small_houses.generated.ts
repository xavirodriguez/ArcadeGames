// GENERATED FILE - DO NOT EDIT DIRECTLY.
// Regenerate with: pnpm run sprites:build -- --sheet=urban_small_houses
import type { SpriteImageSource, SpriteSheetDefinition } from "@arcadekernel/core";

function loadGeneratedImageSource(): SpriteImageSource {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("../../../../../assets/sprites/background/urban/small_houses.png");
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

export const URBAN_SMALL_HOUSES_SPRITE_SHEET: SpriteSheetDefinition = {
  "id": "urban_small_houses",
  "assetPath": "assets/sprites/background/urban/small_houses.png",
  "imageSource": loadGeneratedImageSource(),
  "frameWidth": 260,
  "frameHeight": 230,
  "sourceMode": "full-image",
  "anchor": {
    "x": 0.5,
    "y": 1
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
