/**
 * Minimal, zero-allocation immediate 2D surface contract shared between
 * Canvas 2D (Web) and Skia (React Native) adapters (ADR-027).
 * @packageDocumentation
 */

/** Blend modes supported across both Canvas 2D and Skia backends. @public */
export type SurfaceBlendMode = "normal" | "add" | "multiply";

/** 2D vertex coordinate accepted by polygon primitives. @public */
export interface SurfacePoint2D {
  readonly x: number;
  readonly y: number;
}

/** Gradient color stop `[offset, color]`. @public */
export type SurfaceColorStop = readonly [number, string];

/** Horizontal text alignment options. @public */
export type SurfaceTextAlign = "left" | "center" | "right";

/** Vertical text baseline options. @public */
export type SurfaceTextBaseline = "top" | "middle" | "bottom" | "alphabetic";

/** Text rendering style options. @public */
export interface SurfaceTextOptions {
  readonly font?: string;
  readonly align?: SurfaceTextAlign;
  readonly baseline?: SurfaceTextBaseline;
}

/**
 * Backend-agnostic immediate 2D drawing surface.
 *
 * @remarks
 * Designed around stateful style setters (`setFill`, `setStroke`, `setAlpha`, `setBlendMode`)
 * and typed-array batching (`fillCirclesBatch`) so adapters can reuse native `SkPaint`/`SkPath`
 * instances without per-draw allocations.
 * @public
 */
export interface IRenderSurface2D {
  save(): void;
  restore(): void;
  translate(x: number, y: number): void;
  rotate(radians: number): void;
  scale(sx: number, sy?: number): void;
  clipRect(x: number, y: number, width: number, height: number): void;

  setAlpha(alpha: number): void;
  setBlendMode(mode: SurfaceBlendMode): void;
  setFill(color: string): void;
  setStroke(color: string, width: number, dash?: readonly number[]): void;
  setLinearGradient(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    stops: readonly SurfaceColorStop[]
  ): void;
  setRadialGradient(
    cx: number,
    cy: number,
    r0: number,
    r1: number,
    stops: readonly SurfaceColorStop[]
  ): void;

  fillRect(x: number, y: number, width: number, height: number): void;
  strokeRect(x: number, y: number, width: number, height: number): void;
  fillCircle(cx: number, cy: number, radius: number): void;
  strokeCircle(cx: number, cy: number, radius: number): void;
  drawLine(x0: number, y0: number, x1: number, y1: number): void;
  fillPolygon(points: readonly SurfacePoint2D[], count?: number): void;
  strokePolygon(points: readonly SurfacePoint2D[], closed?: boolean, count?: number): void;
  strokeArc(cx: number, cy: number, radius: number, startAngle: number, endAngle: number): void;
  drawText(text: string, x: number, y: number, options?: SurfaceTextOptions): void;

  /** Hot-path batched circle fills (e.g. dust, sparks, exhaust) avoiding per-particle JS↔native overhead. */
  fillCirclesBatch(
    xs: ArrayLike<number>,
    ys: ArrayLike<number>,
    radii: ArrayLike<number>,
    count: number,
    color?: string
  ): void;

  /**
   * Static offscreen/GPU layer cache (e.g., offscreen canvas on Web, SkPicture on Skia).
   * Implementations cache the rendered output keyed by `key` and re-record only when `key` changes.
   */
  drawCachedLayer(
    key: string,
    width: number,
    height: number,
    drawFn: (layerSurface: IRenderSurface2D) => void
  ): void;
}
