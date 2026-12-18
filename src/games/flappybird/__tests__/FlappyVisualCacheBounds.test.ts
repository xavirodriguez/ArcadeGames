import type { SkShader } from "@shopify/react-native-skia";
import { BoundedLruCache, FLAPPY_VISUAL_CACHE_MAX_ENTRIES } from "../rendering/FlappyLruCache";
import {
  getCachedCanvasGradient,
  resetFlappyCanvasGradientCache
} from "../rendering/FlappyBirdCanvasVisuals";
import {
  getCachedSkiaShader,
  resetFlappySkiaShaderCache
} from "../rendering/FlappyBirdSkiaVisuals";

type Entry = { readonly id: string };

function entry(id: string): Entry {
  return { id };
}

function makeContext(): CanvasRenderingContext2D {
  return {} as CanvasRenderingContext2D;
}

function makeGradient(): CanvasGradient {
  return {} as CanvasGradient;
}

function makeShader(): SkShader {
  return {} as SkShader;
}

describe("BoundedLruCache (Flappy visual cache helper)", () => {
  it("evicts the least recently used entry on overflow and never exceeds the cap", () => {
    const cache = new BoundedLruCache<Entry>(3);
    cache.set("a", entry("a"));
    cache.set("b", entry("b"));
    cache.set("c", entry("c"));

    cache.get("a"); // refresh recency: b is now the oldest
    cache.set("d", entry("d"));

    expect(cache.size).toBe(3);
    expect(cache.get("b")).toBeUndefined();
    expect(cache.get("a")).toEqual(entry("a"));
    expect(cache.get("c")).toEqual(entry("c"));
    expect(cache.get("d")).toEqual(entry("d"));
  });

  it("supports a capacity of one", () => {
    const cache = new BoundedLruCache<Entry>(1);
    cache.set("a", entry("a"));
    cache.set("b", entry("b"));

    expect(cache.size).toBe(1);
    expect(cache.get("a")).toBeUndefined();
    expect(cache.get("b")).toEqual(entry("b"));
  });

  it("re-setting an existing key refreshes recency without growing", () => {
    const cache = new BoundedLruCache<Entry>(2);
    cache.set("a", entry("a1"));
    cache.set("b", entry("b"));
    cache.set("a", entry("a2"));
    cache.set("c", entry("c"));

    expect(cache.size).toBe(2);
    expect(cache.get("b")).toBeUndefined();
    expect(cache.get("a")).toEqual(entry("a2"));
    expect(cache.get("c")).toEqual(entry("c"));
  });

  it("rejects invalid capacities", () => {
    expect(() => new BoundedLruCache(0)).toThrow();
    expect(() => new BoundedLruCache(-1)).toThrow();
    expect(() => new BoundedLruCache(Number.NaN)).toThrow();
  });
});

describe("Flappy getCachedCanvasGradient LRU bounds", () => {
  beforeEach(() => {
    resetFlappyCanvasGradientCache();
  });

  it("reuses cached gradients per key and calls the factory once per miss", () => {
    const ctx = makeContext();
    const factory = jest.fn(makeGradient);
    const first = getCachedCanvasGradient(ctx, "bird_0", factory);
    const second = getCachedCanvasGradient(ctx, "bird_0", factory);

    expect(first).toBe(second);
    expect(factory).toHaveBeenCalledTimes(1);
  });

  it("evicts least recently used entries on overflow instead of clearing the cache", () => {
    const ctx = makeContext();
    const cap = FLAPPY_VISUAL_CACHE_MAX_ENTRIES;
    for (let i = 0; i < cap; i++) {
      getCachedCanvasGradient(ctx, `key_${i}`, makeGradient);
    }
    const kept = getCachedCanvasGradient(ctx, "key_0", () => {
      throw new Error("cached key must not be recomputed");
    });
    expect(kept).toBeDefined();

    getCachedCanvasGradient(ctx, "overflow", makeGradient);

    const recompute = jest.fn(makeGradient);
    getCachedCanvasGradient(ctx, "key_1", recompute);
    expect(recompute).toHaveBeenCalledTimes(1);
    expect(
      getCachedCanvasGradient(ctx, "key_0", () => {
        throw new Error("recently used key must survive churn");
      })
    ).toBe(kept);
  });

  it("keeps the cache bounded when the same key is requested repeatedly", () => {
    const ctx = makeContext();
    const cap = FLAPPY_VISUAL_CACHE_MAX_ENTRIES;
    for (let i = 0; i < cap; i++) {
      getCachedCanvasGradient(ctx, `key_${i}`, makeGradient);
    }
    for (let i = 0; i < 100; i++) {
      getCachedCanvasGradient(ctx, "key_0", () => {
        throw new Error("cached key must not be recomputed");
      });
    }
    const neighbour = jest.fn(makeGradient);
    getCachedCanvasGradient(ctx, "key_1", neighbour);
    expect(neighbour).not.toHaveBeenCalled();
  });

  it("still clears the canvas gradient cache when the rendering context changes", () => {
    const ctxA = makeContext();
    const ctxB = makeContext();
    const factory = jest.fn(makeGradient);

    const first = getCachedCanvasGradient(ctxA, "shared", factory);
    expect(getCachedCanvasGradient(ctxA, "shared", factory)).toBe(first);
    expect(factory).toHaveBeenCalledTimes(1);

    const second = getCachedCanvasGradient(ctxB, "shared", factory);
    expect(second).not.toBe(first);
    expect(factory).toHaveBeenCalledTimes(2);

    const third = getCachedCanvasGradient(ctxA, "shared", factory);
    expect(third).not.toBe(first);
    expect(factory).toHaveBeenCalledTimes(3);
  });
});

describe("Flappy getCachedSkiaShader LRU bounds", () => {
  beforeEach(() => {
    resetFlappySkiaShaderCache();
  });

  it("caches non-null shaders and never caches null results", () => {
    const nullFactory = jest.fn(() => null);
    expect(getCachedSkiaShader("missing", nullFactory)).toBeNull();
    expect(getCachedSkiaShader("missing", nullFactory)).toBeNull();
    expect(nullFactory).toHaveBeenCalledTimes(2);

    const shaderFactory = jest.fn(makeShader);
    const first = getCachedSkiaShader("shader", shaderFactory);
    expect(first).not.toBeNull();
    expect(getCachedSkiaShader("shader", shaderFactory)).toBe(first);
    expect(shaderFactory).toHaveBeenCalledTimes(1);
  });

  it("evicts least recently used shaders on overflow and keeps the cache bounded", () => {
    const cap = FLAPPY_VISUAL_CACHE_MAX_ENTRIES;
    for (let i = 0; i < cap; i++) {
      getCachedSkiaShader(`key_${i}`, makeShader);
    }
    const kept = getCachedSkiaShader("key_0", () => {
      throw new Error("cached key must not be recomputed");
    });
    expect(kept).not.toBeNull();

    getCachedSkiaShader("overflow", makeShader);

    const recompute = jest.fn(makeShader);
    getCachedSkiaShader("key_1", recompute);
    expect(recompute).toHaveBeenCalledTimes(1);
    expect(
      getCachedSkiaShader("key_0", () => {
        throw new Error("recently used key must survive churn");
      })
    ).toBe(kept);
  });

  it("reuses hot keys without triggering further evictions", () => {
    const cap = FLAPPY_VISUAL_CACHE_MAX_ENTRIES;
    for (let i = 0; i < cap; i++) {
      getCachedSkiaShader(`key_${i}`, makeShader);
    }
    for (let i = 0; i < 100; i++) {
      getCachedSkiaShader("key_0", () => {
        throw new Error("cached key must not be recomputed");
      });
    }
    const neighbour = jest.fn(makeShader);
    getCachedSkiaShader("key_1", neighbour);
    expect(neighbour).not.toHaveBeenCalled();
  });
});
