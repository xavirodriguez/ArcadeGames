/**
 * Skia rendering adapter for shared renderer utilities.
 * Implements the platform-specific drawing operations for @shopify/react-native-skia.
 */

import { SkCanvas, Skia, ClipOp, SkPaint, PaintStyle } from "@shopify/react-native-skia";

/**
 * Minimal camera context required by the shared transform utility.
 */
type SkiaCameraContext = Pick<SkCanvas, "translate" | "scale">;

/**
 * Camera transform adapter for SkCanvas
 */
export const skiaCameraAdapter = {
  translate: (canvas: SkiaCameraContext, x: number, y: number): void => {
    canvas.translate(x, y);
  },
  scale: (canvas: SkiaCameraContext, x: number, y: number): void => {
    canvas.scale(x, y);
  },
};

/**
 * Entity transform adapter for SkCanvas
 */
export const skiaEntityAdapter = {
  translate: (canvas: SkCanvas, x: number, y: number): void => {
    canvas.translate(x, y);
  },
  rotate: (canvas: SkCanvas, rad: number): void => {
    // Skia rotate expects degrees
    canvas.rotate((rad * 180) / Math.PI, 0, 0);
  },
  scale: (canvas: SkCanvas, x: number, y: number): void => {
    canvas.scale(x, y);
  },
  save: (canvas: SkCanvas): void => {
    canvas.save();
  },
  restore: (canvas: SkCanvas): void => {
    canvas.restore();
  },
  setGlobalAlpha: (_canvas: SkCanvas, _alpha: number): void => {
    // Alpha is handled via paint.setAlphaf in SkiaSpriteDrawer
    // This is a no-op for the entity adapter since we use paint for alpha
  },
};

/**
 * Sprite transform adapter for SkCanvas
 */
export const skiaSpriteAdapter = {
  scale: (canvas: SkCanvas, x: number, y: number): void => {
    canvas.scale(x, y);
  },
};

/**
 * Viewport/letterbox adapter for SkCanvas
 */
export const skiaViewportAdapter = {
  save: (canvas: SkCanvas): void => {
    canvas.save();
  },
  restore: (canvas: SkCanvas): void => {
    canvas.restore();
  },
  translate: (canvas: SkCanvas, x: number, y: number): void => {
    canvas.translate(x, y);
  },
  scale: (canvas: SkCanvas, x: number, y: number): void => {
    canvas.scale(x, y);
  },
  clipRect: (
    canvas: SkCanvas,
    x: number,
    y: number,
    w: number,
    h: number
  ): void => {
    canvas.clipRect(Skia.XYWHRect(x, y, w, h), ClipOp.Intersect, true);
  },
  drawRect: (
    canvas: SkCanvas,
    x: number,
    y: number,
    w: number,
    h: number,
    paint: SkPaint
  ): void => {
    paint.setStyle(PaintStyle.Fill);
    canvas.drawRect(Skia.XYWHRect(x, y, w, h), paint);
  },
  clearRect: (canvas: SkCanvas, x: number, y: number, w: number, h: number): void => {
    // Clear by drawing transparent black (0x00000000 ARGB)
    const clearPaint = Skia.Paint();
    clearPaint.setStyle(PaintStyle.Fill);
    clearPaint.setColor(Skia.Color(0x00000000));
    canvas.drawRect(Skia.XYWHRect(x, y, w, h), clearPaint);
  },
};