import type { SkCanvas, SkPaint } from "@shopify/react-native-skia";
import type { RenderContext } from "@tiny-aster/core";

/**
 * Shared Skia context initialization for Node / React Native environments.
 */
let Skia: any = null;
let BlendMode: { SrcOver?: unknown; Plus?: unknown; Screen?: unknown } | null = null;
try {
  const skiaModule = require("@shopify/react-native-skia");
  Skia = skiaModule.Skia;
  BlendMode = skiaModule.BlendMode;
} catch {
  // Silent fallback in test environments
}

export { Skia, BlendMode };
export type { SkCanvas, SkPaint, SkImage } from "@shopify/react-native-skia";

/**
 * Narrows a generic `RenderContext` to a `SkCanvas` when the underlying value
 * is a Skia canvas. Centralises the single typed access point so Skia drawers
 * do not need to repeat `context as never as SkCanvas` or
 * `context as unknown as SkCanvas`.
 *
 * @remarks `RenderContext` is a union of `CanvasRenderingContext2D` and a
 * structural object with an optional `canvas` property. Only values exposing
 * `drawRect` are treated as Skia canvases; everything else returns `null`.
 * @public
 */
export function asSkCanvas(context: RenderContext): SkCanvas | null {
  const canvas = context as SkCanvas | null;
  return canvas && typeof canvas.drawRect === "function" ? canvas : null;
}

let cachedPaint: SkPaint | null = null;

/**
 * Returns a cached Skia Paint instance if Skia is available.
 */
export function getPaint(): SkPaint {
  if (!cachedPaint && Skia) {
    cachedPaint = Skia.Paint();
  }
  return cachedPaint!;
}
