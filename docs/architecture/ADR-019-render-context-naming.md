# ADR-019: Nombre del estado de viewport para renderizado

## Status

Accepted

## Date

2026-12-18

## Last Verified

2026-12-18

## Decision Makers

UX/Architecture (proposed), pending review by game-designer and ui-programmer.

## Summary

No se reutiliza ni se modifica el `RenderContext` existente (`CanvasRenderingContext2D | { canvas? }`). El estado de viewport consumido por renderers se nombra `ViewportRenderState`, evitando colisión con la API pública actual.

## Engine Compatibility

| Field | Value |
|-------|-------|
| **Engine** | ArcadeKernel (React Native / Expo / Web Canvas) |
| **Domain** | Rendering |
| **Knowledge Risk** | LOW |
| **References Consulted** | `packages/core/src/rendering/Renderer.ts` |
| **Post-Cutoff APIs Used** | None |
| **Verification Required** | None |

## ADR Dependencies

| Field | Value |
|-------|-------|
| **Depends On** | ADR-016 |
| **Enables** | ADR-020 |
| **Blocks** | Renderer migration |
| **Ordering Note** | Must be Accepted before changing renderer signatures. |

## Context

### Problem Statement

El repositorio ya define `RenderContext` en `packages/core/src/rendering/Renderer.ts` como `CanvasRenderingContext2D | { canvas?: HTMLCanvasElement; [key: string]: unknown }`. El plan original proponía reutilizar ese nombre para un objeto `{ viewport, camera, projection }`, lo que colisionaría con la API pública y rompería consumidores existentes.

### Current State

- `Renderer<TRegistry, TContext>` usa `RenderContext` como tipo del contexto de dibujo.
- `ShapeDrawer`, `EffectDrawer` dependen de `RenderContext`.
- Cambiar el significado de `RenderContext` requeriría migración masiva de drawers.

## Decision

### Nombre elegido

`ViewportRenderState` (preferido sobre `RenderViewportState` por describir exactamente su responsabilidad: el estado de viewport para renderizado).

```ts
interface ViewportRenderState {
  readonly viewport: ViewportSnapshot;
  readonly camera: ExtractedCameraState;
  readonly projection: WorldToScreenProjection & Partial<ScreenToWorldProjection>;
}
```

### Reglas

1. **No se modifica `RenderContext` existente.** Sigue siendo el tipo del contexto de dibujo (Canvas/Skia).
2. **`ViewportRenderState` es un tipo nuevo**, separado, que los renderers reciben junto al contexto de dibujo (no en lugar de él).
3. **No se renombra ni se depreca `RenderContext`.** Ambos conviven.

## Consequences

### Positivas

- Cero colisión con API pública existente.
- Migración incremental: drawers siguen recibiendo `RenderContext` (contexto de dibujo); solo el orquestador de render recibe `ViewportRenderState`.

### Negativas / costos

- Dos tipos con nombres similares conviven; documentación debe dejar claro cuál es cuál.

## Alternatives considered

- **Reutilizar `RenderContext`:** rechazada por colisión y migración masiva.
- **`RenderViewportState`:** aceptable, pero `ViewportRenderState` describe mejor la responsabilidad (estado de viewport para renderizado).

## ADR Dependencies

| Field | Value |
|-------|-------|
| **Depends On** | ADR-016 |
| **Enables** | ADR-020 |
| **Blocks** | Renderer migration |