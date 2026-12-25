import { BoundedLruCache } from "../../shared/rendering/BoundedLruCache";
import {
  OUTRUN_SCENERY_CACHE_MAX_ENTRIES as CANVAS_MAX_ENTRIES,
  clearOutrunCanvasSceneryCaches,
  getOutrunCanvasSceneryCacheSizes,
} from "../rendering/OutrunCanvasVisuals";
import {
  OUTRUN_SCENERY_CACHE_MAX_ENTRIES as SKIA_MAX_ENTRIES,
  clearOutrunSkiaSceneryCaches,
  getOutrunSkiaSceneryCacheSizes,
} from "../rendering/OutrunSkiaVisuals";

describe("OutRun scenery cache bounds (TD-012)", () => {
  it("evicts the least recently used entry when exceeding maxEntries", () => {
    const cache = new BoundedLruCache<number>(3);
    cache.set("a", 1);
    cache.set("b", 2);
    cache.set("c", 3);

    // Refresh "a" so "b" becomes the least recently used entry.
    expect(cache.get("a")).toBe(1);
    cache.set("d", 4);

    expect(cache.size).toBe(3);
    expect(cache.get("b")).toBeUndefined();
    expect(cache.get("a")).toBe(1);
    expect(cache.get("c")).toBe(3);
    expect(cache.get("d")).toBe(4);
  });

  it("caps cache size across many distinct keys", () => {
    const cache = new BoundedLruCache<string>(48);
    for (let i = 0; i < 250; i++) {
      cache.set(`key-${i}`, `val-${i}`);
    }
    expect(cache.size).toBe(48);
    expect(cache.get("key-0")).toBeUndefined();
    expect(cache.get("key-249")).toBe("val-249");
  });

  it("rejects non-positive or non-finite maxEntries", () => {
    expect(() => new BoundedLruCache(0)).toThrow();
    expect(() => new BoundedLruCache(Number.NaN)).toThrow();
  });

  it("exposes matching bounded capacities and reset helpers for Canvas and Skia", () => {
    expect(CANVAS_MAX_ENTRIES).toBe(48);
    expect(SKIA_MAX_ENTRIES).toBe(48);

    clearOutrunCanvasSceneryCaches();
    clearOutrunSkiaSceneryCaches();

    expect(getOutrunCanvasSceneryCacheSizes()).toEqual({ mountain: 0, snow: 0 });
    expect(getOutrunSkiaSceneryCacheSizes()).toEqual({ mountain: 0, snow: 0 });
  });
});
