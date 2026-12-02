/**
 * Viewport utilities for renderer implementations.
 * Pure functions for computing letterbox/fit scale and offsets.
 */

export interface ViewportFitResult {
  /** Uniform scale factor to fit viewport into screen */
  scale: number;
  /** Horizontal offset to center the viewport */
  offsetX: number;
  /** Vertical offset to center the viewport */
  offsetY: number;
}

/**
 * Computes the scale and offset to fit a logical viewport into a screen
 * while preserving aspect ratio (letterbox/pillarbox).
 *
 * @param screenConfig - Screen dimensions (CSS pixels for canvas, logical pixels for Skia)
 * @param viewportWidth - Logical viewport width from render plan
 * @param viewportHeight - Logical viewport height from render plan
 * @returns Scale factor and centering offsets
 */
export function computeViewportFit(
  screenConfig: { width: number; height: number } | undefined,
  viewportWidth: number,
  viewportHeight: number
): ViewportFitResult {
  if (!screenConfig || screenConfig.width <= 0 || screenConfig.height <= 0) {
    return { scale: 1, offsetX: 0, offsetY: 0 };
  }

  const scale = Math.min(
    screenConfig.width / viewportWidth,
    screenConfig.height / viewportHeight
  );

  const offsetX = (screenConfig.width - viewportWidth * scale) / 2;
  const offsetY = (screenConfig.height - viewportHeight * scale) / 2;

  return { scale, offsetX, offsetY };
}

/**
 * Computes logical dimensions from canvas/screen dimensions and device pixel ratio.
 * Used when ScreenConfig resource is not available.
 */
export function computeLogicalDimensions(
  canvasWidth: number,
  canvasHeight: number,
  dpr: number
): { logicalWidth: number; logicalHeight: number } {
  return {
    logicalWidth: canvasWidth / dpr,
    logicalHeight: canvasHeight / dpr,
  };
}