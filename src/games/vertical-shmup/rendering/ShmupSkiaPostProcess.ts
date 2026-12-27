import type { World, CoreComponentRegistry, EffectDrawer } from "@arcadekernel/core";
import { Skia, BlendMode, type SkPaint } from "../../shared/rendering/SkiaContext";
import { SHMUP_COLOR_TOKENS, colorWithAlpha } from "./ShmupColorTokens";
import { resolveShmupBloomParams, type ShmupBloomConfig } from "./ShmupBloomPostProcess";
import type { DamageVignetteState } from "../juice/ShmupJuiceHelpers";

interface SkiaPostCanvasLike {
  save?: () => void;
  restore?: () => void;
  drawRect?: (rect: unknown, paint: unknown) => void;
  drawImage?: (image: unknown, x: number, y: number, paint?: unknown) => void;
  makeImageSnapshot?: () => { dispose?: () => void } | null;
}

/**
 * Resolves viewport dimensions from ScreenConfig with safe defaults.
 */
function resolveScreenDimensions(world: World<CoreComponentRegistry>): { width: number; height: number } {
  const screen = world.getResource<{ width?: number; height?: number }>("ScreenConfig");
  return {
    width: typeof screen?.width === "number" && screen.width > 0 ? screen.width : 800,
    height: typeof screen?.height === "number" && screen.height > 0 ? screen.height : 600,
  };
}

/**
 * Skia screen-space bloom pass matching `createShmupBloomPostProcess()` semantics.
 * Uses `makeImageSnapshot` + blur + `BlendMode.Plus` when supported by the runtime,
 * and falls back gracefully to a subtle additive edge halo when snapshot APIs are absent.
 */
export function createSkiaShmupBloomPostProcess<
  TComponents extends CoreComponentRegistry = CoreComponentRegistry
>(): EffectDrawer<unknown, TComponents> {
  let cachedPaint: SkPaint | null = null;
  let cachedBlurSigma = -1;
  let cachedBlurFilter: unknown = null;

  return {
    draw(canvas: unknown, world: World<TComponents>): void {
      if (!Skia || typeof Skia.Paint !== "function" || typeof Skia.XYWHRect !== "function") return;

      const bloomParams = resolveShmupBloomParams(world as World<CoreComponentRegistry>);
      if (!bloomParams) return;
      const { intensity, downsample } = bloomParams;

      const skCanvas = canvas as SkiaPostCanvasLike;
      if (!cachedPaint) {
        cachedPaint = Skia.Paint();
      }
      const paint = cachedPaint;
      if (!paint) return;

      const { width, height } = resolveScreenDimensions(world as World<CoreComponentRegistry>);
      const sigma = Math.max(2, Math.min(16, downsample * 2.5));

      if (
        typeof skCanvas.makeImageSnapshot === "function" &&
        typeof skCanvas.drawImage === "function" &&
        Skia.ImageFilter &&
        typeof Skia.ImageFilter.MakeBlur === "function"
      ) {
        const snapshot = skCanvas.makeImageSnapshot();
        if (snapshot) {
          try {
            if (cachedBlurSigma !== sigma || !cachedBlurFilter) {
              const tileMode = Skia.TileMode?.Clamp ?? 0;
              cachedBlurFilter = Skia.ImageFilter.MakeBlur(sigma, sigma, tileMode, null);
              cachedBlurSigma = sigma;
            }
            paint.reset?.();
            paint.setAlphaf(intensity * 0.72);
            if (BlendMode?.Plus !== undefined && typeof paint.setBlendMode === "function") {
              paint.setBlendMode(BlendMode.Plus as Parameters<SkPaint["setBlendMode"]>[0]);
            }
            const paintWithFilter = paint as SkPaint & { setImageFilter?: (f: unknown) => void };
            if (typeof paintWithFilter.setImageFilter === "function" && cachedBlurFilter) {
              paintWithFilter.setImageFilter(cachedBlurFilter);
            }
            skCanvas.drawImage(snapshot, 0, 0, paint);
            paintWithFilter.setImageFilter?.(null);
            return;
          } finally {
            snapshot.dispose?.();
          }
        }
      }

      // Fallback when snapshot/imageFilter is unavailable (e.g. PictureRecorder): subtle additive rim glow.
      if (typeof skCanvas.drawRect !== "function") return;
      paint.reset?.();
      paint.setStyle?.(Skia.PaintStyle?.Stroke);
      paint.setStrokeWidth?.(Math.max(8, Math.min(width, height) * 0.03));
      paint.setColor(Skia.Color(colorWithAlpha(SHMUP_COLOR_TOKENS.player.primary, intensity * 0.14)));
      if (BlendMode?.Plus !== undefined && typeof paint.setBlendMode === "function") {
        paint.setBlendMode(BlendMode.Plus as Parameters<SkPaint["setBlendMode"]>[0]);
      }
      skCanvas.drawRect(Skia.XYWHRect(0, 0, width, height), paint);
    }
  };
}

/**
 * Skia screen-space damage vignette matching `createShmupDamageVignettePostProcess()`.
 */
export function createSkiaShmupDamageVignettePostProcess<
  TComponents extends CoreComponentRegistry = CoreComponentRegistry
>(): EffectDrawer<unknown, TComponents> {
  let cachedPaint: SkPaint | null = null;

  return {
    draw(canvas: unknown, world: World<TComponents>): void {
      if (!Skia || typeof Skia.Paint !== "function" || typeof Skia.XYWHRect !== "function") return;

      const v = world.getResource<DamageVignetteState>("ShmupDamageVignette");
      if (!v || v.remaining <= 0) return;

      const skCanvas = canvas as SkiaPostCanvasLike;
      if (typeof skCanvas.drawRect !== "function") return;

      const vfx = world.getResource<{ lowStimulationMode?: boolean }>("VFXState");
      const lowStimScale = vfx?.lowStimulationMode ? 0.35 : 1;

      const t = Math.max(0, Math.min(1, v.remaining / Math.max(1e-4, v.duration)));
      const strength = t * (v.intensity ?? 0.85) * lowStimScale;
      if (strength <= 0.01) return;

      const { width, height } = resolveScreenDimensions(world);
      const edge = Math.max(24, Math.min(width, height) * 0.12);

      if (!cachedPaint) {
        cachedPaint = Skia.Paint();
      }
      const paint = cachedPaint;
      if (!paint) return;

      paint.reset?.();
      paint.setStyle?.(Skia.PaintStyle?.Fill);

      const paintWithShader = paint as SkPaint & { setShader?: (s: unknown) => void };
      const shaderFactory = Skia.Shader?.MakeLinearGradient;

      if (typeof shaderFactory === "function" && typeof paintWithShader.setShader === "function") {
        const edgeStrong = Skia.Color(colorWithAlpha(SHMUP_COLOR_TOKENS.bullet.warm, 0.55 * strength));
        const edgeMid = Skia.Color(colorWithAlpha(SHMUP_COLOR_TOKENS.bullet.warm, 0.4 * strength));
        const edgeClear = Skia.Color(colorWithAlpha(SHMUP_COLOR_TOKENS.bullet.warm, 0));
        const tileMode = Skia.TileMode?.Clamp ?? 0;

        // Top
        paintWithShader.setShader(shaderFactory({ x: 0, y: 0 }, { x: 0, y: edge }, [edgeStrong, edgeClear], null, tileMode));
        skCanvas.drawRect(Skia.XYWHRect(0, 0, width, edge), paint);
        // Bottom
        paintWithShader.setShader(shaderFactory({ x: 0, y: height }, { x: 0, y: height - edge }, [edgeStrong, edgeClear], null, tileMode));
        skCanvas.drawRect(Skia.XYWHRect(0, height - edge, width, edge), paint);
        // Left
        paintWithShader.setShader(shaderFactory({ x: 0, y: 0 }, { x: edge, y: 0 }, [edgeMid, edgeClear], null, tileMode));
        skCanvas.drawRect(Skia.XYWHRect(0, 0, edge, height), paint);
        // Right
        paintWithShader.setShader(shaderFactory({ x: width, y: 0 }, { x: width - edge, y: 0 }, [edgeMid, edgeClear], null, tileMode));
        skCanvas.drawRect(Skia.XYWHRect(width - edge, 0, edge, height), paint);
        paintWithShader.setShader(null);
      } else {
        paint.setColor(Skia.Color(colorWithAlpha(SHMUP_COLOR_TOKENS.bullet.warm, 0.32 * strength)));
        skCanvas.drawRect(Skia.XYWHRect(0, 0, width, edge * 0.5), paint);
        skCanvas.drawRect(Skia.XYWHRect(0, height - edge * 0.5, width, edge * 0.5), paint);
        skCanvas.drawRect(Skia.XYWHRect(0, 0, edge * 0.5, height), paint);
        skCanvas.drawRect(Skia.XYWHRect(width - edge * 0.5, 0, edge * 0.5, height), paint);
      }
    }
  };
}
