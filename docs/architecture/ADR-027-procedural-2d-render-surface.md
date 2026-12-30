# ADR-027: Paridad de Renderizado 2D Procedural Web ↔ Skia (`IRenderSurface2D`)

## Status
Accepted (2026-12-30, aprobado tras auditoría post-FRACTURE) — implementada en `@arcadekernel/renderer-2d`, `@arcadekernel/renderer-canvas` y `@arcadekernel/renderer-skia`.

## Context
Al construir juegos con estética procedural intensiva fuera de los drawers ECS estándar (como **FRACTURE**, con ~5.665 LOC en Canvas2D/Web más 1.114 LOC de WebGL2 y ~3.053 LOC en Skia), los equipos terminan duplicando tres capas distintas:
1. Estado y simulación efímera de VFX (`craters`, `shards`, `exhaust`, `dust`, `deflectWaves`).
2. Composición y lectura táctica (siluetas, remaches, franjas de peligro, sombras direccionales, estelas).
3. Llamadas a la API gráfica (`CanvasRenderingContext2D` vs `SkCanvas`).

En v0.2.0 se unificó la geometría de estelas (`buildTrailRibbonGeometry` en `@arcadekernel/core`, consumida por `CanvasTrailDrawer` y `SkiaTrailDrawer`). Para eliminar la duplicación estructural en futuros juegos 2D procedurales, se adopta una superficie inmediata común y un controlador *headless* de VFX.

## Decision
1. **Nuevo paquete ligero `@arcadekernel/renderer-2d`** (dependiente exclusivamente de `@arcadekernel/core`, verificado por `scripts/check-renderer-2d-boundaries.sh`):
   - Define `IRenderSurface2D`: superficie inmediata mínima (~20 primitivas *zero-alloc*), `fillCirclesBatch` para lotes de partículas sobre TypedArrays y `drawCachedLayer(key, width, height, drawFn)` para capas estáticas (`OffscreenCanvas` en Web, `SkPicture` en Skia).
   - Define `VisualFXController`: controlador *headless* de estado efímero de VFX (alimentado con `presentationRng` y `rawDt`, nunca RNG de gameplay), junto con primitivas compartidas (`drawSurfaceTrailRibbon`, `drawSurfaceRivet`, `drawSurfaceHazardStripes`, `drawSurfaceDirectionalShadow`, `drawSurfaceVoronoiCraters`) y `MockRenderSurface2D` para tests en Node.
2. **Adaptadores delgados en los backends existentes:**
   - `@arcadekernel/renderer-canvas` expone `Canvas2DSurface` (`OffscreenCanvas` / `<canvas>` cache LRU), manteniendo las capas opcionales WebGL2/iluminación externas a `IRenderSurface2D`.
   - `@arcadekernel/renderer-skia` expone `SkiaSurface` con `SkPaint` (fill/stroke) y `SkPath` reutilizables, caché LRU acotada de `SkColor`/`SkFont` y `SkPicture` con `dispose()` explícito.
3. **Fuera de alcance:** shaders WebGL2 PBR/HDR, normal maps e iluminación dinámica siguen siendo hooks externos específicos por plataforma.

## Consequences
- **Positive:** Permite compartir ~85–90 % de la lógica de composición procedural y estado efímero de VFX entre Web y Skia con testabilidad *headless* en Node y cero impacto en los `ShapeDrawer` ECS existentes.
- **Negative:** Añade un paquete extra al workspace (`@arcadekernel/renderer-2d`) que requiere mantenerse en `tsconfig.json`, `jest.config.cjs`, `ci` y `check-renderer-2d-boundaries.sh`.

## Related Decisions
- [ADR-002 (Dual Renderer)](./ADR-002-dual-renderer.md)
- [ADR-024 (Gameplay Kit Pure Helpers)](./ADR-024-gameplay-kit-pure-helpers.md)
- [ADR-025 (Architecture Governance)](./ADR-025-architecture-governance.md)
