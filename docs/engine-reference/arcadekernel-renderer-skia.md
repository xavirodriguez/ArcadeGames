# @arcadekernel/renderer-skia — Skia GPU Renderer

> **Version:** Pinned in `package.json` (workspace:*)
> **Implements:** `@arcadekernel/core` `IRenderer`
> **Platform:** Native iOS/Android (Expo + React Native Skia)
> **Dependency:** `@shopify/react-native-skia` 2.6.2
> **Source:** `packages/renderer-skia/src/`

---

## Public API
| Class | Purpose |
|-------|---------|
| `SkiaRenderer` | `IRenderer` implementation using Skia via `react-native-skia` |
| `SkiaShapeDrawers` | GPU-accelerated shapes (rect, circle, path, mesh) |
| `SkiaSpriteDrawer` | Atlas drawing with Skia `Image` + `Paint` |
| `SkiaTextDrawer` | Advanced text shaping (HarfBuzz), font fallback |
| `SkiaShaderManager` | Custom shader registration & uniform binding |

## Features
- **GPU acceleration** — 60/120 FPS on mobile
- **Custom shaders** — Distortion, bloom, chromatic aberration, SDF
- **Advanced text** — Variable fonts, RTL, emoji, ligatures
- **Render targets** — Offscreen surfaces for post-process
- **Layer effects** — Blend modes, masking, clipping paths

## Skia-Only Features (Documented Limitation)
| Feature | Usage |
|---------|-------|
| `DrawCommand.shader` | Custom fragment shader ID |
| `DrawCommand.shaderUniforms` | Uniform values per draw |
| `SkiaRenderer.createRenderTarget()` | Offscreen texture for post-process |
| `SkiaShaderManager.register()` | Load `.sksl` at runtime |

## Usage
```typescript
// Automatic via React Native provider (SkiaCanvas)
import { SkiaRenderer } from '@arcadekernel/renderer-skia';
const renderer = new SkiaRenderer({ width, height });

// Game systems use same DrawCommand components
// Skia-specific: add shader field
entity.addComponent(DrawCommand, {
  type: 'sprite',
  spriteId: 'explosion-0',
  layer: 20,
  shader: 'additive-bloom',
  shaderUniforms: { intensity: 1.5, time: world.time },
});
```

## Shader Development
- Write `.sksl` (Skia Shading Language) in `packages/renderer-skia/src/shaders/`
- Register via `SkiaShaderManager.register('name', skslSource)`
- Test on device (simulator may differ)

---

## Related ADRs
- ADR-002: Dual Renderer Architecture
- ADR-006: Sprite Pipeline
