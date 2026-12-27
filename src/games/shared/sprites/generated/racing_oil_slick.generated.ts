// GENERATED FILE - DO NOT EDIT DIRECTLY.
// Regenerate with: pnpm run sprites:build -- --sheet=racing_oil_slick
import type { SpriteImageSource, SpriteSheetDefinition } from "@arcadekernel/core";

function loadGeneratedImageSource(): SpriteImageSource {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("../../../../../assets/sprites/generated/ui/racing_oil_slick.atlas.png");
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

export const RACING_OIL_SLICK_SPRITE_SHEET: SpriteSheetDefinition = {
  "id": "racing_oil_slick",
  "assetPath": "assets/sprites/generated/ui/racing_oil_slick.atlas.png",
  "imageSource": loadGeneratedImageSource(),
  "frameWidth": 32,
  "frameHeight": 32,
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
