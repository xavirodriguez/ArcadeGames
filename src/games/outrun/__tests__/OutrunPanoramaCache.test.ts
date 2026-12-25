import { DEFAULT_OUTRUN_CONFIG } from "../types/OutrunConfigSchema";
import { buildOutrunPanoramaScene } from "../rendering/panorama/OutrunPanoramaBuilder";
import {
  BoundedByteLruCache,
  OUTRUN_PANORAMA_CACHE_MAX_BYTES,
  OUTRUN_PANORAMA_CACHE_MAX_ENTRIES,
  clearOutrunPanoramaCaches,
  getCanvasPanoramaSurface,
  getOutrunPanoramaCacheStats,
  getSkiaPanoramaImage,
} from "../rendering/panorama/OutrunPanoramaCache";

describe("OutRun panorama cache bounds and lifecycle", () => {
  it("enforces entry count and byte budget with LRU eviction and dispose callback", () => {
    const disposed: string[] = [];
    const cache = new BoundedByteLruCache<{ id: string }>(4, 1000, (val) => {
      disposed.push(val.id);
    });

    cache.set("a", { id: "a" }, 400);
    cache.set("b", { id: "b" }, 400);
    expect(cache.totalBytes).toBe(800);

    // Refresh "a" so "b" is evicted when "c" pushes totalBytes over 1000.
    expect(cache.get("a")).toEqual({ id: "a" });
    cache.set("c", { id: "c" }, 400);

    expect(cache.size).toBe(2);
    expect(cache.totalBytes).toBe(800);
    expect(disposed).toEqual(["b"]);

    cache.clear();
    expect(cache.size).toBe(0);
    expect(cache.totalBytes).toBe(0);
    expect(disposed).toEqual(["b", "a", "c"]);
  });

  it("exposes bounded defaults and degrades safely in headless Jest", () => {
    expect(OUTRUN_PANORAMA_CACHE_MAX_ENTRIES).toBe(12);
    expect(OUTRUN_PANORAMA_CACHE_MAX_BYTES).toBe(16 * 1024 * 1024);

    clearOutrunPanoramaCaches();
    expect(getOutrunPanoramaCacheStats()).toEqual({
      canvasEntries: 0,
      canvasBytes: 0,
      skiaEntries: 0,
      skiaBytes: 0,
    });

    const scene = buildOutrunPanoramaScene({
      landscapeId: "coast.default",
      hour: "noon",
      quality: "high",
      paletteMode: "default",
      tokens: DEFAULT_OUTRUN_CONFIG.visual.palette.noon,
      shared: DEFAULT_OUTRUN_CONFIG.visual.palette.shared,
    });

    expect(getCanvasPanoramaSurface(scene)).toBeNull();
    expect(getSkiaPanoramaImage(scene)).toBeNull();
  });
});
