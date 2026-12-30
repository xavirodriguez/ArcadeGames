import { World, Renderer, CoreComponentRegistry, ShapeDrawer, EffectDrawer, buildRenderPlan, RenderQueueEntry, ViewportSnapshot, type AspectRatioPolicy, isVisualOffsetComponent, resolveRenderViewportFit, extractCameraState, applyCameraTransform, unwindCameraTransform, computeEntityTransform, applyEntityTransform, drawWithFallback, RENDERER_COLOR_TOKENS, FrameTimeMeter, FrameTimeStats, recordAdaptiveRenderSample, warnInvalidDrawerOnce, registerValidatedDrawer, executeEffectPass } from "@arcadekernel/core";
import type { RenderLayerCostTier, RenderLayerToggleRegistry } from "@arcadekernel/renderer-2d";
import { SkCanvas, SkPaint, Skia, PaintStyle } from "@shopify/react-native-skia";
import { SkiaCircleDrawer, SkiaBoxDrawer, SkiaPolygonDrawer } from "./SkiaShapeDrawers";
import { SkiaSpriteDrawer } from "./SkiaSpriteDrawer";
import { skiaCameraAdapter, skiaEntityAdapter, skiaViewportAdapter } from "./SkiaAdapter";

/**
 * Skia renderer implementation for ArcadeKernel using @shopify/react-native-skia.
 */
export class SkiaRenderer<TRegistry extends CoreComponentRegistry = CoreComponentRegistry> implements Renderer<TRegistry, SkCanvas> {
  private paint: SkPaint;
  /** Reusable buffer passed to buildRenderPlan (zero-alloc path). */
  private entriesBuffer: RenderQueueEntry[] = [];
  public readonly type = "skia";
  private readonly screenBackgroundEffects: Map<string, EffectDrawer<SkCanvas, TRegistry>> = new Map();
  private readonly backgroundEffects: Map<string, EffectDrawer<SkCanvas, TRegistry>> = new Map();
  private readonly worldEffects: Map<string, EffectDrawer<SkCanvas, TRegistry>> = new Map();
  private readonly foregroundEffects: Map<string, EffectDrawer<SkCanvas, TRegistry>> = new Map();
  private readonly postProcessEffects: Map<string, EffectDrawer<SkCanvas, TRegistry>> = new Map();
  /** Drawer keys already reported as invalid, so the 60 fps loop logs once. */
  private readonly warnedDrawerKeys = new Set<string>();
  private readonly frameTimeMeter = new FrameTimeMeter(300);
  private readonly adaptiveStats: FrameTimeStats = { p50: 0, p95: 0, p99: 0, count: 0, lastFrameMs: 0 };
  private adaptiveSampleTick = 0;
  private layerRegistry?: RenderLayerToggleRegistry;

  constructor(
    private readonly shapeDrawers: Map<string, ShapeDrawer<SkCanvas, TRegistry>> = new Map()
  ) {
    this.paint = Skia.Paint();

    // Populate default shape drawers
    if (!this.shapeDrawers.has("sprite")) {
      this.shapeDrawers.set("sprite", new SkiaSpriteDrawer<TRegistry>(this.paint));
    }
    if (!this.shapeDrawers.has("Circle")) {
      this.shapeDrawers.set("Circle", new SkiaCircleDrawer(this.paint));
    }
    if (!this.shapeDrawers.has("circle")) {
      this.shapeDrawers.set("circle", new SkiaCircleDrawer(this.paint));
    }
    if (!this.shapeDrawers.has("Box")) {
      this.shapeDrawers.set("Box", new SkiaBoxDrawer(this.paint));
    }
    if (!this.shapeDrawers.has("box")) {
      this.shapeDrawers.set("box", new SkiaBoxDrawer(this.paint));
    }
    // Polygon support (parity with CanvasRenderer)
    if (!this.shapeDrawers.has("Polygon")) {
      this.shapeDrawers.set("Polygon", new SkiaPolygonDrawer(this.paint));
    }
    if (!this.shapeDrawers.has("polygon")) {
      this.shapeDrawers.set("polygon", new SkiaPolygonDrawer(this.paint));
    }
  }

  /**
   * Reports an invalid drawer once per key and rejects it at the registration
   * boundary. A truthy value without `draw()` used to crash every frame.
   */
  private warnInvalidDrawer(kind: string, name: string, drawer: unknown): void {
    warnInvalidDrawerOnce(this.warnedDrawerKeys, "SkiaRenderer", kind, name, drawer);
  }

  public registerShape(name: string, drawer: ShapeDrawer<SkCanvas, TRegistry>): void {
    registerValidatedDrawer(this.shapeDrawers, this.warnedDrawerKeys, "SkiaRenderer", "shape", name, drawer);
  }

  public registerBackgroundEffect(name: string, drawer: EffectDrawer<SkCanvas, TRegistry>): void {
    registerValidatedDrawer(this.backgroundEffects, this.warnedDrawerKeys, "SkiaRenderer", "background effect", name, drawer);
  }

  /** Draws across the complete canvas surface before viewport fitting and clipping. */
  public registerScreenBackgroundEffect(name: string, drawer: EffectDrawer<SkCanvas, TRegistry>): void {
    registerValidatedDrawer(this.screenBackgroundEffects, this.warnedDrawerKeys, "SkiaRenderer", "screen background effect", name, drawer);
  }

  /**
   * World-space pass: drawn after the camera transform (position, zoom, VisualOffset)
   * and before entities. Drawers receive world coordinates. Use for world-anchored
   * geometry (walkable floors, ground decals) that must align with entity positions.
   */
  public registerWorldEffect(name: string, drawer: EffectDrawer<SkCanvas, TRegistry>): void {
    registerValidatedDrawer(this.worldEffects, this.warnedDrawerKeys, "SkiaRenderer", "world effect", name, drawer);
  }

  public registerForegroundEffect(name: string, drawer: EffectDrawer<SkCanvas, TRegistry>): void {
    registerValidatedDrawer(this.foregroundEffects, this.warnedDrawerKeys, "SkiaRenderer", "foreground effect", name, drawer);
  }

  /**
   * Full-screen screen-space pass after camera and viewport/letterbox restores
   * (bloom, damage vignette, CRT). Mirrors CanvasRenderer.registerPostProcessEffect.
   */
  public registerPostProcessEffect(name: string, drawer: EffectDrawer<SkCanvas, TRegistry>): void {
    registerValidatedDrawer(this.postProcessEffects, this.warnedDrawerKeys, "SkiaRenderer", "post-process effect", name, drawer);
  }

  /**
   * Returns frame-time percentile stats measured by this Skia renderer.
   */
  public getFrameTimeStats(): FrameTimeStats {
    return this.frameTimeMeter.getStats();
  }

  /** Attaches a {@link RenderLayerToggleRegistry} for toggleable layers and adaptive quality shedding. */
  public setLayerRegistry(registry: RenderLayerToggleRegistry): void {
    this.layerRegistry = registry;
  }

  /** Returns the active {@link RenderLayerToggleRegistry}, if configured. */
  public getLayerRegistry(): RenderLayerToggleRegistry | undefined {
    return this.layerRegistry;
  }

  /** Registers an effect drawer gated by {@link RenderLayerToggleRegistry}. */
  public registerLayer(
    id: string,
    options: {
      pass: "screenBackground" | "background" | "world" | "foreground" | "postProcess";
      drawer: EffectDrawer<SkCanvas, TRegistry>;
      label?: string;
      enabled?: boolean;
      costTier?: RenderLayerCostTier;
      autoDisableOnSlowFrame?: boolean;
    }
  ): void {
    if (this.layerRegistry) {
      this.layerRegistry.register(id, {
        label: options.label,
        enabled: options.enabled,
        costTier: options.costTier,
        autoDisableOnSlowFrame: options.autoDisableOnSlowFrame,
      });
    }
    const gatedDrawer: EffectDrawer<SkCanvas, TRegistry> = {
      draw: (canvas, world) => {
        if (this.layerRegistry && !this.layerRegistry.isEnabled(id)) return;
        options.drawer.draw(canvas, world);
      },
    };
    switch (options.pass) {
      case "screenBackground":
        this.registerScreenBackgroundEffect(id, gatedDrawer);
        break;
      case "background":
        this.registerBackgroundEffect(id, gatedDrawer);
        break;
      case "world":
        this.registerWorldEffect(id, gatedDrawer);
        break;
      case "foreground":
        this.registerForegroundEffect(id, gatedDrawer);
        break;
      case "postProcess":
        this.registerPostProcessEffect(id, gatedDrawer);
        break;
    }
  }

  public render(world: World<TRegistry>, canvas: SkCanvas, _interpolation?: number): void {
    const hasPerfClock = typeof performance !== "undefined";
    const startMs = hasPerfClock ? performance.now() : 0;
    const screenConfig = world.getResource<{ width: number; height: number; pixelRatio?: number }>("ScreenConfig");
    const dpr = screenConfig?.pixelRatio ?? (typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1);
    const plan = buildRenderPlan(world, this.entriesBuffer);
    // Keep buffer reference in case buildRenderPlan replaced the array
    this.entriesBuffer = plan.entries;

    const { viewportWidth, viewportHeight, entries, mainCamera } = plan;

    // Prefer a fresh ViewportSnapshot (ADR-021 unified viewport); stale
    // snapshots (resize / DPR change / scene transition) fall back to the fit
    // recomputed from ScreenConfig so letterboxing stays within the canvas.
    const viewportSnapshot = world.getResource<ViewportSnapshot>("ViewportSnapshot");
    const gameConfig = world.getResource<{ aspectRatioPolicy?: AspectRatioPolicy }>("GameConfig");
    const viewportFit = resolveRenderViewportFit(
      viewportSnapshot,
      screenConfig,
      viewportWidth,
      viewportHeight,
      dpr,
      gameConfig?.aspectRatioPolicy
    );
    const { scaleX, scaleY, offsetX, offsetY } = viewportFit;

    skiaViewportAdapter.save(canvas);

    // Always clear to black to prevent smearing / ghosting, matching CanvasRenderer behaviour.
    this.paint.reset();
    this.paint.setStyle(PaintStyle.Fill);
    this.paint.setColor(Skia.Color(RENDERER_COLOR_TOKENS.clear));
    if (screenConfig && screenConfig.width > 0 && screenConfig.height > 0) {
      canvas.drawRect(Skia.XYWHRect(0, 0, screenConfig.width, screenConfig.height), this.paint);
    } else {
      canvas.drawRect(Skia.XYWHRect(0, 0, viewportWidth, viewportHeight), this.paint);
    }

    // Surface-space backgrounds run before letterboxing, viewport clipping and camera transforms.
    // Avoid save/restore work on every frame when no screen-space drawer is registered.
    if (this.screenBackgroundEffects.size > 0) {
      canvas.save();
      executeEffectPass(this.screenBackgroundEffects, canvas, world, this.warnedDrawerKeys, "SkiaRenderer", "screen background effect");
      canvas.restore();
    }

    skiaViewportAdapter.translate(canvas, offsetX, offsetY);
    skiaViewportAdapter.scale(canvas, scaleX, scaleY);
    skiaViewportAdapter.clipRect(canvas, 0, 0, viewportWidth, viewportHeight);

    // Draw background effects first (e.g. scrolling starfield, retro CRT)
    executeEffectPass(this.backgroundEffects, canvas, world, this.warnedDrawerKeys, "SkiaRenderer", "background effect");

    const colliderType = "Collider" as Extract<keyof TRegistry, string>;

    // Extract camera state using shared utility
    const camera = extractCameraState(mainCamera);

    skiaEntityAdapter.save(canvas);

    // Apply camera transform using shared utility
    applyCameraTransform(canvas, camera, skiaCameraAdapter);

    // World-space effects share the exact camera transform applied to entities
    // and draw beneath them (walkable floors, ground decals).
    executeEffectPass(this.worldEffects, canvas, world, this.warnedDrawerKeys, "SkiaRenderer", "world effect");

    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      const entity = entry.entity;
      const transform = entry.transform;
      const render = entry.render;

      skiaEntityAdapter.save(canvas);

      // Unwind camera for ignoreCamera entities
      unwindCameraTransform(canvas, camera, render.ignoreCamera ?? false, skiaCameraAdapter);

      // Compute visual offset using shared utility
      const visualOffsetType = "VisualOffset" as Extract<keyof TRegistry, string>;
      const visualOffsetValue: unknown = world.getComponent(entity, visualOffsetType);
      const visualOffset = isVisualOffsetComponent(visualOffsetValue) ? visualOffsetValue : undefined;

      // Compute entity transform using shared utility
      const entityTransform = computeEntityTransform(transform, render, visualOffset);

      // Apply entity transform using shared utility
      applyEntityTransform(canvas, entityTransform, render.opacity ?? 1, skiaEntityAdapter);

      // Set color and alpha on paint (Skia-specific)
      this.paint.setColor(Skia.Color(render.color || "white"));
      this.paint.setAlphaf(render.opacity ?? 1);

      // Draw with fallback chain using shared utility
      drawWithFallback(canvas, world, entity, render, this.shapeDrawers, colliderType, {
        drawCustom: (canvas, world, entity, drawer) => drawer.draw(canvas, world, entity),
        drawDefault: (canvas, world, entity, shapeTypeStr, drawer) => drawer.draw(canvas, world, entity),
        drawPlaceholder: (canvas, size) => {
          canvas.drawCircle(0, 0, size / 2, this.paint);
        },
        warnInvalidDrawer: this.warnInvalidDrawer.bind(this),
      });

      skiaEntityAdapter.restore(canvas);
    }

    // Foreground effects share the active camera transform and draw above entities.
    executeEffectPass(this.foregroundEffects, canvas, world, this.warnedDrawerKeys, "SkiaRenderer", "foreground effect");

    canvas.restore();
    canvas.restore();

    // True screen-space post-process pass (bloom, damage vignette, etc.) after camera/viewport restores.
    if (this.postProcessEffects.size > 0) {
      canvas.save();
      executeEffectPass(this.postProcessEffects, canvas, world, this.warnedDrawerKeys, "SkiaRenderer", "post-process effect");
      canvas.restore();
    }

    if (hasPerfClock) {
      const durationMs = performance.now() - startMs;
      this.adaptiveSampleTick = recordAdaptiveRenderSample(
        world,
        this.frameTimeMeter,
        durationMs,
        this.adaptiveStats,
        this.adaptiveSampleTick
      );
      if (this.layerRegistry) {
        this.layerRegistry.evaluateAdaptiveBudget(this.adaptiveStats);
      }
    }
  }
}
