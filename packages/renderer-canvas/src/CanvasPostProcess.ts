import {
  RENDERER_COLOR_TOKENS,
  TRANSPARENT_FILL_COLOR,
  type ComponentRegistry,
  type EffectDrawer,
  type World,
} from "@arcadekernel/core";
import type { RenderLayerToggleRegistry } from "@arcadekernel/renderer-2d";

/** World resource key storing active screen flash state (`{ color, alpha, decayPerSec }`). @public */
export const SCREEN_FLASH_RESOURCE = "ScreenFlash";

/** Screen-space flash state read by {@link CanvasScreenFlashPass}. @public */
export interface ScreenFlashState {
  color: string;
  alpha: number;
  decayPerSec?: number;
}

/**
 * Triggers a screen flash through the {@link SCREEN_FLASH_RESOURCE} World resource.
 * @public
 */
export function triggerScreenFlash(
  world: Pick<World<ComponentRegistry>, "setResource">,
  color: string = RENDERER_COLOR_TOKENS.white,
  alpha = 0.6,
  decayPerSec = 2.8
): void {
  world.setResource(SCREEN_FLASH_RESOURCE, { color, alpha, decayPerSec });
}

/**
 * Options for {@link CanvasSelectiveBloomPass}.
 * @public
 */
export interface CanvasSelectiveBloomOptions {
  readonly layerId?: string;
  readonly blurPx?: number;
  readonly intensity?: number;
  readonly downscale?: number;
}

/**
 * Built-in Canvas 2D quarter-resolution selective bloom post-process pass (`registerPostProcessEffect`).
 * @public
 */
export class CanvasSelectiveBloomPass<
  TRegistry extends ComponentRegistry = ComponentRegistry
> implements EffectDrawer<CanvasRenderingContext2D, TRegistry> {
  private bloomCanvas: HTMLCanvasElement | null = null;
  private readonly layerId: string;
  private readonly blurPx: number;
  private readonly intensity: number;
  private readonly downscale: number;

  constructor(
    private readonly layerRegistry?: RenderLayerToggleRegistry,
    options: CanvasSelectiveBloomOptions = {}
  ) {
    this.layerId = options.layerId ?? "post:bloom";
    this.blurPx = options.blurPx ?? 8;
    this.intensity = options.intensity ?? 0.45;
    this.downscale = Math.max(1, options.downscale ?? 4);
  }

  public draw(ctx: CanvasRenderingContext2D, _world: World<TRegistry>): void {
    if (this.layerRegistry && !this.layerRegistry.isEnabled(this.layerId)) return;
    const canvas = ctx.canvas;
    if (!canvas || canvas.width <= 0 || canvas.height <= 0) return;
    if (typeof document === "undefined") return;

    const bw = Math.max(1, Math.floor(canvas.width / this.downscale));
    const bh = Math.max(1, Math.floor(canvas.height / this.downscale));
    if (!this.bloomCanvas) {
      this.bloomCanvas = document.createElement("canvas");
    }
    if (this.bloomCanvas.width !== bw || this.bloomCanvas.height !== bh) {
      this.bloomCanvas.width = bw;
      this.bloomCanvas.height = bh;
    }

    const bctx = this.bloomCanvas.getContext("2d");
    if (!bctx) return;

    bctx.clearRect(0, 0, bw, bh);
    bctx.drawImage(canvas, 0, 0, bw, bh);

    ctx.save();
    try {
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = this.intensity;
      if ("filter" in ctx) {
        ctx.filter = `blur(${this.blurPx}px)`;
      }
      ctx.drawImage(this.bloomCanvas, 0, 0, canvas.width, canvas.height);
    } finally {
      ctx.restore();
    }
  }

  public dispose(): void {
    this.bloomCanvas = null;
  }
}

/**
 * Built-in radial edge vignette pass (`registerPostProcessEffect`).
 * @public
 */
export class CanvasVignettePass<
  TRegistry extends ComponentRegistry = ComponentRegistry
> implements EffectDrawer<CanvasRenderingContext2D, TRegistry> {
  private readonly layerId: string;
  private readonly innerRatio: number;
  private readonly edgeColor: string;
  private readonly intensity: number;

  constructor(
    private readonly layerRegistry?: RenderLayerToggleRegistry,
    options?: { layerId?: string; innerRatio?: number; edgeColor?: string; intensity?: number }
  ) {
    this.layerId = options?.layerId ?? "post:vignette";
    this.innerRatio = options?.innerRatio ?? 0.48;
    this.edgeColor = options?.edgeColor ?? RENDERER_COLOR_TOKENS.vignetteEdge;
    this.intensity = options?.intensity ?? 1;
  }

  public draw(ctx: CanvasRenderingContext2D, _world: World<TRegistry>): void {
    if (this.layerRegistry && !this.layerRegistry.isEnabled(this.layerId)) return;
    const canvas = ctx.canvas;
    if (!canvas || canvas.width <= 0 || canvas.height <= 0) return;

    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const maxR = Math.hypot(cx, cy);
    const grad = ctx.createRadialGradient(cx, cy, maxR * this.innerRatio, cx, cy, maxR);
    grad.addColorStop(0, TRANSPARENT_FILL_COLOR);
    grad.addColorStop(1, this.edgeColor);

    ctx.save();
    try {
      ctx.globalAlpha = this.intensity;
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    } finally {
      ctx.restore();
    }
  }
}

/**
 * Built-in screen-space flash pass reading {@link SCREEN_FLASH_RESOURCE}.
 * @public
 */
export class CanvasScreenFlashPass<
  TRegistry extends ComponentRegistry = ComponentRegistry
> implements EffectDrawer<CanvasRenderingContext2D, TRegistry> {
  constructor(private readonly layerRegistry?: RenderLayerToggleRegistry) {}

  public draw(ctx: CanvasRenderingContext2D, world: World<TRegistry>): void {
    if (this.layerRegistry && !this.layerRegistry.isEnabled("post:flash")) return;
    const flash = world.getResource<ScreenFlashState>(SCREEN_FLASH_RESOURCE);
    if (!flash || flash.alpha <= 0.005) return;
    const canvas = ctx.canvas;
    if (!canvas) return;

    ctx.save();
    try {
      ctx.globalAlpha = Math.max(0, Math.min(1, flash.alpha));
      ctx.fillStyle = flash.color || RENDERER_COLOR_TOKENS.white;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    } finally {
      ctx.restore();
    }

    const decay = (flash.decayPerSec ?? 2.8) / 60;
    flash.alpha = Math.max(0, flash.alpha - decay);
  }
}
