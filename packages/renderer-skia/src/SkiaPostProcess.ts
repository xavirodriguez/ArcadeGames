import {
  RENDERER_COLOR_TOKENS,
  TRANSPARENT_FILL_COLOR,
  type ComponentRegistry,
  type EffectDrawer,
  type World,
} from "@arcadekernel/core";
import type { RenderLayerToggleRegistry } from "@arcadekernel/renderer-2d";
import { BlendMode, PaintStyle, Skia, type SkCanvas, type SkPaint } from "@shopify/react-native-skia";

const SKIA_SCREEN_FLASH_RESOURCE = "ScreenFlash";

interface SkiaFlashState {
  color: string;
  alpha: number;
  decayPerSec?: number;
}

/**
 * Skia backend parity for radial vignette post-process (`registerPostProcessEffect`).
 * @public
 */
export class SkiaVignettePass<
  TRegistry extends ComponentRegistry = ComponentRegistry
> implements EffectDrawer<SkCanvas, TRegistry> {
  private readonly paint: SkPaint;
  private readonly layerId: string;
  private readonly edgeColor: string;
  private readonly intensity: number;

  constructor(
    private readonly layerRegistry?: RenderLayerToggleRegistry,
    options?: { layerId?: string; edgeColor?: string; intensity?: number }
  ) {
    this.paint = Skia.Paint();
    this.paint.setStyle(PaintStyle.Fill);
    this.layerId = options?.layerId ?? "post:vignette";
    this.edgeColor = options?.edgeColor ?? RENDERER_COLOR_TOKENS.vignetteEdge;
    this.intensity = options?.intensity ?? 0.5;
  }

  public draw(canvas: SkCanvas, world: World<TRegistry>): void {
    if (this.layerRegistry && !this.layerRegistry.isEnabled(this.layerId)) return;
    const screen = world.getResource<{ width: number; height: number }>("ScreenConfig");
    const w = screen?.width ?? 800;
    const h = screen?.height ?? 600;
    if (w <= 0 || h <= 0) return;

    const shader = Skia.Shader.MakeRadialGradient(
      Skia.Point(w / 2, h / 2),
      Math.hypot(w / 2, h / 2),
      [Skia.Color(TRANSPARENT_FILL_COLOR), Skia.Color(this.edgeColor)],
      [0.48, 1],
      0
    );
    this.paint.setShader(shader);
    this.paint.setAlphaf(this.intensity);
    canvas.drawRect(Skia.XYWHRect(0, 0, w, h), this.paint);
    this.paint.setShader(null);
  }
}

/**
 * Skia backend parity for screen flash post-process reading `ScreenFlash` resource.
 * @public
 */
export class SkiaScreenFlashPass<
  TRegistry extends ComponentRegistry = ComponentRegistry
> implements EffectDrawer<SkCanvas, TRegistry> {
  private readonly paint: SkPaint;

  constructor(private readonly layerRegistry?: RenderLayerToggleRegistry) {
    this.paint = Skia.Paint();
    this.paint.setStyle(PaintStyle.Fill);
  }

  public draw(canvas: SkCanvas, world: World<TRegistry>): void {
    if (this.layerRegistry && !this.layerRegistry.isEnabled("post:flash")) return;
    const flash = world.getResource<SkiaFlashState>(SKIA_SCREEN_FLASH_RESOURCE);
    if (!flash || flash.alpha <= 0.005) return;

    const screen = world.getResource<{ width: number; height: number }>("ScreenConfig");
    const w = screen?.width ?? 800;
    const h = screen?.height ?? 600;

    this.paint.setColor(Skia.Color(flash.color || RENDERER_COLOR_TOKENS.white));
    this.paint.setAlphaf(Math.max(0, Math.min(1, flash.alpha)));
    canvas.drawRect(Skia.XYWHRect(0, 0, w, h), this.paint);

    const decay = (flash.decayPerSec ?? 2.8) / 60;
    flash.alpha = Math.max(0, flash.alpha - decay);
  }
}

/**
 * Skia backend parity for selective additive glow pass (`post:bloom`).
 * @public
 */
export class SkiaSelectiveBloomPass<
  TRegistry extends ComponentRegistry = ComponentRegistry
> implements EffectDrawer<SkCanvas, TRegistry> {
  private readonly paint: SkPaint;
  private readonly layerId: string;
  private readonly intensity: number;

  constructor(
    private readonly layerRegistry?: RenderLayerToggleRegistry,
    options?: { layerId?: string; intensity?: number }
  ) {
    this.paint = Skia.Paint();
    this.paint.setStyle(PaintStyle.Fill);
    this.paint.setBlendMode(BlendMode.Plus);
    this.layerId = options?.layerId ?? "post:bloom";
    this.intensity = options?.intensity ?? 0.12;
  }

  public draw(canvas: SkCanvas, world: World<TRegistry>): void {
    if (this.layerRegistry && !this.layerRegistry.isEnabled(this.layerId)) return;
    const screen = world.getResource<{ width: number; height: number }>("ScreenConfig");
    const w = screen?.width ?? 800;
    const h = screen?.height ?? 600;
    this.paint.setColor(Skia.Color(RENDERER_COLOR_TOKENS.bloomWhite));
    this.paint.setAlphaf(this.intensity);
    canvas.drawRect(Skia.XYWHRect(0, 0, w, h), this.paint);
  }
}
