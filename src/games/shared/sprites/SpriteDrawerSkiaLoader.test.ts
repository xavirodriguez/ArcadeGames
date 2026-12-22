jest.mock("../rendering/SkiaContext", () => {
  const uriAttempts = new Map<string, number>();
  return {
    getPaint: () => ({
      setAlphaf: () => undefined,
      setColorFilter: () => undefined
    }),
    Skia: {
      Data: {
        fromURI: async (uri: string) => {
          const previousAttempts = uriAttempts.get(uri) ?? 0;
          uriAttempts.set(uri, previousAttempts + 1);
          if (uri.includes("retry-once") && previousAttempts === 0) {
            throw new Error("Simulated first Skia decode failure");
          }
          return { uri };
        }
      },
      Image: {
        MakeImageFromEncoded: (data: { uri: string }) => ({
          uri: data.uri,
          width: () => 16,
          height: () => 16
        })
      }
    }
  };
});

import { SpriteRegistry } from "./SpriteRegistry";
import type { SkCanvas } from "@shopify/react-native-skia";
import {
  drawSpriteSkia,
  getCanvasSpriteLoadState,
  getSkiaImage,
  getSkiaSpriteLoadState,
  preloadSpriteSheetSkia,
  retrySpriteSheetLoad
} from "./SpriteDrawer";
import type { SpriteSheetDef } from "./SpriteTypes";

function createTestSheet(id: string, imageSource: string): SpriteSheetDef {
  return {
    id,
    assetPath: `assets/${id}.png`,
    imageSource,
    frameWidth: 16,
    frameHeight: 16,
    animations: {
      idle: {
        name: "idle",
        frames: [{ x: 0, y: 0, w: 16, h: 16 }],
        frameDuration: 0.1,
        loop: true
      }
    }
  };
}

describe("SpriteDrawer Skia decoder integration", () => {
  beforeEach(() => {
    SpriteRegistry.resetForTest();
  });

  afterEach(() => {
    SpriteRegistry.resetForTest();
  });

  it("does not start Skia I/O when drawing a registered sprite that is not cached", () => {
    const sheetId = "sprite_skia_draw_is_pure";
    SpriteRegistry.register(createTestSheet(sheetId, "sprite://must-not-load"));
    const animator = {
      type: "SpriteAnimator" as const,
      sheetId,
      currentAnim: "idle",
      frameIndex: 0,
      timer: 0,
      flipX: false,
      scale: 1
    };
    expect(drawSpriteSkia({} as SkCanvas, animator, 0, 0)).toBe(false);
    expect(getSkiaSpriteLoadState(sheetId)).toBe("not-loaded");
  });

  it("decodes a registered sheet into the Skia cache without changing Canvas state", async () => {
    const sheetId = "sprite_skia_decode_success";
    SpriteRegistry.register(createTestSheet(sheetId, "sprite://success"));

    expect(getSkiaSpriteLoadState(sheetId)).toBe("not-loaded");
    await preloadSpriteSheetSkia(sheetId);

    expect(getSkiaSpriteLoadState(sheetId)).toBe("ready");
    expect(getSkiaImage(sheetId)).toMatchObject({
      uri: "sprite://success"
    });
    expect(getCanvasSpriteLoadState(sheetId)).toBe("not-loaded");
  });

  it("records a Skia decode rejection and allows a backend-scoped retry", async () => {
    const sheetId = "sprite_skia_decode_retry";
    SpriteRegistry.register(createTestSheet(sheetId, "sprite://retry-once"));

    await expect(preloadSpriteSheetSkia(sheetId)).rejects.toThrow(
      "Simulated first Skia decode failure"
    );
    expect(getSkiaSpriteLoadState(sheetId)).toBe("failed");

    await retrySpriteSheetLoad(sheetId, "skia");

    expect(getSkiaSpriteLoadState(sheetId)).toBe("ready");
    expect(getSkiaImage(sheetId)).toMatchObject({
      uri: "sprite://retry-once"
    });
  });
});
