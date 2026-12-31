# @arcadekernel/renderer-skia

React Native Skia implementation of the `Renderer` contract from `@arcadekernel/core` and the `IRenderSurface2D` surface contract from `@arcadekernel/renderer-2d`. Used for GPU-accelerated native builds (iOS/Android via Expo).

## Installation

```bash
pnpm add @arcadekernel/renderer-skia @arcadekernel/core @arcadekernel/renderer-2d @shopify/react-native-skia
```

## What lives here

- **`SkiaRenderer`**: implements the core `Renderer` interface using `@shopify/react-native-skia` primitives and supports `registerShape`, `registerBackgroundEffect`, `registerWorldEffect`, and `registerPostProcessEffect`.
- **`SkiaSurface`**: `IRenderSurface2D` adapter over `SkCanvas`, reusing `SkPaint`, `SkPath`, and bounded LRU caches (`SkColor`, `SkFont`, `SkPicture`) to minimize JS-to-JSI allocations on Hermes.
- **`SkiaShapeDrawers` & `SkiaSpriteDrawer`**: shape and sprite drawer registries mirroring `@arcadekernel/renderer-canvas`.
- **`SkiaTrailDrawer`**: Skia trail ribbon rendering.
- **Post-processing (`SkiaPostProcess`)**: `SkiaVignettePass`, `SkiaScreenFlashPass`, and `SkiaSelectiveBloomPass` providing backend parity with `CanvasPostProcess`.

## Peer dependencies

Requires `@shopify/react-native-skia` (`^2.6.0`) provided by the consuming application.

## Parity with `@arcadekernel/renderer-canvas`

This package implements the same `Renderer` and `IRenderSurface2D` contract surfaces as `@arcadekernel/renderer-canvas` (`registerShape`, `registerBackgroundEffect`, `registerWorldEffect`, `registerPostProcessEffect`, `type` discriminator). Shared procedural drawing should target `IRenderSurface2D` in `@arcadekernel/renderer-2d` so both backends stay in sync.

## Scripts

```bash
pnpm --filter=@arcadekernel/renderer-skia build
pnpm --filter=@arcadekernel/renderer-skia typecheck
pnpm --filter=@arcadekernel/renderer-skia test
pnpm --filter=@arcadekernel/renderer-skia lint
```
