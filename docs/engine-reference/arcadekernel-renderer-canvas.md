# @arcadekernel/renderer-canvas — Canvas 2D Renderer

> **Version:** Pinned in `package.json` (workspace:*)
> **Implements:** `@arcadekernel/core` `IRenderer`
> **Platform:** Web (Expo Web, standard browsers)
> **Source:** `packages/renderer-canvas/src/`

---

## Public API
| Class | Purpose |
|-------|---------|
| `CanvasRenderer` | `IRenderer` implementation using `CanvasRenderingContext2D` |
| `CanvasShapeDrawers` | Rectangle, circle, line, polygon, path drawing |
| `CanvasSpriteDrawer` | Sprite atlas drawing with pivot, rotation, scale, tint |
| `CanvasTextDrawer` | Text rendering with pixel/brush fonts |

## Features
- **Full parity target** with Skia renderer
- **Pixel-perfect** rendering (integer coordinates, crisp edges)
- **Layer sorting** via `DrawCommand.layer`
- **Camera** transform (pan, zoom, rotation)
- **Post-process** (screen shake, flash, vignette) via render commands

## Limitations vs Skia
| Feature | Canvas | Skia |
|---------|--------|------|
| Shaders | ❌ | ✅ |
| GPU acceleration | ❌ (CPU) | ✅ |
| Text shaping | Basic | Advanced (HarfBuzz) |
| Path operations | Limited | Full SkPath |
| Blend modes | Standard | Advanced |

## Usage
```typescript
// Automatic via React Native provider
import { CanvasRenderer } from '@arcadekernel/renderer-canvas';
const renderer = new CanvasRenderer(canvasElement, { width, height });

// In game system (Presentation phase)
world.addSystem(new RenderSystem(), { phase: SystemPhase.Presentation });

// DrawCommand components added by game systems
entity.addComponent(DrawCommand, {
  type: 'sprite',
  spriteId: 'ship-idle-0',
  layer: 10,
  tint: 0xFFFFFFFF,
});
```

---

## Related ADRs
- ADR-002: Dual Renderer Architecture
- ADR-006: Sprite Pipeline
