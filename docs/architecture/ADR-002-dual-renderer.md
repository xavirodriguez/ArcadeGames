# ADR-002: Dual Renderer Architecture (Canvas + Skia)

## Status
Accepted

## Date
2026-12-03

## Context
ArcadeKernel targets:
- **Web**: Expo Web → `CanvasRenderingContext2D`
- **Native iOS/Android**: Expo + React Native → `@shopify/react-native-skia` (GPU)

We need a single game codebase that renders identically on both platforms.

## Decision
Implement **renderer abstraction layer** with two concrete backends:

### 1. Renderer Interface (`packages/core/src/renderer/IRenderer.ts`)
```typescript
interface IRenderer {
  beginFrame(): void;
  endFrame(): void;
  drawShape(drawer: ShapeDrawer, transform: Transform, color: Color): void;
  drawSprite(drawer: SpriteDrawer, transform: Transform, frame: SpriteFrame): void;
  drawText(...): void;
  // ... platform-agnostic drawing primitives
}
```

### 2. Canvas Renderer (`@arcadekernel/renderer-canvas`)
- `CanvasRenderer` implements `IRenderer`
- Uses `CanvasRenderingContext2D`
- `CanvasShapeDrawers`, `CanvasSpriteDrawer`
- Runs in browser main thread

### 3. Skia Renderer (`@arcadekernel/renderer-skia`)
- `SkiaRenderer` implements `IRenderer`
- Uses `@shopify/react-native-skia` (Skia GPU)
- `SkiaShapeDrawers`, `SkiaSpriteDrawer`
- Runs on UI thread via React Native Skia

### 4. Shared Draw Commands
Games emit **platform-agnostic draw commands** (via `DrawCommand` components)
Renderers consume commands each frame — zero game logic in renderers

### 5. Sprite Pipeline Unity
- Single `.aseprite` source → single JSON export → single TS manifest
- Both renderers consume identical `SpriteManifest` + `SpriteFrame` data
- Atlas packing shared, texture upload platform-specific

## Consequences

### Positive
- 100% shared game logic (systems, physics, input)
- Identical visual output (pixel-perfect parity goal)
- Platform-specific optimization isolated to renderer packages
- Easy to add third backend (WebGL, WebGPU, etc.)

### Negative
- Must maintain feature parity between renderers
- Skia API differs significantly from Canvas 2D
- Text rendering especially divergent
- Shader effects only on Skia (documented limitation)

## Implementation References
- `packages/core/src/renderer/IRenderer.ts`
- `packages/renderer-canvas/src/CanvasRenderer.ts`
- `packages/renderer-skia/src/SkiaRenderer.ts`
- `src/games/shared/sprites/SpriteManifest.ts`
- `packages/core/src/ecs/CoreComponents.ts` (DrawCommand components)

## Related ADRs
- ADR-006: Sprite Pipeline (Aseprite → TS)
- ADR-001: ECS Architecture (draw commands as components)
