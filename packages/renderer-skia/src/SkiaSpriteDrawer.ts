import { calculateSpriteDestinationRect, World, Entity, SpriteComponent, AssetLoader, ShapeDrawer, CoreComponentRegistry, SPRITE_FAILURE_PLACEHOLDER_COLOR, computeSpriteTransform, applySpriteTransform, recordSpriteFailure, clearSpriteFailure, shouldDrawSpritePlaceholder, shouldWarnSpriteFailure, getSpritePlaceholderSize } from "@tiny-aster/core";
import { SkCanvas, SkPaint, Skia, SkImage, BlendMode, PaintStyle } from "@shopify/react-native-skia";

const skiaImageCache = new Map<string, SkImage>();
const skiaPendingLoads = new Set<string>();

/**
 * Shape accepted for image dimension reads: either a Skia `SkImage` (whose
 * `width()`/`height()` are methods) or a plain object with numeric `width`/
 * `height` properties. Centralises the dimension access so callers do not need
 * `as unknown as { width?: unknown; height?: unknown }` casts.
 */
interface SkiaImageLike {
  width?: number | (() => number);
  height?: number | (() => number);
}

/**
 * Type guard narrowing `unknown` to `SkImage`. A Skia image exposes `width()`
 * and `height()` as functions.
 */
function isSkiaImage(value: unknown): value is SkImage {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as SkImage).width === "function" &&
    typeof (value as SkImage).height === "function"
  );
}

declare const __DEV__: boolean;

const isDev = typeof __DEV__ !== "undefined"
  ? __DEV__
  : (typeof process !== "undefined" ? process.env.NODE_ENV !== "production" : true);

/** Test hook: clears per-entity sprite failure counters (delegates to shared). */
export { resetSpriteDrawFailures as resetSkiaSpriteDrawFailures } from "@tiny-aster/core";

function resolveSkiaImage(uri: string, callback: (img: SkImage) => void): void {
  if (typeof Skia === "undefined" || !Skia) return;
  const cached = skiaImageCache.get(uri);
  if (cached) {
    callback(cached);
    return;
  }
  if (skiaPendingLoads.has(uri)) {
    return;
  }
  skiaPendingLoads.add(uri);
  Skia.Data.fromURI(uri).then((data) => {
    if (data) {
      const skImg = Skia.Image.MakeImageFromEncoded(data);
      if (skImg) {
        skiaImageCache.set(uri, skImg);
        callback(skImg);
      }
    }
  }).catch((err) => {
    console.error("Error loading Skia image from URI:", uri, err);
  }).finally(() => {
    skiaPendingLoads.delete(uri);
  });
}

interface MiniExpoAsset {
  uri?: string;
  localUri?: string;
}

/**
 * Drawer for rendering SpriteComponent using React Native Skia.
 */
export class SkiaSpriteDrawer<TRegistry extends CoreComponentRegistry = CoreComponentRegistry> implements ShapeDrawer<SkCanvas, TRegistry> {
  constructor(private readonly paint: SkPaint) {}

  public draw(canvas: SkCanvas, world: World<TRegistry>, entity: Entity): void {
    if (typeof Skia === "undefined" || !Skia) return;

    const sprite = world.getComponent(entity, "Sprite" as Extract<keyof TRegistry, string>) as SpriteComponent | undefined;
    if (!sprite) return this.handleDrawFailure(canvas, world, entity, "missing Sprite component");

    const assetLoader = world.getResource<AssetLoader>("AssetLoader");
    if (!assetLoader) return this.handleDrawFailure(canvas, world, entity, "missing AssetLoader resource");

    const key = sprite.textureId || sprite.assetKey;
    if (!key) return this.handleDrawFailure(canvas, world, entity, "missing textureId/assetKey");

    const rawImg = assetLoader.get<unknown>(key);
    if (!rawImg) return this.handleDrawFailure(canvas, world, entity, `asset "${key}" not loaded`);

    let img: SkImage | null = null;
    if (rawImg && isSkiaImage(rawImg) && !("localUri" in rawImg) && !("uri" in rawImg)) {
      img = rawImg;
    } else if (rawImg && typeof rawImg === "object") {
      const miniAsset = rawImg as MiniExpoAsset;
      const uri = miniAsset.localUri || miniAsset.uri;
      if (uri) {
        const cached = skiaImageCache.get(uri);
        if (cached) {
          img = cached;
        } else {
          resolveSkiaImage(uri, (_skImg) => {
            // Trigger redrawing by marking something, but simply loading is enough for next frames
          });
        }
      }
    }

    if (!img) return this.handleDrawFailure(canvas, world, entity, "image still loading");

    canvas.save();

    // Use shared sprite transform utilities
    const spriteTransform = computeSpriteTransform(sprite);
    applySpriteTransform(canvas, spriteTransform, {
      scale: (canvas, x, y) => canvas.scale(x, y),
    });

    // Destructure for destination rect calculation
    const { anchorX, anchorY, spriteScale } = spriteTransform;

    // Tint (Skia has color filters for tinting)
    if (sprite.tint) {
      const tintColor = Skia.Color(sprite.tint);
      const colorFilter = Skia.ColorFilter.MakeBlend(tintColor, BlendMode.SrcIn);
      this.paint.setColorFilter(colorFilter);
    } else {
      this.paint.setColorFilter(null);
    }

    const dims: SkiaImageLike = img;
    if (sprite.srcRect) {
      const { x, y, w, h } = sprite.srcRect;
      const destination = calculateSpriteDestinationRect(
        w * spriteScale,
        h * spriteScale,
        { x: anchorX, y: anchorY }
      );
      if (!destination) {
        this.paint.setColorFilter(null);
        canvas.restore();
        return this.handleDrawFailure(canvas, world, entity, "invalid destination rect");
      }
      const src = Skia.XYWHRect(x, y, w, h);
      const dest = Skia.XYWHRect(
        destination.x,
        destination.y,
        destination.width,
        destination.height
      );
      canvas.drawImageRect(img, src, dest, this.paint);
    } else {
      const w = typeof dims.width === "function" ? dims.width() : (dims.width ?? 0);
      const h = typeof dims.height === "function" ? dims.height() : (dims.height ?? 0);
      if (w <= 0 || h <= 0) {
        this.paint.setColorFilter(null);
        canvas.restore();
        return this.handleDrawFailure(canvas, world, entity, "invalid image dimensions");
      }
      const destination = calculateSpriteDestinationRect(
        w * spriteScale,
        h * spriteScale,
        { x: anchorX, y: anchorY }
      );
      if (!destination) {
        this.paint.setColorFilter(null);
        canvas.restore();
        return this.handleDrawFailure(canvas, world, entity, "invalid destination rect");
      }
      const dest = Skia.XYWHRect(
        destination.x,
        destination.y,
        destination.width,
        destination.height
      );
      const src = Skia.XYWHRect(0, 0, w, h);
      canvas.drawImageRect(img, src, dest, this.paint);
    }

    // Reset color filter
    this.paint.setColorFilter(null);

    clearSpriteFailure(entity);
    canvas.restore();
  }

  /**
   * Records a sprite draw failure. Short transient gaps (image still loading)
   * stay invisible; persistent failures render a visible magenta placeholder
   * and emit a throttled dev warning instead of hiding the entity forever.
   */
  private handleDrawFailure(
    canvas: SkCanvas,
    world: World<TRegistry>,
    entity: Entity,
    reason: string
  ): void {
    recordSpriteFailure(entity);
    if (!shouldDrawSpritePlaceholder(entity)) return;

    if (shouldWarnSpriteFailure(entity, isDev)) {
      console.warn(
        `[SkiaSpriteDrawer] Sprite for entity ${entity} is not drawable (${reason}); drawing a visible placeholder.`
      );
    }

    const size = getSpritePlaceholderSize(world, entity);
    const paint = Skia.Paint();
    paint.setStyle(PaintStyle.Fill);
    paint.setColor(Skia.Color(SPRITE_FAILURE_PLACEHOLDER_COLOR));
    canvas.drawRect(Skia.XYWHRect(-size * 0.5, -size, size, size), paint);
  }
}
