/**
 * Camera transform utilities for renderer implementations.
 * Pure logic for extracting camera state and computing entity transforms.
 * Platform-specific application (Canvas vs Skia) is handled by adapters in each renderer package.
 */

import { RenderCameraState } from "@tiny-aster/core";

export interface ExtractedCameraState {
  hasMainCamera: boolean;
  camX: number;
  camY: number;
  camZoom: number;
  camVoX: number;
  camVoY: number;
}

/**
 * Extracts camera state from a RenderCameraState (from buildRenderPlan) or returns defaults if no camera.
 */
export function extractCameraState(
  mainCamera: RenderCameraState | null | undefined
): ExtractedCameraState {
  if (!mainCamera) {
    return {
      hasMainCamera: false,
      camX: 0,
      camY: 0,
      camZoom: 1,
      camVoX: 0,
      camVoY: 0,
    };
  }

  return {
    hasMainCamera: true,
    camX: mainCamera.x,
    camY: mainCamera.y,
    camZoom: mainCamera.zoom,
    camVoX: mainCamera.visualOffsetX ?? 0,
    camVoY: mainCamera.visualOffsetY ?? 0,
  };
}

/**
 * Applies the camera transform to the rendering context.
 * Platform-specific implementation (translate/scale) is delegated to the adapter.
 */
export interface CameraTransformAdapter<TContext> {
  translate: (ctx: TContext, x: number, y: number) => void;
  scale: (ctx: TContext, x: number, y: number) => void;
}

/**
 * Applies the main camera transform (world-to-camera).
 * Order: translate(-camX, -camY) → scale(camZoom) → translate(-camVoX, -camVoY)
 */
export function applyCameraTransform<TContext>(
  ctx: TContext,
  camera: ExtractedCameraState,
  adapter: CameraTransformAdapter<TContext>
): void {
  if (!camera.hasMainCamera) return;

  adapter.translate(ctx, -camera.camX, -camera.camY);
  adapter.scale(ctx, camera.camZoom, camera.camZoom);

  if (camera.camVoX !== 0 || camera.camVoY !== 0) {
    adapter.translate(ctx, -camera.camVoX, -camera.camVoY);
  }
}

/**
 * Unwinds the camera transform for entities with `ignoreCamera: true`.
 * Order: translate(camVoX, camVoY) → scale(1/camZoom) → translate(camX, camY)
 */
export function unwindCameraTransform<TContext>(
  ctx: TContext,
  camera: ExtractedCameraState,
  ignoreCamera: boolean,
  adapter: CameraTransformAdapter<TContext>
): void {
  if (!camera.hasMainCamera || !ignoreCamera) return;

  if (camera.camVoX !== 0 || camera.camVoY !== 0) {
    adapter.translate(ctx, camera.camVoX, camera.camVoY);
  }

  if (camera.camZoom !== 0 && camera.camZoom !== 1) {
    adapter.scale(ctx, 1 / camera.camZoom, 1 / camera.camZoom);
  }

  adapter.translate(ctx, camera.camX, camera.camY);
}

/**
 * Combined transform for an entity: camera + visual offset + entity transform.
 * Returns the computed transform values for the entity.
 */
export interface EntityTransform {
  x: number;
  y: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
  voX: number;
  voY: number;
  visualScaleX: number;
  visualScaleY: number;
}

export interface RenderComponentLike {
  rotation?: number;
  opacity?: number;
  color?: string;
  shape?: string;
  ignoreCamera?: boolean;
  anchor?: { x: number; y: number };
  flipX?: boolean;
  flipY?: boolean;
  scale?: number;
  srcRect?: { x: number; y: number; w: number; h: number };
  vertices?: Array<{ x: number; y: number }>;
  size?: number;
}

export interface TransformComponentLike {
  x: number;
  y: number;
  rotation?: number;
  scaleX?: number;
  scaleY?: number;
  worldX?: number;
  worldY?: number;
  worldRotation?: number;
  worldScaleX?: number;
  worldScaleY?: number;
}

/**
 * Minimal interface for VisualOffset component (compatible with core's VisualOffsetComponent).
 * Using a local name to avoid re-export conflicts.
 */
export interface VisualOffsetLike {
  offsetX?: number;
  offsetY?: number;
  scaleX?: number;
  scaleY?: number;
  juiceScaleX?: number;
  juiceScaleY?: number;
}

/**
 * Computes the complete entity transform including visual offset.
 * This is pure computation - no side effects.
 */
export function computeEntityTransform(
  transform: TransformComponentLike,
  render: RenderComponentLike,
  visualOffset: VisualOffsetLike | undefined
): EntityTransform {
  const voX = visualOffset?.offsetX ?? 0;
  const voY = visualOffset?.offsetY ?? 0;
  const visualScaleX = (visualOffset?.scaleX ?? 1) * (visualOffset?.juiceScaleX ?? 1);
  const visualScaleY = (visualOffset?.scaleY ?? 1) * (visualOffset?.juiceScaleY ?? 1);

  const x = transform.worldX ?? transform.x;
  const y = transform.worldY ?? transform.y;
  const rotation = (transform.worldRotation ?? transform.rotation ?? 0) + (render.rotation ?? 0);
  const scaleX = transform.worldScaleX ?? transform.scaleX ?? 1;
  const scaleY = transform.worldScaleY ?? transform.scaleY ?? 1;

  return {
    x,
    y,
    rotation,
    scaleX,
    scaleY,
    voX,
    voY,
    visualScaleX,
    visualScaleY,
  };
}

/**
 * Applies the entity transform to the rendering context.
 * Order: translate(x + voX, y + voY) → rotate(rotation) → scale(scaleX * visualScaleX, scaleY * visualScaleY)
 */
export interface EntityTransformAdapter<TContext> {
  translate: (ctx: TContext, x: number, y: number) => void;
  rotate: (ctx: TContext, rad: number) => void;
  scale: (ctx: TContext, x: number, y: number) => void;
  save: (ctx: TContext) => void;
  restore: (ctx: TContext) => void;
  setGlobalAlpha?: (ctx: TContext, alpha: number) => void;
}

export function applyEntityTransform<TContext>(
  ctx: TContext,
  entityTransform: EntityTransform,
  renderOpacity: number,
  adapter: EntityTransformAdapter<TContext>
): void {
  adapter.save(ctx);
  adapter.translate(ctx, entityTransform.x + entityTransform.voX, entityTransform.y + entityTransform.voY);
  adapter.rotate(ctx, entityTransform.rotation);
  adapter.scale(
    ctx,
    entityTransform.scaleX * entityTransform.visualScaleX,
    entityTransform.scaleY * entityTransform.visualScaleY
  );

  if (adapter.setGlobalAlpha) {
    adapter.setGlobalAlpha(ctx, renderOpacity);
  }
}