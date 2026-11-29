import { calculateSpriteDestinationRect, World, Entity, SpriteComponent, AssetLoader, ShapeDrawer, CoreComponentRegistry, SPRITE_FAILURE_PLACEHOLDER_COLOR } from "@tiny-aster/core";
import { SkCanvas, SkPaint, Skia, SkImage, BlendMode, PaintStyle } from "@shopify/react-native-skia";

const skiaImageCache = new Map<string, SkImage>();
const skiaPendingLoads = new Set<string>();

declare const __DEV__: boolean;

const isDev = typeof __DEV__ !== "undefined"
  ? __DEV__
  : (typeof process !== "undefined" ? process.env.NODE_ENV !== "production" : true);

/**
 * Consecutive frames an entity failed to draw its sprite. Render-only
 * diagnostic state (never gameplay): after the threshold the drawer renders a
 * visible magenta placeholder so a broken sprite is never silently invisible.
 * Keys are entity ids; pooled worlds reuse ids so the map stays bounded.
 */
const spriteDrawFailures = new Map<Entity, number>();
const SPRITE_FALLBACK_AFTER_FRAMES = 30;
const SPRITE_WARN_EVERY_FRAMES = 600;

/** Test hook: clears per-entity sprite failure counters. */
export function resetSkiaSpriteDrawFailures(): void {
  spriteDrawFailures.clear();
}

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
    if (rawImg && typeof rawImg === "object" && !("localUri" in rawImg) && !("uri" in rawImg)) {
      img = rawImg as SkImage;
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

    // Anchor
    const anchorX = sprite.anchor?.x ?? 0.5;
    const anchorY = sprite.anchor?.y ?? 0.5;
    const spriteScale = sprite.scale ?? 1;

    // Flip
    const flipX = sprite.flipX ? -1 : 1;
    const flipY = sprite.flipY ? -1 : 1;
    if (sprite.flipX || sprite.flipY) {
      canvas.scale(flipX, flipY);
    }

    // Tint (Skia has color filters for tinting)
    if (sprite.tint) {
      const tintColor = Skia.Color(sprite.tint);
      const colorFilter = Skia.ColorFilter.MakeBlend(tintColor, BlendMode.SrcIn);
      this.paint.setColorFilter(colorFilter);
    } else {
      this.paint.setColorFilter(null);
    }

    const imgAsRecord = img as unknown as { width?: unknown; height?: unknown };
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
      const w = typeof imgAsRecord.width === "function" ? (imgAsRecord.width as () => number)() : ((imgAsRecord.width as number) || 0);
      const h = typeof imgAsRecord.height === "function" ? (imgAsRecord.height as () => number)() : ((imgAsRecord.height as number) || 0);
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

    spriteDrawFailures.delete(entity);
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
    const frames = (spriteDrawFailures.get(entity) ?? 0) + 1;
    spriteDrawFailures.set(entity, frames);
    if (frames < SPRITE_FALLBACK_AFTER_FRAMES) return;

    if (isDev && (frames === SPRITE_FALLBACK_AFTER_FRAMES || frames % SPRITE_WARN_EVERY_FRAMES === 0)) {
      console.warn(
        `[SkiaSpriteDrawer] Sprite for entity ${entity} is not drawable (${reason}); drawing a visible placeholder.`
      );
    }

    const render = world.getComponent(entity, "Render" as Extract<keyof TRegistry, string>) as
      | { size?: number }
      | undefined;
    const size = Math.max(4, render?.size ?? 12);
    const paint = Skia.Paint();
    paint.setStyle(PaintStyle.Fill);
    paint.setColor(Skia.Color(SPRITE_FAILURE_PLACEHOLDER_COLOR));
    canvas.drawRect(Skia.XYWHRect(-size * 0.5, -size, size, size), paint);
  }
}
