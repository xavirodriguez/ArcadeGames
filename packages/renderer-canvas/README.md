# @arcadekernel/renderer-canvas

HTML5 `<canvas>` 2D implementation of the `Renderer` contract from `@arcadekernel/core` and the `IRenderSurface2D` surface contract from `@arcadekernel/renderer-2d`. Used for Web builds (`pnpm web`).

## Installation

```bash
pnpm add @arcadekernel/renderer-canvas @arcadekernel/core @arcadekernel/renderer-2d
```

## What lives here

- **`CanvasRenderer`**: implements the core `Renderer` interface (`type = "canvas"`), drives the render loop against a 2D canvas context, manages `ScreenConfig`/`ViewportSnapshot` publishing, and supports `registerShape`, `registerBackgroundEffect`, `registerWorldEffect`, and `registerPostProcessEffect`.
- **`Canvas2DSurface`**: `IRenderSurface2D` adapter over `CanvasRenderingContext2D` / `OffscreenCanvasRenderingContext2D` (with offscreen `drawCachedLayer` caching).
- **`CanvasShapeDrawers` & `CanvasSpriteDrawer`**: default and custom shape/sprite drawer registries.
- **`CanvasTrailDrawer`**: Canvas 2D trail ribbon rendering.
- **Post-processing (`CanvasPostProcess`)**: `CanvasSelectiveBloomPass`, `CanvasVignettePass`, `CanvasScreenFlashPass`, `triggerScreenFlash`, and `SCREEN_FLASH_RESOURCE` (integrated with `RenderLayerToggleRegistry`).
- **Procedural textures (`CanvasProceduralTextures`)**: `CanvasProceduralTextureCache` generating tileable offscreen textures and `CanvasPattern`s from `@arcadekernel/renderer-2d` noise helpers.

## Integration notes

Shape and world-effect drawers must be registered explicitly (`registerShape`, `registerBackgroundEffect`, `registerWorldEffect`) and draw in **local coordinates** (the renderer applies entity and camera transforms before calling `draw`).

## Scripts

```bash
pnpm --filter=@arcadekernel/renderer-canvas build
pnpm --filter=@arcadekernel/renderer-canvas typecheck
pnpm --filter=@arcadekernel/renderer-canvas lint
```
