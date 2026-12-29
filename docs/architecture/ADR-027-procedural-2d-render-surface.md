# ADR-027: Paridad de Renderizado 2D Procedural Web ↔ Skia (`IRenderSurface2D`)

## Status
Proposed (2026-12-29) — parte del cierre de P2 en `arcadekernel-v0.2-roadmap.md`.

## Context
Al construir juegos con estética procedural intensiva fuera de los drawers ECS estándar (como **FRACTURE**, con ~2.290 líneas en Canvas2D y ~3.053 líneas en Skia), los equipos terminan duplicando la lógica de trazado de siluetas, capas de daño, sombras direccionales y efectos efímeros. En v0.2.0 ya se unificó la **geometría de estelas** (`buildTrailRibbonGeometry` en `@arcadekernel/core`, consumida tanto por `CanvasTrailDrawer` como por `SkiaTrailDrawer`).

Queda abierta la decisión estratégica para v0.3 sobre si el motor debe ofrecer una superficie de dibujo inmediato común `IRenderSurface2D`.

## Decision
1. **En v0.2.0**, el contrato compartido entre Canvas y Skia permanece acotado a cámara, viewport, sprites, primitivas de `ShapeDrawer` y **geometría de estelas (`buildTrailRibbonGeometry`)**.
2. **Para v0.3**, si una segunda consumadora real además de FRACTURE exige trazado procedural compartido, se evaluará una interfaz mínima `IRenderSurface2D` con:
   - `save()` / `restore()`, `translate(x, y)`, `rotate(rad)`, `scale(sx, sy)`
   - `drawCircle`, `drawRect`, `drawPolygon`, `drawLine`, `drawPath`
   - `setFill(color, alpha)`, `setStroke(color, width, alpha)`, `setBlendMode("normal" | "add")`
   - **Fuera de alcance:** shaders WebGL2 PBR/HDR, normal maps, iluminación dinámica y bake offscreen específico de arte.

## Consequences
- **Positive:** Evita duplicación masiva en futuros juegos 2D procedurales sin sobrediseñar un motor gráfico completo en v0.2.
- **Negative:** Juegos no-ECS que necesiten gráficos procedurales complejos hoy siguen manteniendo adaptadores paralelos en Canvas y Skia, compartiendo únicamente geometría pura (`geometry2d`, `voronoi2d`, `trailGeometry`).

## Related Decisions
- [ADR-002 (Dual Renderer)](./ADR-002-dual-renderer.md)
- [ADR-024 (Gameplay Kit Pure Helpers)](./ADR-024-gameplay-kit-pure-helpers.md)
- [ADR-025 (Architecture Governance)](./ADR-025-architecture-governance.md)
