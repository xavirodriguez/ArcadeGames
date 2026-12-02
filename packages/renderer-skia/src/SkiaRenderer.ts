import { World, Renderer, CoreComponentRegistry, ShapeType, ShapeDrawer, EffectDrawer, ColliderComponent, buildRenderPlan, RenderQueueEntry, hasDrawMethod, isVisualOffsetComponent, RenderComponent, TransformComponent, RenderCameraState, computeViewportFit, extractCameraState, applyCameraTransform, unwindCameraTransform, computeEntityTransform, applyEntityTransform, computeVisualOffset, drawWithFallback } from "@tiny-aster/core";
import { SkCanvas, SkPaint, Skia, PaintStyle, ClipOp } from "@shopify/react-native-skia";
import { SkiaCircleDrawer, SkiaBoxDrawer, SkiaPolygonDrawer } from "./SkiaShapeDrawers";
import { SkiaSpriteDrawer } from "./SkiaSpriteDrawer";
import { skiaCameraAdapter, skiaEntityAdapter, skiaViewportAdapter } from "./SkiaAdapter";

/**
 * Skia renderer implementation for TinyAster using @shopify/react-native-skia.
 */
export class SkiaRenderer<TRegistry extends CoreComponentRegistry = CoreComponentRegistry> implements Renderer<TRegistry, SkCanvas> {
  private paint: SkPaint;
  /** Reusable buffer passed to buildRenderPlan (zero-alloc path). */
  private entriesBuffer: RenderQueueEntry[] = [];
  public readonly type = "skia";
  private readonly backgroundEffects: Map<string, EffectDrawer<SkCanvas, TRegistry>> = new Map();
  private readonly worldEffects: Map<string, EffectDrawer<SkCanvas, TRegistry>> = new Map();
  private readonly foregroundEffects: Map<string, EffectDrawer<SkCanvas, TRegistry>> = new Map();
  /** Drawer keys already reported as invalid, so the 60 fps loop logs once. */
  private readonly warnedDrawerKeys = new Set<string>();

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
    const key = `${kind}:${name}`;
    if (this.warnedDrawerKeys.has(key)) return;
    this.warnedDrawerKeys.add(key);
    console.error(
      `[SkiaRenderer] Invalid ${kind} drawer "${name}": expected an object with a draw() method.`,
      drawer
    );
    if (typeof console.trace === "function") {
      console.trace();
    }
  }

  public registerShape(name: string, drawer: ShapeDrawer<SkCanvas, TRegistry>): void {
    if (!hasDrawMethod(drawer)) {
      this.warnInvalidDrawer("shape", name, drawer);
      return;
    }
    this.shapeDrawers.set(name, drawer);
  }

  public registerBackgroundEffect(name: string, drawer: EffectDrawer<SkCanvas, TRegistry>): void {
    if (!hasDrawMethod(drawer)) {
      this.warnInvalidDrawer("background effect", name, drawer);
      return;
    }
    this.backgroundEffects.set(name, drawer);
  }

  /**
   * World-space pass: drawn after the camera transform (position, zoom, VisualOffset)
   * and before entities. Drawers receive world coordinates. Use for world-anchored
   * geometry (walkable floors, ground decals) that must align with entity positions.
   */
  public registerWorldEffect(name: string, drawer: EffectDrawer<SkCanvas, TRegistry>): void {
    if (!hasDrawMethod(drawer)) {
      this.warnInvalidDrawer("world effect", name, drawer);
      return;
    }
    this.worldEffects.set(name, drawer);
  }

  public registerForegroundEffect(name: string, drawer: EffectDrawer<SkCanvas, TRegistry>): void {
    if (!hasDrawMethod(drawer)) {
      this.warnInvalidDrawer("foreground effect", name, drawer);
      return;
    }
    this.foregroundEffects.set(name, drawer);
  }

  public render(world: World<TRegistry>, canvas: SkCanvas, _interpolation?: number): void {
    const screenConfig = world.getResource<{ width: number; height: number }>("ScreenConfig");
    const plan = buildRenderPlan(world, this.entriesBuffer);
    // Keep buffer reference in case buildRenderPlan replaced the array
    this.entriesBuffer = plan.entries;

    const { viewportWidth, viewportHeight, entries, mainCamera } = plan;

    const viewportFit = computeViewportFit(screenConfig, viewportWidth, viewportHeight);
    const { scale, offsetX, offsetY } = viewportFit;

    skiaViewportAdapter.save(canvas);

    // Always clear to black to prevent smearing / ghosting, matching CanvasRenderer behaviour.
    this.paint.reset();
    this.paint.setStyle(PaintStyle.Fill);
    this.paint.setColor(Skia.Color("#000000"));
    if (screenConfig && screenConfig.width > 0 && screenConfig.height > 0) {
      canvas.drawRect(Skia.XYWHRect(0, 0, screenConfig.width, screenConfig.height), this.paint);
    } else {
      canvas.drawRect(Skia.XYWHRect(0, 0, viewportWidth, viewportHeight), this.paint);
    }

    skiaViewportAdapter.translate(canvas, offsetX, offsetY);
    skiaViewportAdapter.scale(canvas, scale, scale);
    skiaViewportAdapter.clipRect(canvas, 0, 0, viewportWidth, viewportHeight);

    // Draw background effects first (e.g. scrolling starfield, retro CRT)
    for (const [name, drawer] of this.backgroundEffects) {
      if (!hasDrawMethod(drawer)) {
        this.warnInvalidDrawer("background effect", name, drawer);
        continue;
      }
      drawer.draw(canvas, world);
    }

    const colliderType = "Collider" as Extract<keyof TRegistry, string>;

    // Extract camera state using shared utility
    const camera = extractCameraState(mainCamera);

    skiaEntityAdapter.save(canvas);

    // Apply camera transform using shared utility
    applyCameraTransform(canvas, camera, skiaCameraAdapter);

    // World-space effects share the exact camera transform applied to entities
    // and draw beneath them (walkable floors, ground decals).
    for (const [name, drawer] of this.worldEffects) {
      if (!hasDrawMethod(drawer)) {
        this.warnInvalidDrawer("world effect", name, drawer);
        continue;
      }
      drawer.draw(canvas, world);
    }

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
      const computedVisualOffset = computeVisualOffset(visualOffset);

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
    for (const [name, drawer] of this.foregroundEffects) {
      if (!hasDrawMethod(drawer)) {
        this.warnInvalidDrawer("foreground effect", name, drawer);
        continue;
      }
      drawer.draw(canvas, world);
    }

    canvas.restore();
    canvas.restore();
  }
}
