import type {
  IRenderSurface2D,
  SurfaceBlendMode,
  SurfaceColorStop,
  SurfacePoint2D,
  SurfaceTextOptions,
} from "@arcadekernel/renderer-2d";
import {
  BlendMode,
  ClipOp,
  PaintStyle,
  Skia,
  StrokeCap,
  StrokeJoin,
  TileMode,
  type SkCanvas,
  type SkColor,
  type SkFont,
  type SkPaint,
  type SkPath,
  type SkPicture,
} from "@shopify/react-native-skia";

const RAD_TO_DEG = 180 / Math.PI;
const DEFAULT_COLOR_CACHE_LIMIT = 128;
const DEFAULT_PICTURE_CACHE_LIMIT = 32;
const DEFAULT_FONT_SIZE = 14;

interface SavedSurfaceStyle {
  alpha: number;
  blendMode: SurfaceBlendMode;
}

interface CachedPictureEntry {
  readonly width: number;
  readonly height: number;
  readonly picture: SkPicture;
}

function toSkiaBlendMode(mode: SurfaceBlendMode): BlendMode {
  if (mode === "add") return BlendMode.Plus;
  if (mode === "multiply") return BlendMode.Multiply;
  return BlendMode.SrcOver;
}

function parseFontSize(fontSpec?: string): number {
  if (!fontSpec) return DEFAULT_FONT_SIZE;
  const match = /(\d+(?:\.\d+)?)\s*px/i.exec(fontSpec);
  if (!match) return DEFAULT_FONT_SIZE;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_FONT_SIZE;
}

/**
 * Configuration options for {@link SkiaSurface}.
 * @public
 */
export interface SkiaSurfaceOptions {
  readonly maxColorCache?: number;
  readonly maxCachedLayers?: number;
}

/**
 * `@shopify/react-native-skia` implementation of {@link IRenderSurface2D} (ADR-027).
 *
 * @remarks
 * Reuses a single fill `SkPaint`, stroke `SkPaint`, scratch `SkPath`, and bounded LRU
 * caches for `SkColor`, `SkFont`, and `SkPicture` (`drawCachedLayer`) to minimize
 * JS↔JSI allocations on Hermes.
 * @public
 */
export class SkiaSurface implements IRenderSurface2D {
  private canvas: SkCanvas;
  private readonly fillPaint: SkPaint;
  private readonly strokePaint: SkPaint;
  private readonly scratchPath: SkPath;
  private readonly maxColorCache: number;
  private readonly maxCachedLayers: number;

  private readonly colorCache = new Map<string, SkColor>();
  private readonly fontCache = new Map<number, SkFont>();
  private readonly pictureCache = new Map<string, CachedPictureEntry>();
  private readonly styleStack: SavedSurfaceStyle[] = [];

  private currentAlpha = 1;
  private currentBlendMode: SurfaceBlendMode = "normal";

  constructor(canvas: SkCanvas, options: SkiaSurfaceOptions = {}) {
    this.canvas = canvas;
    this.maxColorCache = Math.max(8, options.maxColorCache ?? DEFAULT_COLOR_CACHE_LIMIT);
    this.maxCachedLayers = Math.max(0, options.maxCachedLayers ?? DEFAULT_PICTURE_CACHE_LIMIT);

    this.fillPaint = Skia.Paint();
    this.fillPaint.setStyle(PaintStyle.Fill);
    this.fillPaint.setAntiAlias(true);

    this.strokePaint = Skia.Paint();
    this.strokePaint.setStyle(PaintStyle.Stroke);
    this.strokePaint.setStrokeCap(StrokeCap.Round);
    this.strokePaint.setStrokeJoin(StrokeJoin.Round);
    this.strokePaint.setAntiAlias(true);

    this.scratchPath = Skia.Path.Make();
  }

  /** Rebinds the underlying `SkCanvas` for frame reuse without recreating pooled paints or caches. */
  public setCanvas(canvas: SkCanvas): void {
    this.canvas = canvas;
    this.styleStack.length = 0;
    this.currentAlpha = 1;
    this.currentBlendMode = "normal";
    this.applyAlphaAndBlend();
  }

  /** Releases cached `SkPicture` instances and native resources owned by this surface. */
  public dispose(): void {
    this.pictureCache.forEach((entry) => {
      entry.picture.dispose?.();
    });
    this.pictureCache.clear();
    this.colorCache.clear();
    this.fontCache.clear();
  }

  private getColor(color: string): SkColor {
    const existing = this.colorCache.get(color);
    if (existing !== undefined) return existing;

    if (this.colorCache.size >= this.maxColorCache) {
      const oldestKey = this.colorCache.keys().next().value;
      if (oldestKey !== undefined) {
        this.colorCache.delete(oldestKey);
      }
    }
    const parsed = Skia.Color(color);
    this.colorCache.set(color, parsed);
    return parsed;
  }

  private getFont(size: number): SkFont | null {
    const existing = this.fontCache.get(size);
    if (existing) return existing;
    if (typeof Skia.Font !== "function") return null;
    const font = Skia.Font(undefined, size);
    this.fontCache.set(size, font);
    return font;
  }

  private applyAlphaAndBlend(): void {
    const skBlend = toSkiaBlendMode(this.currentBlendMode);
    this.fillPaint.setAlphaf(this.currentAlpha);
    this.fillPaint.setBlendMode(skBlend);
    this.strokePaint.setAlphaf(this.currentAlpha);
    this.strokePaint.setBlendMode(skBlend);
  }

  public save(): void {
    this.canvas.save();
    this.styleStack.push({
      alpha: this.currentAlpha,
      blendMode: this.currentBlendMode,
    });
  }

  public restore(): void {
    this.canvas.restore();
    const prev = this.styleStack.pop();
    if (prev) {
      this.currentAlpha = prev.alpha;
      this.currentBlendMode = prev.blendMode;
      this.applyAlphaAndBlend();
    }
  }

  public translate(x: number, y: number): void {
    this.canvas.translate(x, y);
  }

  public rotate(radians: number): void {
    this.canvas.rotate(radians * RAD_TO_DEG, 0, 0);
  }

  public scale(sx: number, sy = sx): void {
    this.canvas.scale(sx, sy);
  }

  public clipRect(x: number, y: number, width: number, height: number): void {
    this.canvas.clipRect(Skia.XYWHRect(x, y, width, height), ClipOp.Intersect, true);
  }

  public setAlpha(alpha: number): void {
    this.currentAlpha = Math.max(0, Math.min(1, alpha));
    this.fillPaint.setAlphaf(this.currentAlpha);
    this.strokePaint.setAlphaf(this.currentAlpha);
  }

  public setBlendMode(mode: SurfaceBlendMode): void {
    this.currentBlendMode = mode;
    const skBlend = toSkiaBlendMode(mode);
    this.fillPaint.setBlendMode(skBlend);
    this.strokePaint.setBlendMode(skBlend);
  }

  public setFill(color: string): void {
    this.fillPaint.setShader(null);
    this.fillPaint.setColor(this.getColor(color));
    this.fillPaint.setAlphaf(this.currentAlpha);
  }

  public setStroke(color: string, width: number, dash?: readonly number[]): void {
    this.strokePaint.setShader(null);
    this.strokePaint.setColor(this.getColor(color));
    this.strokePaint.setStrokeWidth(width);
    this.strokePaint.setAlphaf(this.currentAlpha);

    if (dash && dash.length > 0 && typeof Skia.PathEffect?.MakeDash === "function") {
      this.strokePaint.setPathEffect(Skia.PathEffect.MakeDash(dash as number[], 0));
    } else {
      this.strokePaint.setPathEffect(null);
    }
  }

  public setLinearGradient(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    stops: readonly SurfaceColorStop[]
  ): void {
    if (stops.length === 0) return;
    const colors: SkColor[] = [];
    const positions: number[] = [];
    for (let i = 0; i < stops.length; i++) {
      positions.push(stops[i][0]);
      colors.push(this.getColor(stops[i][1]));
    }
    const shader = Skia.Shader.MakeLinearGradient(
      Skia.Point(x0, y0),
      Skia.Point(x1, y1),
      colors,
      positions,
      TileMode.Clamp
    );
    this.fillPaint.setShader(shader);
    this.fillPaint.setAlphaf(this.currentAlpha);
  }

  public setRadialGradient(
    cx: number,
    cy: number,
    _r0: number,
    r1: number,
    stops: readonly SurfaceColorStop[]
  ): void {
    if (stops.length === 0 || r1 <= 0) return;
    const colors: SkColor[] = [];
    const positions: number[] = [];
    for (let i = 0; i < stops.length; i++) {
      positions.push(stops[i][0]);
      colors.push(this.getColor(stops[i][1]));
    }
    const shader = Skia.Shader.MakeRadialGradient(
      Skia.Point(cx, cy),
      r1,
      colors,
      positions,
      TileMode.Clamp
    );
    this.fillPaint.setShader(shader);
    this.fillPaint.setAlphaf(this.currentAlpha);
  }

  public fillRect(x: number, y: number, width: number, height: number): void {
    this.canvas.drawRect(Skia.XYWHRect(x, y, width, height), this.fillPaint);
  }

  public strokeRect(x: number, y: number, width: number, height: number): void {
    this.canvas.drawRect(Skia.XYWHRect(x, y, width, height), this.strokePaint);
  }

  public fillCircle(cx: number, cy: number, radius: number): void {
    if (radius <= 0) return;
    this.canvas.drawCircle(cx, cy, radius, this.fillPaint);
  }

  public strokeCircle(cx: number, cy: number, radius: number): void {
    if (radius <= 0) return;
    this.canvas.drawCircle(cx, cy, radius, this.strokePaint);
  }

  public drawLine(x0: number, y0: number, x1: number, y1: number): void {
    this.canvas.drawLine(x0, y0, x1, y1, this.strokePaint);
  }

  public fillPolygon(points: readonly SurfacePoint2D[], count = points.length): void {
    const n = Math.min(count, points.length);
    if (n < 3) return;
    this.scratchPath.reset();
    this.scratchPath.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < n; i++) {
      this.scratchPath.lineTo(points[i].x, points[i].y);
    }
    this.scratchPath.close();
    this.canvas.drawPath(this.scratchPath, this.fillPaint);
  }

  public strokePolygon(
    points: readonly SurfacePoint2D[],
    closed = true,
    count = points.length
  ): void {
    const n = Math.min(count, points.length);
    if (n < 2) return;
    this.scratchPath.reset();
    this.scratchPath.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < n; i++) {
      this.scratchPath.lineTo(points[i].x, points[i].y);
    }
    if (closed) {
      this.scratchPath.close();
    }
    this.canvas.drawPath(this.scratchPath, this.strokePaint);
  }

  public strokeArc(
    cx: number,
    cy: number,
    radius: number,
    startAngle: number,
    endAngle: number
  ): void {
    if (radius <= 0) return;
    const sweepDeg = (endAngle - startAngle) * RAD_TO_DEG;
    this.canvas.drawArc(
      Skia.XYWHRect(cx - radius, cy - radius, radius * 2, radius * 2),
      startAngle * RAD_TO_DEG,
      sweepDeg,
      false,
      this.strokePaint
    );
  }

  public drawText(text: string, x: number, y: number, options?: SurfaceTextOptions): void {
    const size = parseFontSize(options?.font);
    const font = this.getFont(size);
    if (!font) return;

    let drawX = x;
    if (options?.align === "center" || options?.align === "right") {
      const measured = font.measureText?.(text);
      const width = measured?.width ?? 0;
      drawX = options.align === "center" ? x - width * 0.5 : x - width;
    }
    let drawY = y;
    if (options?.baseline === "top") {
      drawY = y + size;
    } else if (options?.baseline === "middle") {
      drawY = y + size * 0.35;
    }

    this.canvas.drawText(text, drawX, drawY, this.fillPaint, font);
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
      this.setFill(color);
    }
    for (let i = 0; i < count; i++) {
      const r = radii[i];
      if (r <= 0) continue;
      this.canvas.drawCircle(xs[i], ys[i], r, this.fillPaint);
    }
  }

  public drawCachedLayer(
    key: string,
    width: number,
    height: number,
    drawFn: (layerSurface: IRenderSurface2D) => void
  ): void {
    if (this.maxCachedLayers === 0 || typeof Skia.PictureRecorder !== "function") {
      drawFn(this);
      return;
    }

    const existing = this.pictureCache.get(key);
    if (existing && existing.width === width && existing.height === height) {
      this.pictureCache.delete(key);
      this.pictureCache.set(key, existing);
      this.canvas.drawPicture(existing.picture);
      return;
    }

    const recorder = Skia.PictureRecorder();
    const recordCanvas = recorder.beginRecording(Skia.XYWHRect(0, 0, width, height));
    const subSurface = new SkiaSurface(recordCanvas, {
      maxColorCache: this.maxColorCache,
      maxCachedLayers: 0,
    });
    drawFn(subSurface);
    const picture = recorder.finishRecordingAsPicture();

    if (this.pictureCache.size >= this.maxCachedLayers) {
      const oldestKey = this.pictureCache.keys().next().value;
      if (oldestKey !== undefined) {
        const evicted = this.pictureCache.get(oldestKey);
        evicted?.picture.dispose?.();
        this.pictureCache.delete(oldestKey);
      }
    }

    this.pictureCache.set(key, { width, height, picture });
    this.canvas.drawPicture(picture);
  }
}
