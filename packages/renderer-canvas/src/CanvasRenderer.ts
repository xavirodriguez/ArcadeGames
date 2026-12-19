import { World, Renderer, CoreComponentRegistry, ShapeDrawer, EffectDrawer, Scene, SceneManager, SceneState, buildRenderPlan, RenderQueueEntry, isVisualOffsetComponent, computeViewportFit, extractCameraState, applyCameraTransform, unwindCameraTransform, computeEntityTransform, applyEntityTransform, drawWithFallback, RENDERER_COLOR_TOKENS, FrameTimeMeter, FrameTimeStats, recordAdaptiveRenderSample, warnInvalidDrawerOnce, registerValidatedDrawer, executeEffectPass } from "@tiny-aster/core";
import { CanvasCircleDrawer, CanvasBoxDrawer, CanvasPolygonDrawer } from "./CanvasShapeDrawers";
import { CanvasSpriteDrawer } from "./CanvasSpriteDrawer";
import { canvasCameraAdapter, canvasEntityAdapter, canvasViewportAdapter } from "./CanvasAdapter";

export { FrameTimeMeter, type FrameTimeStats };

declare global {
  var __ARCADE_PERF__: boolean | undefined;
}

/**
 * Basic 2D Canvas renderer.
 */
export class CanvasRenderer<TRegistry extends CoreComponentRegistry = CoreComponentRegistry> implements Renderer<TRegistry, CanvasRenderingContext2D> {
  /** Reusable buffer passed to buildRenderPlan (zero-alloc path). */
  private entriesBuffer: RenderQueueEntry[] = [];
  public readonly type = "canvas";
  private readonly screenBackgroundEffects: Map<string, EffectDrawer<CanvasRenderingContext2D, TRegistry>> = new Map();
  private readonly backgroundEffects: Map<string, EffectDrawer<CanvasRenderingContext2D, TRegistry>> = new Map();
  private readonly worldEffects: Map<string, EffectDrawer<CanvasRenderingContext2D, TRegistry>> = new Map();
  private readonly foregroundEffects: Map<string, EffectDrawer<CanvasRenderingContext2D, TRegistry>> = new Map();
  private readonly postProcessEffects: Map<string, EffectDrawer<CanvasRenderingContext2D, TRegistry>> = new Map();
  /** Drawer keys already reported as invalid, so the 60 fps loop logs once. */
  private readonly warnedDrawerKeys = new Set<string>();
  private readonly frameTimeMeter = new FrameTimeMeter(300);
  private readonly adaptiveMeter = new FrameTimeMeter(300);
  private readonly adaptiveStats: FrameTimeStats = { p50: 0, p95: 0, p99: 0, count: 0, lastFrameMs: 0 };
  private adaptiveSampleTick = 0;

  private lastCanvas: HTMLCanvasElement | OffscreenCanvas | null = null;
  private lastScreenConfig: { width: number; height: number } | null = null;
  private lastScreenWidth = -1;
  private lastScreenHeight = -1;
  private lastDpr = -1;

  private transitionSnapshotScene: unknown | null = null;
  private isTransitionSnapshotCaptured = false;
  private transitionSnapshotWidth = -1;
  private transitionSnapshotHeight = -1;

  public syncSize(canvas: HTMLCanvasElement | OffscreenCanvas, screenConfig?: { width: number; height: number }): void {
    const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    if (!screenConfig) return;

    if (
      this.lastCanvas === canvas &&
      this.lastScreenWidth === screenConfig.width &&
      this.lastScreenHeight === screenConfig.height &&
      this.lastDpr === dpr
    ) {
      return;
    }

    this.lastCanvas = canvas;
    this.lastScreenConfig = screenConfig;
    this.lastScreenWidth = screenConfig.width;
    this.lastScreenHeight = screenConfig.height;
    this.lastDpr = dpr;

    const targetWidth = Math.round(screenConfig.width * dpr);
    const targetHeight = Math.round(screenConfig.height * dpr);
    if (canvas.width !== targetWidth) {
      canvas.width = targetWidth;
    }
    if (canvas.height !== targetHeight) {
      canvas.height = targetHeight;
    }
  }

  public getFrameTimeStats(): FrameTimeStats {
    return this.frameTimeMeter.getStats();
  }

  private drawPerfHud(ctx: CanvasRenderingContext2D, stats: FrameTimeStats): void {
    const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    ctx.save();
    ctx.setTransform?.(dpr, 0, 0, dpr, 0, 0);
    ctx.font = "11px monospace";
    const text = `p50:${stats.p50.toFixed(2)}ms | p95:${stats.p95.toFixed(2)}ms | p99:${stats.p99.toFixed(2)}ms (${stats.count}f)`;
    const metrics = ctx.measureText(text);
    const bgWidth = metrics.width + 12;
    const bgHeight = 18;
    ctx.fillStyle = RENDERER_COLOR_TOKENS.perfHudBackground;
    ctx.fillRect(6, 6, bgWidth, bgHeight);
    ctx.strokeStyle = RENDERER_COLOR_TOKENS.perfHudStroke;
    ctx.lineWidth = 1;
    ctx.strokeRect(6, 6, bgWidth, bgHeight);
    ctx.fillStyle = RENDERER_COLOR_TOKENS.perfHudText;
    ctx.textBaseline = "middle";
    ctx.fillText(text, 12, 6 + bgHeight / 2);
    ctx.restore();
  }

  constructor(
    private readonly shapeDrawers: Map<string, ShapeDrawer<CanvasRenderingContext2D, TRegistry>> = new Map()
  ) {
    if (!this.shapeDrawers.has("sprite")) {
      this.shapeDrawers.set("sprite", new CanvasSpriteDrawer<TRegistry>());
    }
    if (!this.shapeDrawers.has("Circle")) {
      this.shapeDrawers.set("Circle", new CanvasCircleDrawer());
    }
    if (!this.shapeDrawers.has("circle")) {
      this.shapeDrawers.set("circle", new CanvasCircleDrawer());
    }
    if (!this.shapeDrawers.has("Box")) {
      this.shapeDrawers.set("Box", new CanvasBoxDrawer());
    }
    if (!this.shapeDrawers.has("box")) {
      this.shapeDrawers.set("box", new CanvasBoxDrawer());
    }
    if (!this.shapeDrawers.has("Polygon")) {
      this.shapeDrawers.set("Polygon", new CanvasPolygonDrawer());
    }
    if (!this.shapeDrawers.has("polygon")) {
      this.shapeDrawers.set("polygon", new CanvasPolygonDrawer());
    }
  }

  /**
   * Reports an invalid drawer once per key and rejects it at the registration
   * boundary. A truthy value without `draw()` used to crash every frame in
   * `renderWorld`; logging here identifies the registrant instead.
   */
  private warnInvalidDrawer(kind: string, name: string, drawer: unknown): void {
    warnInvalidDrawerOnce(this.warnedDrawerKeys, "CanvasRenderer", kind, name, drawer);
  }

  public registerShape(name: string, drawer: ShapeDrawer<CanvasRenderingContext2D, TRegistry>): void {
    registerValidatedDrawer(this.shapeDrawers, this.warnedDrawerKeys, "CanvasRenderer", "shape", name, drawer);
  }

  public registerBackgroundEffect(name: string, drawer: EffectDrawer<CanvasRenderingContext2D, TRegistry>): void {
    registerValidatedDrawer(this.backgroundEffects, this.warnedDrawerKeys, "CanvasRenderer", "background effect", name, drawer);
  }

  /** Draws across the complete canvas surface before viewport fitting and clipping. */
  public registerScreenBackgroundEffect(name: string, drawer: EffectDrawer<CanvasRenderingContext2D, TRegistry>): void {
    registerValidatedDrawer(this.screenBackgroundEffects, this.warnedDrawerKeys, "CanvasRenderer", "screen background effect", name, drawer);
  }

  /**
   * World-space pass: drawn after the camera transform (position, zoom, VisualOffset)
   * and before entities. Drawers receive world coordinates. Use for world-anchored
   * geometry (walkable floors, ground decals) that must align with entity positions.
   */
  public registerWorldEffect(name: string, drawer: EffectDrawer<CanvasRenderingContext2D, TRegistry>): void {
    registerValidatedDrawer(this.worldEffects, this.warnedDrawerKeys, "CanvasRenderer", "world effect", name, drawer);
  }

  public registerForegroundEffect(name: string, drawer: EffectDrawer<CanvasRenderingContext2D, TRegistry>): void {
    registerValidatedDrawer(this.foregroundEffects, this.warnedDrawerKeys, "CanvasRenderer", "foreground effect", name, drawer);
  }

  /** Screen-space pass after letterbox/camera restores (bloom, CRT, color grade). */
  public registerPostProcessEffect(name: string, drawer: EffectDrawer<CanvasRenderingContext2D, TRegistry>): void {
    registerValidatedDrawer(this.postProcessEffects, this.warnedDrawerKeys, "CanvasRenderer", "post-process effect", name, drawer);
  }

  public render(world: World<TRegistry>, ctx: CanvasRenderingContext2D): void {
    const sceneManager = world.getResource<SceneManager>("SceneManager");
    if (sceneManager) {
      const state = sceneManager.getState();
      if (state === SceneState.UNLOADING || state === SceneState.LOADING) {
        const progress = sceneManager.transitionProgress;
        const effect = sceneManager.getActiveTransitionEffect();
        let options = sceneManager.getTransitionOptions();

        const drawsBoth = effect?.drawsBothScenes === true;

        if (drawsBoth) {
          const oldScene = sceneManager.getTransitionOldScene();
          const newScene = sceneManager.getTransitionNewScene();
          if (newScene) {
            this.renderSceneWorld(newScene, ctx);
          } else {
            this.renderWorld(world, ctx);
          }
          if (oldScene) {
            const canvas = ctx.canvas;
            if (canvas) {
              const off = this.getOffscreen(canvas.width, canvas.height);
              const octx = off.getContext("2d");
              if (octx) {
                if (
                  this.transitionSnapshotScene !== oldScene ||
                  !this.isTransitionSnapshotCaptured ||
                  this.transitionSnapshotWidth !== canvas.width ||
                  this.transitionSnapshotHeight !== canvas.height ||
                  this.lastDpr !== (typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1)
                ) {
                  octx.clearRect(0, 0, off.width, off.height);
                  this.renderSceneWorld(oldScene, octx);
                  this.transitionSnapshotScene = oldScene;
                  this.isTransitionSnapshotCaptured = true;
                  this.transitionSnapshotWidth = canvas.width;
                  this.transitionSnapshotHeight = canvas.height;
                }
                if (!options) {
                  options = {};
                }
                options = { ...options, offscreenCanvas: off };
              }
            }
          }
          if (effect) {
            effect.render(ctx, progress, options);
          }
          return;
        }

        if (progress <= 0.5) {
          const oldScene = sceneManager.getTransitionOldScene();
          if (oldScene) {
            this.renderSceneWorld(oldScene, ctx);
          } else {
            this.renderWorld(world, ctx);
          }
        } else {
          const newScene = sceneManager.getTransitionNewScene();
          if (newScene) {
            this.renderSceneWorld(newScene, ctx);
          } else {
            this.renderWorld(world, ctx);
          }
        }

        if (effect) {
          effect.render(ctx, progress, options);
        }
        return;
      } else {
        this.transitionSnapshotScene = null;
        this.isTransitionSnapshotCaptured = false;
      }
    } else {
      this.transitionSnapshotScene = null;
      this.isTransitionSnapshotCaptured = false;
    }

    this.renderWorld(world, ctx);
  }

  private _offscreenCanvas: { width: number; height: number; getContext(type: "2d"): CanvasRenderingContext2D | null } | null = null;

  private getOffscreen(width: number, height: number): { width: number; height: number; getContext(type: "2d"): CanvasRenderingContext2D | null } {
    if (typeof document === "undefined") {
      return { width, height, getContext: () => null };
    }
    if (!this._offscreenCanvas) {
      this._offscreenCanvas = document.createElement("canvas");
    }
    if (this._offscreenCanvas.width !== width || this._offscreenCanvas.height !== height) {
      this._offscreenCanvas.width = width;
      this._offscreenCanvas.height = height;
    }
    return this._offscreenCanvas;
  }

  /**
   * Renders a transition scene's world. Transition scenes may carry any
   * component registry (SceneManager is heterogeneous by design), while this
   * renderer's drawers are typed for TRegistry; the render plan only reads
   * core structural components (Transform/Render/Camera2D), so the world is
   * viewed as World<TRegistry> here — the single cast for all transitions.
   */
  private renderSceneWorld(scene: Scene, ctx: CanvasRenderingContext2D): void {
    this.renderWorld(scene.getWorld() as unknown as World<TRegistry>, ctx);
  }

  private renderWorld(world: World<TRegistry>, ctx: CanvasRenderingContext2D): void {
    const isPerfEnabled = Boolean(
      (typeof globalThis !== "undefined" && globalThis.__ARCADE_PERF__) ||
      world.getResource("DebugPerf")
    );
    const hasPerfClock = typeof performance !== "undefined";
    const startMs = hasPerfClock ? performance.now() : 0;

    const canvas = ctx.canvas;
    const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;

    const screenConfig = world.getResource<{ width: number; height: number }>("ScreenConfig");
    if (canvas && screenConfig && (screenConfig !== this.lastScreenConfig || dpr !== this.lastDpr || canvas !== this.lastCanvas)) {
      this.syncSize(canvas, screenConfig);
    }

    const logicalWidth = screenConfig?.width ?? (canvas.width / dpr);
    const logicalHeight = screenConfig?.height ?? (canvas.height / dpr);

    const plan = buildRenderPlan(world, this.entriesBuffer);
    this.entriesBuffer = plan.entries;

    const { viewportWidth, viewportHeight, entries, mainCamera } = plan;

    // Always compute viewport fit from current screenConfig and render plan dimensions.
    // Do NOT use viewportSnapshot?.game as a shortcut, because its cached scale/scaleX/scaleY
    // may be stale after a resize/DPR change, causing the half-right clipping bug (see
    // TECHNICAL_AUDIT_REPORT.md → Fallo #1). The snapshot resource is still published for
    // other consumers (input, UI), but rendering must use current dimensions.
    const viewportFit = computeViewportFit(screenConfig, viewportWidth, viewportHeight);
    const { scale, offsetX, offsetY } = viewportFit;

    canvasViewportAdapter.setTransform(ctx, dpr, 0, 0, dpr, 0, 0);

    canvasViewportAdapter.fillRect(ctx, 0, 0, logicalWidth, logicalHeight, RENDERER_COLOR_TOKENS.clear);

    // Surface-space backgrounds run before letterboxing, viewport clipping and camera transforms.
    // Avoid save/restore work on every frame when no screen-space drawer is registered.
    if (this.screenBackgroundEffects.size > 0) {
      ctx.save();
      executeEffectPass(this.screenBackgroundEffects, ctx, world, this.warnedDrawerKeys, "CanvasRenderer", "screen background effect");
      ctx.restore();
    }

    canvasViewportAdapter.save(ctx);
    canvasViewportAdapter.translate(ctx, offsetX, offsetY);
    canvasViewportAdapter.scale(ctx, scale, scale);

    canvasViewportAdapter.clipRect(ctx, 0, 0, viewportWidth, viewportHeight);

    executeEffectPass(this.backgroundEffects, ctx, world, this.warnedDrawerKeys, "CanvasRenderer", "background effect");

    const colliderType = "Collider" as Extract<keyof TRegistry, string>;

    // Extract camera state using shared utility
    const camera = extractCameraState(mainCamera);

    ctx.save();

    // Apply camera transform using shared utility
    applyCameraTransform(ctx, camera, canvasCameraAdapter);

    // World-space effects share the exact camera transform applied to entities
    // and draw beneath them (walkable floors, ground decals).
    executeEffectPass(this.worldEffects, ctx, world, this.warnedDrawerKeys, "CanvasRenderer", "world effect");

    let lastColor = "";

    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      const entity = entry.entity;
      const render = entry.render;
      const transform = entry.transform;

      ctx.save();

      // Unwind camera for ignoreCamera entities
      unwindCameraTransform(ctx, camera, render.ignoreCamera ?? false, canvasCameraAdapter);

      // Compute visual offset using shared utility
      const visualOffsetType = "VisualOffset" as Extract<keyof TRegistry, string>;
      const visualOffsetValue: unknown = world.getComponent(entity, visualOffsetType);
      const visualOffset = isVisualOffsetComponent(visualOffsetValue) ? visualOffsetValue : undefined;

      // Compute entity transform using shared utility
      const entityTransform = computeEntityTransform(transform, render, visualOffset);

      // Apply entity transform using shared utility
      applyEntityTransform(ctx, entityTransform, render.opacity, {
        ...canvasEntityAdapter,
        setGlobalAlpha: (ctx, alpha) => { ctx.globalAlpha = alpha; },
      });

      const drawColor = render.color || "white";
      if (drawColor !== lastColor) {
        ctx.fillStyle = drawColor;
        ctx.strokeStyle = drawColor;
        lastColor = drawColor;
      }

      // Draw with fallback chain using shared utility
      drawWithFallback(ctx, world, entity, render, this.shapeDrawers, colliderType, {
        drawCustom: (ctx, world, entity, drawer) => drawer.draw(ctx, world, entity),
        drawDefault: (ctx, world, entity, shapeTypeStr, drawer) => drawer.draw(ctx, world, entity),
        drawPlaceholder: (ctx, size) => {
          ctx.beginPath();
          ctx.arc(0, 0, size / 2, 0, Math.PI * 2);
          ctx.fill();
        },
        warnInvalidDrawer: this.warnInvalidDrawer.bind(this),
      });

      ctx.restore();
    }

    executeEffectPass(this.foregroundEffects, ctx, world, this.warnedDrawerKeys, "CanvasRenderer", "foreground effect");

    ctx.restore(); // camera
    ctx.restore(); // viewport letterbox

    // True screen-space post-process (bloom, etc.) after camera/letterbox restores.
    if (this.postProcessEffects.size > 0) {
      ctx.save();
      ctx.setTransform?.(1, 0, 0, 1, 0, 0);
      executeEffectPass(this.postProcessEffects, ctx, world, this.warnedDrawerKeys, "CanvasRenderer", "post-process effect");
      ctx.restore();
    }

    if (hasPerfClock) {
      const durationMs = performance.now() - startMs;
      this.adaptiveSampleTick = recordAdaptiveRenderSample(
        world,
        this.adaptiveMeter,
        durationMs,
        this.adaptiveStats,
        this.adaptiveSampleTick
      );
      if (isPerfEnabled) {
        this.frameTimeMeter.record(durationMs);
        this.drawPerfHud(ctx, this.frameTimeMeter.getStats());
      }
    }
  }
}
