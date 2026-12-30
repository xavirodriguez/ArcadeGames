import type {
  IRenderSurface2D,
  SurfaceBlendMode,
  SurfaceColorStop,
  SurfacePoint2D,
  SurfaceTextOptions,
} from "./IRenderSurface2D";

/** Recorded draw operation emitted by {@link MockRenderSurface2D}. @public */
export type RecordedSurfaceCommand =
  | { readonly kind: "save" }
  | { readonly kind: "restore" }
  | { readonly kind: "translate"; readonly x: number; readonly y: number }
  | { readonly kind: "rotate"; readonly radians: number }
  | { readonly kind: "scale"; readonly sx: number; readonly sy: number }
  | { readonly kind: "clipRect"; readonly x: number; readonly y: number; readonly width: number; readonly height: number }
  | { readonly kind: "setAlpha"; readonly alpha: number }
  | { readonly kind: "setBlendMode"; readonly mode: SurfaceBlendMode }
  | { readonly kind: "setFill"; readonly color: string }
  | { readonly kind: "setStroke"; readonly color: string; readonly width: number; readonly dash?: readonly number[] }
  | { readonly kind: "setLinearGradient"; readonly stops: readonly SurfaceColorStop[] }
  | { readonly kind: "setRadialGradient"; readonly stops: readonly SurfaceColorStop[] }
  | { readonly kind: "fillRect"; readonly x: number; readonly y: number; readonly width: number; readonly height: number }
  | { readonly kind: "strokeRect"; readonly x: number; readonly y: number; readonly width: number; readonly height: number }
  | { readonly kind: "fillCircle"; readonly cx: number; readonly cy: number; readonly radius: number }
  | { readonly kind: "strokeCircle"; readonly cx: number; readonly cy: number; readonly radius: number }
  | { readonly kind: "drawLine"; readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number }
  | { readonly kind: "fillPolygon"; readonly pointCount: number }
  | { readonly kind: "strokePolygon"; readonly pointCount: number; readonly closed: boolean }
  | { readonly kind: "strokeArc"; readonly cx: number; readonly cy: number; readonly radius: number }
  | { readonly kind: "drawText"; readonly text: string; readonly x: number; readonly y: number }
  | { readonly kind: "fillCirclesBatch"; readonly count: number; readonly color?: string }
  | { readonly kind: "drawCachedLayer"; readonly key: string; readonly cacheHit: boolean };

/**
 * Headless {@link IRenderSurface2D} implementation for Node/Jest verification of
 * shared rendering primitives and {@link VisualFXController} without DOM or Skia.
 * @public
 */
export class MockRenderSurface2D implements IRenderSurface2D {
  public readonly commands: RecordedSurfaceCommand[] = [];
  private readonly cachedKeys = new Set<string>();

  public clear(): void {
    this.commands.length = 0;
  }

  public clearCaches(): void {
    this.cachedKeys.clear();
  }

  public countByKind(kind: RecordedSurfaceCommand["kind"]): number {
    let count = 0;
    for (let i = 0; i < this.commands.length; i++) {
      if (this.commands[i].kind === kind) count++;
    }
    return count;
  }

  public save(): void {
    this.commands.push({ kind: "save" });
  }
  public restore(): void {
    this.commands.push({ kind: "restore" });
  }
  public translate(x: number, y: number): void {
    this.commands.push({ kind: "translate", x, y });
  }
  public rotate(radians: number): void {
    this.commands.push({ kind: "rotate", radians });
  }
  public scale(sx: number, sy = sx): void {
    this.commands.push({ kind: "scale", sx, sy });
  }
  public clipRect(x: number, y: number, width: number, height: number): void {
    this.commands.push({ kind: "clipRect", x, y, width, height });
  }
  public setAlpha(alpha: number): void {
    this.commands.push({ kind: "setAlpha", alpha });
  }
  public setBlendMode(mode: SurfaceBlendMode): void {
    this.commands.push({ kind: "setBlendMode", mode });
  }
  public setFill(color: string): void {
    this.commands.push({ kind: "setFill", color });
  }
  public setStroke(color: string, width: number, dash?: readonly number[]): void {
    this.commands.push({ kind: "setStroke", color, width, dash });
  }
  public setLinearGradient(
    _x0: number,
    _y0: number,
    _x1: number,
    _y1: number,
    stops: readonly SurfaceColorStop[]
  ): void {
    this.commands.push({ kind: "setLinearGradient", stops });
  }
  public setRadialGradient(
    _cx: number,
    _cy: number,
    _r0: number,
    _r1: number,
    stops: readonly SurfaceColorStop[]
  ): void {
    this.commands.push({ kind: "setRadialGradient", stops });
  }
  public fillRect(x: number, y: number, width: number, height: number): void {
    this.commands.push({ kind: "fillRect", x, y, width, height });
  }
  public strokeRect(x: number, y: number, width: number, height: number): void {
    this.commands.push({ kind: "strokeRect", x, y, width, height });
  }
  public fillCircle(cx: number, cy: number, radius: number): void {
    this.commands.push({ kind: "fillCircle", cx, cy, radius });
  }
  public strokeCircle(cx: number, cy: number, radius: number): void {
    this.commands.push({ kind: "strokeCircle", cx, cy, radius });
  }
  public drawLine(x0: number, y0: number, x1: number, y1: number): void {
    this.commands.push({ kind: "drawLine", x0, y0, x1, y1 });
  }
  public fillPolygon(points: readonly SurfacePoint2D[], count = points.length): void {
    this.commands.push({ kind: "fillPolygon", pointCount: count });
  }
  public strokePolygon(points: readonly SurfacePoint2D[], closed = true, count = points.length): void {
    this.commands.push({ kind: "strokePolygon", pointCount: count, closed });
  }
  public strokeArc(cx: number, cy: number, radius: number, _startAngle: number, _endAngle: number): void {
    this.commands.push({ kind: "strokeArc", cx, cy, radius });
  }
  public drawText(text: string, x: number, y: number, _options?: SurfaceTextOptions): void {
    this.commands.push({ kind: "drawText", text, x, y });
  }
  public fillCirclesBatch(
    _xs: ArrayLike<number>,
    _ys: ArrayLike<number>,
    _radii: ArrayLike<number>,
    count: number,
    color?: string
  ): void {
    this.commands.push({ kind: "fillCirclesBatch", count, color });
  }
  public drawCachedLayer(
    key: string,
    _width: number,
    _height: number,
    drawFn: (layerSurface: IRenderSurface2D) => void
  ): void {
    const cacheHit = this.cachedKeys.has(key);
    this.commands.push({ kind: "drawCachedLayer", key, cacheHit });
    if (!cacheHit) {
      this.cachedKeys.add(key);
      drawFn(this);
    }
  }
}
