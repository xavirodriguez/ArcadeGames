jest.mock("../rendering/SkiaContext", () => ({
  getPaint: () => ({
    setAlphaf: () => undefined,
    setColorFilter: () => undefined
  }),
  Skia: {
    Data: {
      fromURI: async (uri: string) => {
        const previousAttempts = mockSkiaUriAttempts.get(uri) ?? 0;
        mockSkiaUriAttempts.set(uri, previousAttempts + 1);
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
}));

const mockSkiaUriAttempts = new Map<string, number>();

import { SpriteRegistry } from "./SpriteRegistry";
import {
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
    expect(mockSkiaUriAttempts.get("sprite://retry-once")).toBe(2);
  });
});
