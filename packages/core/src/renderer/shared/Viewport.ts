/**
 * Viewport utilities for renderer implementations.
 * Pure functions for resolving logical viewport dimensions and letterbox fitting.
 */

export interface ViewportFitResult {
  /** Uniform scale factor from logical viewport units to render-surface units. */
  scale: number;
  /** Horizontal letterbox offset in render-surface units. */
  offsetX: number;
  /** Vertical pillarbox offset in render-surface units. */
  offsetY: number;
}

export interface ViewportDimensions {
  width: number;
  height: number;
}

function isPositiveFinite(value: number | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

/**
 * Computes the uniform viewport-to-surface transform, preserving aspect ratio.
 * surfacePoint = offset + scale * viewportPoint.
 * Invalid dimensions produce an identity transform to prevent NaN, Infinity,
 * and division by zero from entering renderer transforms.
 */
export function computeViewportFit(
  screenConfig: ViewportDimensions | undefined,
  viewportWidth: number,
  viewportHeight: number
): ViewportFitResult {
  if (
    !screenConfig ||
    !isPositiveFinite(screenConfig.width) ||
    !isPositiveFinite(screenConfig.height) ||
    !isPositiveFinite(viewportWidth) ||
    !isPositiveFinite(viewportHeight)
  ) {
    return { scale: 1, offsetX: 0, offsetY: 0 };
  }

  const scale = Math.min(
    screenConfig.width / viewportWidth,
    screenConfig.height / viewportHeight
  );

  return {
    scale,
    offsetX: (screenConfig.width - viewportWidth * scale) / 2,
    offsetY: (screenConfig.height - viewportHeight * scale) / 2
  };
}

/**
 * Converts physical canvas dimensions to logical dimensions using a device pixel ratio.
 * Invalid dimensions or a non-positive/non-finite DPR resolve to zero dimensions.
 */
export function computeLogicalDimensions(
  canvasWidth: number,
  canvasHeight: number,
  dpr: number
): { logicalWidth: number; logicalHeight: number } {
  if (
    !isPositiveFinite(canvasWidth) ||
    !isPositiveFinite(canvasHeight) ||
    !isPositiveFinite(dpr)
  ) {
    return { logicalWidth: 0, logicalHeight: 0 };
  }

  return {
    logicalWidth: canvasWidth / dpr,
    logicalHeight: canvasHeight / dpr
  };
}
