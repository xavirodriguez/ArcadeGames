import type { IRenderSurface2D, SurfaceColorStop } from "./IRenderSurface2D";

/**
 * Specification for a single horizontally tiling parallax layer rendered onto {@link IRenderSurface2D}.
 * @public
 */
export interface ParallaxLayerSpec {
  readonly id: string;
  /** Horizontal scroll multiplier (`0` = skybox, `0.15..0.5` = distant, `1.0` = ground, `>1` = foreground). */
  readonly parallaxX: number;
  /** Optional vertical scroll multiplier (defaults to `0`). */
  readonly parallaxY?: number;
  /** Seamless tile repeat width in logical viewport units (`<= 0` draws once without tiling). */
  readonly tileWidth: number;
  /** Ascending draw order. */
  readonly order: number;
  /** Optional atmospheric fog band drawn across the viewport immediately after this layer. */
  readonly fogBand?: {
    readonly y: number;
    readonly height: number;
    readonly stops: readonly SurfaceColorStop[];
  };
  /** Optional visibility predicate / toggle. */
  readonly enabled?: boolean;
  /** Draws one tile whose local origin `(0, 0)` is positioned at the resolved camera-wrapped offset. */
  drawTile(
    surface: IRenderSurface2D,
    tileIndex: number,
    viewportWidth: number,
    viewportHeight: number
  ): void;
}

/**
 * Computes the starting X offset and tile index for seamless camera-wrapped horizontal tiling.
 * @public
 */
export function computeParallaxTileSpan(
  cameraX: number,
  parallaxX: number,
  tileWidth: number,
  viewportWidth: number
): { startOffsetX: number; firstTileIndex: number; tileCount: number } {
  if (tileWidth <= 0 || !Number.isFinite(tileWidth)) {
    return { startOffsetX: -cameraX * parallaxX, firstTileIndex: 0, tileCount: 1 };
  }
  const scroll = cameraX * parallaxX;
  const firstTileIndex = Math.floor(scroll / tileWidth);
  const mod = ((scroll % tileWidth) + tileWidth) % tileWidth;
  const startOffsetX = -mod;
  const tileCount = Math.ceil((viewportWidth + mod) / tileWidth) + 1;
  return { startOffsetX, firstTileIndex, tileCount };
}

/**
 * Manages ordered multi-layer parallax backdrops and atmospheric fog bands over {@link IRenderSurface2D}.
 * @public
 */
export class ParallaxLayerManager {
  private layers: ParallaxLayerSpec[] = [];

  /** Registers or replaces a parallax layer by `id` and keeps layers sorted by `order`. */
  public registerLayer(layer: ParallaxLayerSpec): void {
    const idx = this.layers.findIndex((l) => l.id === layer.id);
    if (idx >= 0) {
      this.layers[idx] = layer;
    } else {
      this.layers.push(layer);
    }
    this.layers.sort((a, b) => a.order - b.order);
  }

  public removeLayer(id: string): void {
    this.layers = this.layers.filter((l) => l.id !== id);
  }

  public getLayers(): readonly ParallaxLayerSpec[] {
    return this.layers;
  }

  /** Renders all enabled layers (or a filtered order range) onto `surface`. */
  public render(
    surface: IRenderSurface2D,
    cameraX: number,
    cameraY: number,
    viewportWidth: number,
    viewportHeight: number,
    options?: {
      minOrder?: number;
      maxOrder?: number;
      isLayerEnabled?: (id: string) => boolean;
    }
  ): void {
    for (let i = 0; i < this.layers.length; i++) {
      const layer = this.layers[i];
      if (layer.enabled === false) continue;
      if (options?.isLayerEnabled && !options.isLayerEnabled(layer.id)) continue;
      if (options?.minOrder !== undefined && layer.order < options.minOrder) continue;
      if (options?.maxOrder !== undefined && layer.order > options.maxOrder) continue;

      const py = -(cameraY * (layer.parallaxY ?? 0));
      const { startOffsetX, firstTileIndex, tileCount } = computeParallaxTileSpan(
        cameraX,
        layer.parallaxX,
        layer.tileWidth,
        viewportWidth
      );

      for (let t = 0; t < tileCount; t++) {
        const tileX = startOffsetX + t * (layer.tileWidth > 0 ? layer.tileWidth : 0);
        surface.save();
        surface.translate(tileX, py);
        layer.drawTile(surface, firstTileIndex + t, viewportWidth, viewportHeight);
        surface.restore();
      }

      if (layer.fogBand) {
        surface.save();
        surface.setLinearGradient(
          0,
          layer.fogBand.y,
          0,
          layer.fogBand.y + layer.fogBand.height,
          layer.fogBand.stops
        );
        surface.fillRect(0, layer.fogBand.y, viewportWidth, layer.fogBand.height);
        surface.restore();
      }
    }
  }
}
