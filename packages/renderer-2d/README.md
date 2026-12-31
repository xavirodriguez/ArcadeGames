# @arcadekernel/renderer-2d

Backend-agnostic immediate 2D drawing surface (`IRenderSurface2D`), shared procedural drawing helpers, and headless ephemeral VFX controller (`VisualFXController`) shared across `@arcadekernel/renderer-canvas` (Web) and `@arcadekernel/renderer-skia` (React Native / Skia).

## Installation

```bash
pnpm add @arcadekernel/renderer-2d @arcadekernel/core
```

## What lives here

- **Surface contract (`IRenderSurface2D`)**: unified immediate-mode 2D drawing API (`SurfaceBlendMode`, `SurfaceColorStop`, `SurfacePoint2D`, `SurfaceTextOptions`) implemented by `Canvas2DSurface` and `SkiaSurface` (ADR-027).
- **Headless VFX (`VisualFXController`)**: presentation-only ephemeral particles, shrapnel shards, Voronoi craters, and deflection waves driven by `presentationRng` and clamped `rawDt`.
- **Shared drawing primitives**:
  - `drawSurfaceTrailRibbon` — tapered trail ribbon rendering.
  - `drawSurfaceDirectionalShadow`, `drawSurfaceHazardStripes`, `drawSurfaceRivet`, `drawSurfaceVoronoiCraters`.
  - 2.5D belt-scroller primitives: `drawSurfaceBeltShadow`, `drawSurfaceGroundShockwave`, `drawSurfaceGroundTelegraph`, `drawSurfaceSilhouetteAfterimage`, `drawSurfaceSwingArc`.
  - Hierarchical skeletal/rig helper: `drawRig2D` (`Rig2DNodeSpec`, `Rig2DPoseOverride`, `Rig2DDrawOptions`).
- **Scene layering & parallax**:
  - `ParallaxLayerManager` and `computeParallaxTileSpan`.
  - `RenderLayerToggleRegistry` (`RenderLayerCostTier`, `RenderLayerDescriptor`).
- **Procedural noise & textures**: `generateProceduralTexturePixels`, `periodicFbm2D`, `periodicValueNoise2D`, `tileableHash2D`.
- **Testing**: `MockRenderSurface2D` (`RecordedSurfaceCommand`) for deterministic headless renderer tests.

## Design constraints

- **Allowed dependencies**: `@arcadekernel/core` only.
- **Forbidden dependencies**: DOM / HTML5 Canvas APIs, `@shopify/react-native-skia`, React Native, Expo, Colyseus, or `src/games` / `src/app`. Enforced via `scripts/check-renderer-2d-boundaries.sh`.

## Scripts

```bash
pnpm --filter=@arcadekernel/renderer-2d build
pnpm --filter=@arcadekernel/renderer-2d typecheck
pnpm --filter=@arcadekernel/renderer-2d test
pnpm --filter=@arcadekernel/renderer-2d lint
```
