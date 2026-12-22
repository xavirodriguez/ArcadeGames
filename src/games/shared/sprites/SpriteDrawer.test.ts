jest.mock("../rendering/SkiaContext", () => ({
  getPaint: () => ({
    setAlphaf: () => undefined,
    setColorFilter: () => undefined
  }),
  Skia: null
}));

import { SpriteRegistry } from "./SpriteRegistry";
import {
  drawSpriteCanvas,
  getCanvasSpriteLoadState,
  getSkiaSpriteLoadState,
  isCanvasSpriteReady,
  preloadAllSpriteSheets,
  preloadSpriteSheetCanvas,
  preloadSpriteSheetSkia,
  retrySpriteSheetLoad
} from "./SpriteDrawer";
import type { SpriteSheetDef } from "./SpriteTypes";

let attempts = 0;
const originalImageDescriptor = Object.getOwnPropertyDescriptor(globalThis, "Image");

class RetryTestImage {
  width = 16;
  height = 16;
  naturalWidth = 0;
  naturalHeight = 0;
  complete = false;
  onload: (() => void) | null = null;
  onerror: ((error?: unknown) => void) | null = null;

  set src(_uri: string) {
    attempts += 1;
    queueMicrotask(() => {
      this.complete = true;
      if (attempts === 1) {
        this.onerror?.(new Error("Simulated first-load failure"));
        return;
      }

      this.naturalWidth = 16;
      this.naturalHeight = 16;
      this.onload?.();
    });
  }
}

const RETRY_SHEET: SpriteSheetDef = {
  id: "sprite_retry_unit_test",
  assetPath: "assets/sprite_retry_unit_test.png",
  imageSource: "sprite://retry-unit-test",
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

describe("SpriteDrawer loading lifecycle", () => {
  beforeEach(() => {
    attempts = 0;
    SpriteRegistry.register(RETRY_SHEET);
    Object.defineProperty(globalThis, "Image", {
      configurable: true,
      writable: true,
      value: RetryTestImage
    });
  });

  afterEach(() => {
    if (originalImageDescriptor) {
      Object.defineProperty(globalThis, "Image", originalImageDescriptor);
    } else {
      Reflect.deleteProperty(globalThis, "Image");
    }
  });

  it("does not start Canvas I/O when drawing a registered sprite that is not cached", () => {
    const animator = {
      type: "SpriteAnimator" as const,
      sheetId: RETRY_SHEET.id,
      currentAnim: "idle",
      frameIndex: 0,
      timer: 0,
      flipX: false,
      scale: 1
    };
    expect(drawSpriteCanvas({} as CanvasRenderingContext2D, animator, 0, 0)).toBe(false);
    expect(attempts).toBe(0);
    expect(getCanvasSpriteLoadState(RETRY_SHEET.id)).toBe("not-loaded");
  });

  it("retries Canvas after a load failure instead of permanently suppressing requests", async () => {
    await expect(preloadSpriteSheetCanvas(RETRY_SHEET.id)).rejects.toThrow(
      "Failed to load sprite sheet"
    );

    expect(isCanvasSpriteReady(RETRY_SHEET.id)).toBe(false);
    await expect(retrySpriteSheetLoad(RETRY_SHEET.id, "canvas")).resolves.toBeUndefined();

    expect(attempts).toBe(2);
    expect(isCanvasSpriteReady(RETRY_SHEET.id)).toBe(true);
  });

  it("rejects retry requests for unknown sheet ids", async () => {
    await expect(retrySpriteSheetLoad("sprite_that_does_not_exist", "canvas"))
      .rejects.toThrow("Cannot retry unknown sprite sheet");
  });

  it("preloadAllSpriteSheets safely preloads specified sheets without throwing", async () => {
    await expect(preloadAllSpriteSheets([RETRY_SHEET.id], "canvas")).resolves.toBeUndefined();
  });
});


describe("SpriteDrawer cache characterization", () => {
  beforeEach(() => {
    attempts = 0;
    Object.defineProperty(globalThis, "Image", {
      configurable: true,
      writable: true,
      value: RetryTestImage
    });
  });

  afterEach(() => {
    if (originalImageDescriptor) {
      Object.defineProperty(globalThis, "Image", originalImageDescriptor);
    } else {
      Reflect.deleteProperty(globalThis, "Image");
    }
  });

  it("deduplicates concurrent Canvas preloads and exposes loading-to-failed transitions", async () => {
    const sheetId = "sprite_concurrent_preload_characterization";
    SpriteRegistry.register({ ...RETRY_SHEET, id: sheetId });

    expect(getCanvasSpriteLoadState(sheetId)).toBe("not-loaded");

    const firstRequest = preloadSpriteSheetCanvas(sheetId);
    const secondRequest = preloadSpriteSheetCanvas(sheetId);

    expect(getCanvasSpriteLoadState(sheetId)).toBe("loading");

    const outcomes = await Promise.allSettled([firstRequest, secondRequest]);
    expect(outcomes).toEqual([
      expect.objectContaining({ status: "rejected" }),
      expect.objectContaining({ status: "rejected" })
    ]);
    expect(attempts).toBe(1);
    expect(getCanvasSpriteLoadState(sheetId)).toBe("failed");
  });

  it("keeps Canvas and Skia load states independent for the same registered sheet", async () => {
    const sheetId = "sprite_backend_state_isolation_characterization";
    SpriteRegistry.register({ ...RETRY_SHEET, id: sheetId });

    expect(getCanvasSpriteLoadState(sheetId)).toBe("not-loaded");
    expect(getSkiaSpriteLoadState(sheetId)).toBe("not-loaded");

    // This suite deliberately runs without a native Skia runtime. The Skia
    // loader must therefore remain a no-op rather than inheriting Canvas state.
    await expect(preloadSpriteSheetSkia(sheetId)).resolves.toBeUndefined();
    await expect(preloadSpriteSheetCanvas(sheetId)).rejects.toThrow(
      "Failed to load sprite sheet"
    );

    expect(getCanvasSpriteLoadState(sheetId)).toBe("failed");
    expect(getSkiaSpriteLoadState(sheetId)).toBe("not-loaded");
  });
  it("invalidates a decoded backend image when its registry definition is replaced", async () => {
    const sheetId = "sprite_registry_replacement_invalidation";
    SpriteRegistry.register({ ...RETRY_SHEET, id: sheetId });
    attempts = 1;

    await preloadSpriteSheetCanvas(sheetId);
    expect(getCanvasSpriteLoadState(sheetId)).toBe("ready");

    const currentDefinition = SpriteRegistry.get(sheetId);
    if (!currentDefinition) throw new Error("Expected test sprite definition to be registered.");
    SpriteRegistry.register({ ...currentDefinition, frameWidth: currentDefinition.frameWidth + 1 });

    expect(getCanvasSpriteLoadState(sheetId)).toBe("not-loaded");
  });

});
