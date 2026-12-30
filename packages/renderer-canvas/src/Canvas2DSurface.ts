import type {
  IRenderSurface2D,
  SurfaceBlendMode,
  SurfaceColorStop,
  SurfacePoint2D,
  SurfaceTextOptions,
} from "@arcadekernel/renderer-2d";

const DEFAULT_LAYER_CACHE_LIMIT = 32;
const EMPTY_DASH: number[] = [];

type CanvasLayerBacking = {
  readonly width: number;
  readonly height: number;
  readonly source: CanvasImageSource;
};

/**
 * Structural subset of `CanvasRenderingContext2D` / `OffscreenCanvasRenderingContext2D`
 * consumed by {@link Canvas2DSurface}.
 * @public
 */
export type Canvas2DLikeContext = Pick<
  CanvasRenderingContext2D,
  | "save"
  | "restore"
  | "translate"
  | "rotate"
  | "scale"
  | "beginPath"
  | "rect"
  | "clip"
  | "globalAlpha"
  | "globalCompositeOperation"
  | "fillStyle"
  | "strokeStyle"
  | "lineWidth"
  | "setLineDash"
  | "createLinearGradient"
  | "createRadialGradient"
  | "fillRect"
  | "strokeRect"
  | "arc"
  | "fill"
  | "stroke"
  | "moveTo"
  | "lineTo"
  | "closePath"
  | "font"
  | "textAlign"
  | "textBaseline"
  | "fillText"
  | "drawImage"
>;

/**
 * Factory creating an offscreen 2D canvas + context pair for {@link Canvas2DSurface.drawCachedLayer}.
 * @public
 */
export type CanvasLayerFactory = (
  width: number,
  height: number
) => { source: CanvasImageSource; ctx: Canvas2DLikeContext } | null;

function createDefaultLayerFactory(): CanvasLayerFactory {
  return (width, height) => {
    const w = Math.max(1, Math.ceil(width));
    const h = Math.max(1, Math.ceil(height));
    if (typeof OffscreenCanvas !== "undefined") {
      const offscreen = new OffscreenCanvas(w, h);
      const ctx = offscreen.getContext("2d");
      if (ctx) {
        return { source: offscreen, ctx };
      }
    }
    if (typeof document !== "undefined" && typeof document.createElement === "function") {
      const el = document.createElement("canvas");
      el.width = w;
      el.height = h;
      const ctx = el.getContext("2d");
      if (ctx) {
        return { source: el, ctx };
      }
    }
    return null;
  };
}

/**
 * Configuration options for {@link Canvas2DSurface}.
 * @public
 */
export interface Canvas2DSurfaceOptions {
  readonly maxCachedLayers?: number;
  readonly layerFactory?: CanvasLayerFactory;
}

/**
 * HTML5 Canvas 2D implementation of {@link IRenderSurface2D} (ADR-027).
 *
 * @remarks
 * Designed to avoid per-draw allocations and keep WebGL2 lighting/post-process
 * hooks outside the surface contract so Web shaders can compose cleanly around it.
 * @public
 */
export class Canvas2DSurface implements IRenderSurface2D {
  private ctx: Canvas2DLikeContext;
  private readonly maxCachedLayers: number;
  private readonly layerFactory: CanvasLayerFactory;
  private readonly layerCache = new Map<string, CanvasLayerBacking>();

  constructor(ctx: Canvas2DLikeContext, options: Canvas2DSurfaceOptions = {}) {
    this.ctx = ctx;
    this.maxCachedLayers = Math.max(0, options.maxCachedLayers ?? DEFAULT_LAYER_CACHE_LIMIT);
    this.layerFactory = options.layerFactory ?? createDefaultLayerFactory();
  }

  /** Rebinds the underlying 2D context for frame reuse without recreating the surface or layer cache. */
  public setContext(ctx: Canvas2DLikeContext): void {
    this.ctx = ctx;
  }

  /** Releases cached offscreen layers. */
  public dispose(): void {
    this.layerCache.clear();
  }

  public save(): void {
    this.ctx.save();
  }

  public restore(): void {
    this.ctx.restore();
  }

  public translate(x: number, y: number): void {
    this.ctx.translate(x, y);
  }

  public rotate(radians: number): void {
    this.ctx.rotate(radians);
  }

  public scale(sx: number, sy = sx): void {
    this.ctx.scale(sx, sy);
  }

  public clipRect(x: number, y: number, width: number, height: number): void {
    this.ctx.beginPath();
    this.ctx.rect(x, y, width, height);
    this.ctx.clip();
  }

  public setAlpha(alpha: number): void {
    this.ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  }

  public setBlendMode(mode: SurfaceBlendMode): void {
    if (mode === "add") {
      this.ctx.globalCompositeOperation = "lighter";
    } else if (mode === "multiply") {
      this.ctx.globalCompositeOperation = "multiply";
    } else {
      this.ctx.globalCompositeOperation = "source-over";
    }
  }

  public setFill(color: string): void {
    this.ctx.fillStyle = color;
  }

  public setStroke(color: string, width: number, dash?: readonly number[]): void {
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = width;
    if (typeof this.ctx.setLineDash === "function") {
      this.ctx.setLineDash(dash && dash.length > 0 ? (dash as number[]) : EMPTY_DASH);
    }
  }

  public setLinearGradient(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    stops: readonly SurfaceColorStop[]
  ): void {
    const grad = this.ctx.createLinearGradient(x0, y0, x1, y1);
    for (let i = 0; i < stops.length; i++) {
      grad.addColorStop(stops[i][0], stops[i][1]);
    }
    this.ctx.fillStyle = grad;
  }

  public setRadialGradient(
    cx: number,
    cy: number,
    r0: number,
    r1: number,
    stops: readonly SurfaceColorStop[]
  ): void {
    const grad = this.ctx.createRadialGradient(cx, cy, r0, cx, cy, r1);
    for (let i = 0; i < stops.length; i++) {
      grad.addColorStop(stops[i][0], stops[i][1]);
    }
    this.ctx.fillStyle = grad;
  }

  public fillRect(x: number, y: number, width: number, height: number): void {
    this.ctx.fillRect(x, y, width, height);
  }

  public strokeRect(x: number, y: number, width: number, height: number): void {
    this.ctx.strokeRect(x, y, width, height);
  }

  public fillCircle(cx: number, cy: number, radius: number): void {
    if (radius <= 0) return;
    this.ctx.beginPath();
    this.ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    this.ctx.fill();
  }

  public strokeCircle(cx: number, cy: number, radius: number): void {
    if (radius <= 0) return;
    this.ctx.beginPath();
    this.ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    this.ctx.stroke();
  }

  public drawLine(x0: number, y0: number, x1: number, y1: number): void {
    this.ctx.beginPath();
    this.ctx.moveTo(x0, y0);
    this.ctx.lineTo(x1, y1);
    this.ctx.stroke();
  }

  public fillPolygon(points: readonly SurfacePoint2D[], count = points.length): void {
    const n = Math.min(count, points.length);
    if (n < 3) return;
    this.ctx.beginPath();
    this.ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < n; i++) {
      this.ctx.lineTo(points[i].x, points[i].y);
    }
    this.ctx.closePath();
    this.ctx.fill();
  }

  public strokePolygon(
    points: readonly SurfacePoint2D[],
    closed = true,
    count = points.length
  ): void {
    const n = Math.min(count, points.length);
    if (n < 2) return;
    this.ctx.beginPath();
    this.ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < n; i++) {
      this.ctx.lineTo(points[i].x, points[i].y);
    }
    if (closed) {
      this.ctx.closePath();
    }
    this.ctx.stroke();
  }

  public strokeArc(
    cx: number,
    cy: number,
    radius: number,
    startAngle: number,
    endAngle: number
  ): void {
    if (radius <= 0) return;
    this.ctx.beginPath();
    this.ctx.arc(cx, cy, radius, startAngle, endAngle);
    this.ctx.stroke();
  }

  public drawText(text: string, x: number, y: number, options?: SurfaceTextOptions): void {
    if (options?.font) this.ctx.font = options.font;
    if (options?.align) this.ctx.textAlign = options.align;
    if (options?.baseline) this.ctx.textBaseline = options.baseline;
    this.ctx.fillText(text, x, y);
  }

  public fillCirclesBatch(
    xs: ArrayLike<number>,
    ys: ArrayLike<number>,
    radii: ArrayLike<number>,
    count: number,
    color?: string
  ): void {
    if (count <= 0) return;
    if (color !== undefined) {
      this.ctx.fillStyle = color;
    }
    this.ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const r = radii[i];
      if (r <= 0) continue;
      const x = xs[i];
      const y = ys[i];
      this.ctx.moveTo(x + r, y);
      this.ctx.arc(x, y, r, 0, Math.PI * 2);
    }
    this.ctx.fill();
  }

  public drawCachedLayer(
    key: string,
    width: number,
    height: number,
    drawFn: (layerSurface: IRenderSurface2D) => void
  ): void {
    if (this.maxCachedLayers === 0) {
      drawFn(this);
      return;
    }

    const cached = this.layerCache.get(key);
    if (cached && cached.width === width && cached.height === height) {
      // Refresh LRU insertion order
      this.layerCache.delete(key);
      this.layerCache.set(key, cached);
      this.ctx.drawImage(cached.source, 0, 0);
      return;
    }

    const created = this.layerFactory(width, height);
    if (!created) {
      drawFn(this);
      return;
    }

    const subSurface = new Canvas2DSurface(created.ctx, { maxCachedLayers: 0 });
    drawFn(subSurface);

    if (this.layerCache.size >= this.maxCachedLayers) {
      const oldestKey = this.layerCache.keys().next().value;
      if (oldestKey !== undefined) {
        this.layerCache.delete(oldestKey);
      }
    }

    this.layerCache.set(key, { width, height, source: created.source });
    this.ctx.drawImage(created.source, 0, 0);
  }
}
