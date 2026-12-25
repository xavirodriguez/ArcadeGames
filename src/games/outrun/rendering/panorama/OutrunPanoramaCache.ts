import { Skia } from "../../../shared/rendering/SkiaContext";
import type { SkCanvas, SkImage } from "../../../shared/rendering/SkiaContext";
import type { OutrunPanoramaScene } from "./OutrunPanoramaTypes";

export const OUTRUN_PANORAMA_CACHE_MAX_ENTRIES = 12;
export const OUTRUN_PANORAMA_CACHE_MAX_BYTES = 16 * 1024 * 1024;

interface CacheNode<T> {
  value: T;
  bytes: number;
}

/**
 * Bounded LRU cache enforcing both entry count and estimated RGBA byte budget.
 * Invokes `onEvict` whenever an entry is evicted or cleared so native Skia images are disposed.
 */
export class BoundedByteLruCache<T> {
  private readonly entries = new Map<string, CacheNode<T>>();
  private currentBytes = 0;

  constructor(
    private readonly maxEntries: number,
    private readonly maxBytes: number,
    private readonly onEvict?: (value: T) => void
  ) {
    if (!Number.isFinite(maxEntries) || maxEntries <= 0) {
      throw new Error(`BoundedByteLruCache maxEntries must be positive; got ${maxEntries}`);
    }
    if (!Number.isFinite(maxBytes) || maxBytes <= 0) {
      throw new Error(`BoundedByteLruCache maxBytes must be positive; got ${maxBytes}`);
    }
  }

  get size(): number {
    return this.entries.size;
  }

  get totalBytes(): number {
    return this.currentBytes;
  }

  get(key: string): T | undefined {
    const node = this.entries.get(key);
    if (!node) return undefined;
    this.entries.delete(key);
    this.entries.set(key, node);
    return node.value;
  }

  set(key: string, value: T, bytes: number): void {
    const safeBytes = Math.max(0, Math.floor(bytes));
    const existing = this.entries.get(key);
    if (existing) {
      this.currentBytes -= existing.bytes;
      this.entries.delete(key);
      if (existing.value !== value) this.onEvict?.(existing.value);
    }
    this.entries.set(key, { value, bytes: safeBytes });
    this.currentBytes += safeBytes;

    while (this.entries.size > this.maxEntries || (this.currentBytes > this.maxBytes && this.entries.size > 1)) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey === undefined) break;
      const oldest = this.entries.get(oldestKey);
      this.entries.delete(oldestKey);
      if (oldest) {
        this.currentBytes -= oldest.bytes;
        this.onEvict?.(oldest.value);
      }
    }
  }

  clear(): void {
    for (const node of this.entries.values()) {
      this.onEvict?.(node.value);
    }
    this.entries.clear();
    this.currentBytes = 0;
  }
}

export type OutrunCanvasOffscreenSurface = HTMLCanvasElement | OffscreenCanvas;

function estimateRgbaBytes(width: number, height: number): number {
  return Math.max(1, width) * Math.max(1, height) * 4;
}

function createCanvasSurface(width: number, height: number): OutrunCanvasOffscreenSurface | null {
  if (typeof OffscreenCanvas !== "undefined") {
    return new OffscreenCanvas(width, height);
  }
  if (typeof document !== "undefined" && typeof document.createElement === "function") {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }
  return null;
}

/** Renders declarative panorama primitives onto any Canvas 2D context. */
export function drawPanoramaPrimitivesCanvas(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  scene: OutrunPanoramaScene
): void {
  const h = scene.height;
  for (const prim of scene.primitives) {
    ctx.save();
    ctx.globalAlpha = prim.alpha;
    ctx.fillStyle = prim.color;
    switch (prim.kind) {
      case "band":
        ctx.fillRect(0, prim.y, scene.width, prim.height);
        break;
      case "rect":
        ctx.fillRect(prim.x, prim.y, prim.width, prim.height);
        break;
      case "oval":
        ctx.beginPath();
        ctx.ellipse(prim.cx, prim.cy, prim.rx, prim.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      case "polygon":
        if (prim.points.length >= 3) {
          ctx.beginPath();
          ctx.moveTo(prim.points[0]!.x, h - prim.points[0]!.height);
          for (let i = 1; i < prim.points.length; i++) {
            const pt = prim.points[i]!;
            ctx.lineTo(pt.x, h - pt.height);
          }
          ctx.closePath();
          ctx.fill();
        }
        break;
    }
    ctx.restore();
  }
}

/** Renders declarative panorama primitives onto a Skia canvas. */
export function drawPanoramaPrimitivesSkia(canvas: SkCanvas, scene: OutrunPanoramaScene): void {
  if (!Skia) return;
  const h = scene.height;
  const paint = Skia.Paint();
  paint.setStyle(Skia.PaintStyle.Fill);
  for (const prim of scene.primitives) {
    paint.setColor(Skia.Color(prim.color));
    paint.setAlphaf(prim.alpha);
    switch (prim.kind) {
      case "band":
        canvas.drawRect(Skia.XYWHRect(0, prim.y, scene.width, prim.height), paint);
        break;
      case "rect":
        canvas.drawRect(Skia.XYWHRect(prim.x, prim.y, prim.width, prim.height), paint);
        break;
      case "oval":
        canvas.drawOval(
          Skia.XYWHRect(prim.cx - prim.rx, prim.cy - prim.ry, prim.rx * 2, prim.ry * 2),
          paint
        );
        break;
      case "polygon":
        if (prim.points.length >= 3) {
          const path = Skia.Path.Make();
          path.moveTo(prim.points[0]!.x, h - prim.points[0]!.height);
          for (let i = 1; i < prim.points.length; i++) {
            const pt = prim.points[i]!;
            path.lineTo(pt.x, h - pt.height);
          }
          path.close();
          canvas.drawPath(path, paint);
        }
        break;
    }
  }
}

const canvasPanoramaCache = new BoundedByteLruCache<OutrunCanvasOffscreenSurface>(
  OUTRUN_PANORAMA_CACHE_MAX_ENTRIES,
  OUTRUN_PANORAMA_CACHE_MAX_BYTES
);

const skiaPanoramaCache = new BoundedByteLruCache<SkImage>(
  OUTRUN_PANORAMA_CACHE_MAX_ENTRIES,
  OUTRUN_PANORAMA_CACHE_MAX_BYTES,
  (img) => {
    const disposable = img as unknown as { dispose?: () => void };
    disposable.dispose?.();
  }
);

/** Returns or builds an offscreen Canvas bitmap for the given panorama scene, or `null` in headless. */
export function getCanvasPanoramaSurface(
  scene: OutrunPanoramaScene
): OutrunCanvasOffscreenSurface | null {
  const cached = canvasPanoramaCache.get(scene.cacheKey);
  if (cached) return cached;

  const surface = createCanvasSurface(scene.width, scene.height);
  if (!surface) return null;
  const ctx = surface.getContext("2d") as
    | CanvasRenderingContext2D
    | OffscreenCanvasRenderingContext2D
    | null;
  if (!ctx) return null;

  drawPanoramaPrimitivesCanvas(ctx, scene);
  canvasPanoramaCache.set(scene.cacheKey, surface, estimateRgbaBytes(scene.width, scene.height));
  return surface;
}

/** Returns or builds an offscreen Skia `SkImage` for the given panorama scene, or `null` in headless. */
export function getSkiaPanoramaImage(scene: OutrunPanoramaScene): SkImage | null {
  if (!Skia?.Surface?.MakeOffscreen) return null;
  const cached = skiaPanoramaCache.get(scene.cacheKey);
  if (cached) return cached;

  const surface = Skia.Surface.MakeOffscreen(scene.width, scene.height);
  if (!surface) return null;
  try {
    const canvas = surface.getCanvas();
    drawPanoramaPrimitivesSkia(canvas, scene);
    const image = surface.makeImageSnapshot();
    if (!image) return null;
    skiaPanoramaCache.set(scene.cacheKey, image, estimateRgbaBytes(scene.width, scene.height));
    return image;
  } finally {
    const disposable = surface as unknown as { dispose?: () => void };
    disposable.dispose?.();
  }
}

export function getOutrunPanoramaCacheStats(): {
  canvasEntries: number;
  canvasBytes: number;
  skiaEntries: number;
  skiaBytes: number;
} {
  return {
    canvasEntries: canvasPanoramaCache.size,
    canvasBytes: canvasPanoramaCache.totalBytes,
    skiaEntries: skiaPanoramaCache.size,
    skiaBytes: skiaPanoramaCache.totalBytes,
  };
}

export function clearOutrunPanoramaCaches(): void {
  canvasPanoramaCache.clear();
  skiaPanoramaCache.clear();
}
