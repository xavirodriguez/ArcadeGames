// src/games/shared/sprites/SpriteDrawer.ts
// ---------------------------------------------------------------------------
// Image cache (simple, shared between Canvas & Skia)
// ---------------------------------------------------------------------------
import type { Asset as ExpoAssetType } from "expo-asset";
import { calculateSpriteDestinationRect } from "@tiny-aster/core";
import { getPaint, Skia } from "../rendering/SkiaContext";
import type { SkCanvas, SkImage, SkPaint } from "@shopify/react-native-skia";

import { SpriteRegistry } from "./SpriteRegistry";
import { getCurrentFrameRect } from "./SpriteAnimator";
import type { SpriteAnimatorComponent } from "./SpriteAnimator";
import type { SpriteSheetDef, SpriteFrameRect } from "./SpriteTypes";
import { logger } from "../../../utils/logger";

const isDev = typeof __DEV__ !== "undefined" ? __DEV__ : process.env.NODE_ENV !== "production";

// ---------------------------------------------------------------------------
// Sprite load-failure reporting (regression guard #106)
// ---------------------------------------------------------------------------
// Tracks persistent per-sheet, per-backend draw failures so that after a
// bounded number of frames a visible magenta placeholder is shown instead of
// leaving the entity silently invisible. Reuses canvasFailedLoads / skiaFailedLoads
// from this module as the source of truth for whether a load has failed.
const SPRITE_DRAW_FAILURE_THRESHOLD = 30;
const spriteDrawFailureCounts = new Map<string, number>();

/**
 * Reports a persistent sprite draw failure for `sheetId` on `backend`.
 * Emits a throttled dev warning on the first failure and returns `true` once
 * the failure has persisted for `SPRITE_DRAW_FAILURE_THRESHOLD` frames, so
 * callers can draw a visible magenta placeholder instead of staying invisible.
 */
export function reportSpriteDrawFailure(sheetId: string, backend: "canvas" | "skia"): boolean {
  const key = `${backend}:${sheetId}`;
  const count = (spriteDrawFailureCounts.get(key) ?? 0) + 1;
  spriteDrawFailureCounts.set(key, count);

  if (count === 1 && isDev) {
    logger.warn(
      `[Sprite] Persistent load failure for sheet "${sheetId}" (${backend}). ` +
        `Procedural fallback is active; magenta placeholder after ${SPRITE_DRAW_FAILURE_THRESHOLD} frames.`
    );
  }

  return count >= SPRITE_DRAW_FAILURE_THRESHOLD;
}

/** Resets failure counters. Used by tests to isolate failure scenarios. */
export function resetSpriteDrawFailures(): void {
  spriteDrawFailureCounts.clear();
}

/** Draws a visible magenta placeholder with a white border at the given rect. */
export function drawSpritePlaceholder(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.save();
  ctx.fillStyle = "#FF00FF";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

/**
 * Lazily loads the expo-asset module. Kept out of the static imports so
 * headless / test environments (no Metro asset registry) never crash on load:
 * resolveImageUri callers all early-return before touching the asset registry.
 */
function loadExpoAssetClass(): (typeof import("expo-asset"))["Asset"] | undefined {
  try {
    return (require("expo-asset") as typeof import("expo-asset")).Asset;
  } catch {
    return undefined;
  }
}


const canvasImageCache = new Map<string, HTMLImageElement | HTMLCanvasElement>();
const canvasPendingLoads = new Map<string, Promise<void>>();
const skiaImageCache = new Map<string, SkImage>();
const skiaPendingLoads = new Map<string, Promise<void>>();
const canvasFailedLoads = new Set<string>();
const skiaFailedLoads = new Set<string>();
const expoAssetResolutionCache = new Map<number, Promise<ExpoAssetType>>();

/**
 * Resolve and download each Metro asset module only once across both render
 * backends. Canvas and Skia still decode the resolved URI into their own image
 * types because those platform objects are not interchangeable.
 */
async function resolveExpoAsset(moduleId: number): Promise<ExpoAssetType | undefined> {
  const cached = expoAssetResolutionCache.get(moduleId);
  if (cached) return cached;

  const AssetClass = loadExpoAssetClass();
  if (!AssetClass) return undefined;

  const pending = (async () => {
    const asset = AssetClass.fromModule(moduleId);
    await asset.downloadAsync();
    return asset;
  })().catch((error: unknown) => {
    expoAssetResolutionCache.delete(moduleId);
    throw error;
  });

  expoAssetResolutionCache.set(moduleId, pending);
  return pending;
}


async function resolveImageUri(
  source: SpriteSheetDef["imageSource"],
  preferLocalUri = false
): Promise<string | undefined> {
  if (typeof source === "string") return source;

  if (typeof source === "number") {
    const asset = await resolveExpoAsset(source);
    if (!asset) return undefined;
    return preferLocalUri ? (asset.localUri ?? asset.uri) : (asset.uri ?? asset.localUri);
  }
  if (source === null) return undefined;

  return preferLocalUri
    ? (source?.localUri ?? source?.uri)
    : (source?.uri ?? source?.localUri);
}

function getCanvasImageSize(image: HTMLImageElement | HTMLCanvasElement): { width: number; height: number } {
  if ("naturalWidth" in image) {
    return { width: image.naturalWidth, height: image.naturalHeight };
  }
  return { width: image.width, height: image.height };
}

interface SkiaImageDimensions {
  width: number | (() => number);
  height: number | (() => number);
}

function getSkiaImageSize(image: SkImage): { width: number; height: number } {
  const dimensions = image as SkiaImageDimensions;
  const width = typeof dimensions.width === "function" ? dimensions.width() : dimensions.width;
  const height = typeof dimensions.height === "function" ? dimensions.height() : dimensions.height;
  return { width, height };
}

/** Resolves which source pixels a frame occupies (full-image sheets or frame grids). */
function resolveSourceRect(
  sheet: SpriteSheetDef,
  animator: SpriteAnimatorComponent,
  imageWidth: number,
  imageHeight: number
): SpriteFrameRect | null {
  if (sheet.sourceMode === "full-image") {
    return imageWidth > 0 && imageHeight > 0
      ? { x: 0, y: 0, w: imageWidth, h: imageHeight }
      : null;
  }
  return getCurrentFrameRect(animator);
}

/** Resolves the logical draw size of a frame in world units. */
function resolveDrawSize(
  sheet: SpriteSheetDef,
  frame: SpriteFrameRect,
  animator: SpriteAnimatorComponent
): { width: number; height: number } {
  if (sheet.sourceMode === "full-image") {
    const fitScale = Math.min(sheet.frameWidth / frame.w, sheet.frameHeight / frame.h);
    const scale = fitScale * animator.scale;
    return { width: frame.w * scale, height: frame.h * scale };
  }

  return {
    width: frame.w * animator.scale,
    height: frame.h * animator.scale,
  };
}

/**
 * Resolves the source frame, local offsets and destination rectangle shared by
 * the Canvas and Skia sprite drawers. Returns null for invalid geometry.
 */
function resolveSpriteDrawPlacement(
  sheet: SpriteSheetDef,
  animator: SpriteAnimatorComponent,
  imageWidth: number,
  imageHeight: number,
  options?: SpriteDrawOptions
) {
  const frame = resolveSourceRect(sheet, animator, imageWidth, imageHeight);
  if (!frame || frame.w <= 0 || frame.h <= 0) return null;

  const { width, height } = resolveDrawSize(sheet, frame, animator);
  const anchor = sheet.anchor ?? { x: 0.5, y: 1 };
  const destination = calculateSpriteDestinationRect(width, height, options?.destinationAnchor ?? {
    x: anchor.x,
    y: options?.anchor === "center" ? 0.5 : anchor.y
  });
  if (!destination) return null;

  return {
    frame,
    offsetX: (animator.offsetX ?? 0) * animator.scale,
    offsetY: (animator.offsetY ?? 0) * animator.scale,
    destination
  };
}

/**
 * Shared draw options accepted by the Canvas and Skia sprite drawers.
 */
export interface SpriteDrawOptions {
  /** Logical anchor of `y`: "feet" (default, frame drawn above y) or "center" (frame centered on y). */
  anchor?: "feet" | "center";
  /** Additional alpha multiplier (0..1). Defaults to 1. */
  opacity?: number;
  /** Explicit normalized destination anchor; overrides sheet metadata and legacy anchor. */
  destinationAnchor?: { readonly x: number; readonly y: number };
}

/** Load a sheet once for Canvas, sharing the pending request between entities. */
export function preloadSpriteSheetCanvas(sheetId: string): Promise<void> {
  const sheet = SpriteRegistry.get(sheetId);
  if (!sheet || canvasImageCache.has(sheetId) || canvasFailedLoads.has(sheetId)) {
    return Promise.resolve();
  }

  const pending = canvasPendingLoads.get(sheetId);
  if (pending) return pending;
  if (typeof Image === "undefined") return Promise.resolve();

  const load = (async () => {
    const uri = await resolveImageUri(sheet.imageSource);
    if (!uri) throw new Error(`No image URI available for sprite sheet "${sheetId}".`);

    await new Promise<void>((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        canvasImageCache.set(sheetId, img);
        resolve();
      };
      img.onerror = () => reject(new Error(`Failed to load sprite sheet "${sheetId}".`));
      img.src = uri;
    });
  })().catch((error: unknown) => {
    canvasFailedLoads.add(sheetId);
    throw error;
  }).finally(() => {
    canvasPendingLoads.delete(sheetId);
  });

  canvasPendingLoads.set(sheetId, load);
  return load;
}

/** Decode a bundled sheet into Skia's cache; drawing falls back while it loads. */
export function preloadSpriteSheetSkia(sheetId: string): Promise<void> {
  const sheet = SpriteRegistry.get(sheetId);
  if (!sheet || skiaImageCache.has(sheetId) || skiaFailedLoads.has(sheetId) || !Skia) {
    return Promise.resolve();
  }

  const pending = skiaPendingLoads.get(sheetId);
  if (pending) return pending;

  const load = (async () => {
    const uri = await resolveImageUri(sheet.imageSource, true);
    if (!uri) throw new Error(`No image URI available for sprite sheet "${sheetId}".`);

    const data = await Skia.Data.fromURI(uri);
    if (!data) throw new Error(`Failed to decode sprite sheet "${sheetId}".`);

    const image = Skia.Image.MakeImageFromEncoded(data);
    if (!image) throw new Error(`Failed to create Skia image for sprite sheet "${sheetId}".`);
    skiaImageCache.set(sheetId, image);
  })().catch((error: unknown) => {
    skiaFailedLoads.add(sheetId);
    throw error;
  }).finally(() => {
    skiaPendingLoads.delete(sheetId);
  });

  skiaPendingLoads.set(sheetId, load);
  return load;
}

export type SpriteRendererBackend = "canvas" | "skia" | "both";

/**
 * Retry a failed sprite-sheet load after its asset becomes available again.
 * By default, both rendering backends are retried. Successfully decoded images
 * remain cached; only backends currently marked as failed are invalidated.
 */
export async function retrySpriteSheetLoad(
  sheetId: string,
  backend: SpriteRendererBackend = "both"
): Promise<void> {
  if (!SpriteRegistry.has(sheetId)) {
    throw new Error(`Cannot retry unknown sprite sheet "${sheetId}".`);
  }

  const retries: Promise<void>[] = [];

  if (backend === "canvas" || backend === "both") {
    if (canvasFailedLoads.delete(sheetId)) {
      canvasImageCache.delete(sheetId);
    }
    retries.push(preloadSpriteSheetCanvas(sheetId));
  }

  if (backend === "skia" || backend === "both") {
    if (skiaFailedLoads.delete(sheetId)) {
      skiaImageCache.delete(sheetId);
    }
    retries.push(preloadSpriteSheetSkia(sheetId));
  }

  await Promise.all(retries);
}

/**
 * Preload all registered sprite sheets or a designated subset across one or both backends.
 * Prevents first-frame pop-in between procedural fallbacks and loaded sprites.
 */
export async function preloadAllSpriteSheets(
  sheetIds?: readonly string[],
  backend: SpriteRendererBackend = "both"
): Promise<void> {
  if (!SpriteRegistry.isInitialized()) {
    SpriteRegistry.init();
  }

  const targetIds = sheetIds ?? SpriteRegistry.getAll().map((sheet) => sheet.id);
  const tasks: Promise<void>[] = [];

  for (const id of targetIds) {
    if (backend === "canvas" || backend === "both") {
      tasks.push(preloadSpriteSheetCanvas(id).catch(() => {}));
    }
    if (backend === "skia" || backend === "both") {
      tasks.push(preloadSpriteSheetSkia(id).catch(() => {}));
    }
  }

  await Promise.all(tasks);
}


/** Store a Skia image for a sheet (call after a custom useImage loader if needed). */
export function setSkiaImage(sheetId: string, image: SkImage | null): void {
  if (image) {
    skiaImageCache.set(sheetId, image);
    skiaFailedLoads.delete(sheetId);
  } else {
    skiaImageCache.delete(sheetId);
  }
}

export function getSkiaImage(sheetId: string): SkImage | undefined {
  return skiaImageCache.get(sheetId);
}

export type SpriteLoadState = "unregistered" | "not-loaded" | "loading" | "ready" | "failed";

/** Read-only access to a decoded Canvas image for backend-neutral presentation painters. */
export function getCanvasSpriteImage(sheetId: string): HTMLImageElement | HTMLCanvasElement | undefined {
  return canvasImageCache.get(sheetId);
}

/** Read-only view of the existing Canvas cache lifecycle; does not trigger loading. */
export function getCanvasSpriteLoadState(sheetId: string): SpriteLoadState {
  if (!SpriteRegistry.has(sheetId)) return "unregistered";
  if (canvasImageCache.has(sheetId)) return "ready";
  if (canvasPendingLoads.has(sheetId)) return "loading";
  if (canvasFailedLoads.has(sheetId)) return "failed";
  return "not-loaded";
}

/** Read-only view of the existing Skia cache lifecycle; does not trigger loading. */
export function getSkiaSpriteLoadState(sheetId: string): SpriteLoadState {
  if (!SpriteRegistry.has(sheetId)) return "unregistered";
  if (skiaImageCache.has(sheetId)) return "ready";
  if (skiaPendingLoads.has(sheetId)) return "loading";
  if (skiaFailedLoads.has(sheetId)) return "failed";
  return "not-loaded";
}

/** Whether the Canvas image for a sheet already finished loading. */
export function isCanvasSpriteReady(sheetId: string): boolean {
  return getCanvasSpriteLoadState(sheetId) === "ready";
}

// ---------------------------------------------------------------------------
// Canvas drawer
// ---------------------------------------------------------------------------

export function drawSpriteCanvas(
  ctx: CanvasRenderingContext2D,
  animator: SpriteAnimatorComponent,
  x: number,
  y: number,
  options?: SpriteDrawOptions
): boolean {
  const sheet = SpriteRegistry.get(animator.sheetId);
  if (!sheet) return false;

  const img = canvasImageCache.get(animator.sheetId);
  if (!img) {
    void preloadSpriteSheetCanvas(animator.sheetId).catch(() => {});
    return false;
  }

  const imageSize = getCanvasImageSize(img);
  const placement = resolveSpriteDrawPlacement(sheet, animator, imageSize.width, imageSize.height, options);
  if (!placement) return false;
  const { frame, offsetX: ox, offsetY: oy, destination } = placement;

  ctx.save();
  ctx.globalAlpha *= Math.max(0, Math.min(1, options?.opacity ?? 1));
  ctx.translate(x + ox, y + oy);
  if (animator.flipX) {
    ctx.scale(-1, 1);
  }

  ctx.drawImage(
    img,
    frame.x,
    frame.y,
    frame.w,
    frame.h,
    destination.x,
    destination.y,
    destination.width,
    destination.height
  );

  ctx.restore();
  return true;
}

// ---------------------------------------------------------------------------
// Skia drawer
// ---------------------------------------------------------------------------

export function drawSpriteSkia(
  canvas: SkCanvas,
  animator: SpriteAnimatorComponent,
  x: number,
  y: number,
  paint?: SkPaint,
  options?: SpriteDrawOptions
): boolean {
  const sheet = SpriteRegistry.get(animator.sheetId);
  if (!sheet) return false;

  const image = skiaImageCache.get(animator.sheetId);
  if (!image) {
    void preloadSpriteSheetSkia(animator.sheetId).catch(() => {});
    return false;
  }

  const imageSize = getSkiaImageSize(image);
  const placement = resolveSpriteDrawPlacement(sheet, animator, imageSize.width, imageSize.height, options);
  if (!placement) return false;
  const { frame, offsetX: ox, offsetY: oy, destination } = placement;

  canvas.save();
  canvas.translate(x + ox, y + oy);
  if (animator.flipX) canvas.scale(-1, 1);

  const usingCallerPaint = paint !== undefined;
  const paintToUse = paint ?? getPaint();
  paintToUse.setAlphaf(Math.max(0, Math.min(1, options?.opacity ?? 1)));

  const src = { x: frame.x, y: frame.y, width: frame.w, height: frame.h };
  const dst = {
    x: destination.x,
    y: destination.y,
    width: destination.width,
    height: destination.height
  };

  canvas.drawImageRect(image, src, dst, paintToUse);

  canvas.restore();

  if (!usingCallerPaint) paintToUse.setAlphaf(1);

  return true;
}

export function getSpriteLogicalSize(sheetId: string): { w: number; h: number } | null {
  const sheet = SpriteRegistry.get(sheetId);
  if (!sheet) return null;
  return { w: sheet.frameWidth, h: sheet.frameHeight };
}
