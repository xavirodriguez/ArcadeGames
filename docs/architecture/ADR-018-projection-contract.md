# ADR-018: Contrato de proyección (WorldToScreen / ScreenToWorld)

## Status

Accepted

## Date

2026-12-18

## Last Verified

2026-12-18

## Decision Makers

UX/Architecture (proposed), pending review by game-designer and ui-programmer.

## Summary

La proyección se divide en dos capacidades independientes: `WorldToScreenProjection` (obligatoria para todo juego) y `ScreenToWorldProjection` (opcional, solo cuando la matemática es invertible y no ambigua). OutRun implementa únicamente la dirección mundo→pantalla.

## Engine Compatibility

| Field | Value |
|-------|-------|
| **Engine** | ArcadeKernel (React Native / Expo / Web Canvas) |
| **Domain** | Rendering |
| **Knowledge Risk** | LOW |
| **References Consulted** | `src/games/outrun/rendering/RoadProjection.ts`, `src/games/tower-defense/MapUtils.ts` |
| **Post-Cutoff APIs Used** | None |
| **Verification Required** | None |

## ADR Dependencies

| Field | Value |
|-------|-------|
| **Depends On** | ADR-016, ADR-017 |
| **Enables** | ADR-020 |
| **Blocks** | OutRun migration |
| **Ordering Note** | Must be Accepted before implementing projection helpers. |

## Context

### Problem Statement

El plan original exigía `worldToScreen` y `screenToWorld` universales. OutRun usa perspectiva de carretera (pseudo-3D): múltiples puntos del mundo pueden mapear a la misma coordenada de pantalla, por lo que `screenToWorld` es ambiguo o inexistente. Forzar una inversa universal obligaría a implementar una operación matemáticamente inválida.

### Current State

- OutRun tiene `RoadProjection.ts` con su propia proyección de carretera.
- Tower Defense tiene `worldToCellCoords` / `cellCenter` con inversa isométrica.
- Frogger tiene grid ortográfico con inversa directa.
- No existe interfaz común de proyección.

## Decision

### Contrato

```ts
interface WorldToScreenProjection {
  worldToScreen(point: { x: number; y: number }): { x: number; y: number } | null;
}

interface ScreenToWorldProjection {
  screenToWorld(point: { x: number; y: number }): { x: number; y: number } | null;
}
```

- `WorldToScreenProjection` es **obligatoria** para todo juego que participe del viewport unificado.
- `ScreenToWorldProjection` es **opcional**. Un juego la implementa solo si la transformación es invertible y no ambigua.
- Cuando un juego no implementa `ScreenToWorldProjection`, las conversiones de input que requieran inversa deben declarar explícitamente que no están disponibles (no devolver coordenadas plausibles).

### Comportamiento de fallo

- `worldToScreen` devuelve `null` para puntos fuera del dominio de la proyección (NaN, Infinity, fuera de rango definido por el juego).
- `screenToWorld` (cuando existe) devuelve `null` para puntos sin preimagen válida.
- Nunca se devuelven coordenadas "plausibles" silenciosamente.

### Aplicación por juego

| Juego         | WorldToScreen | ScreenToWorld |
| ------------- | ------------- | ------------- |
| OutRun        | Sí            | No (opcional, no implementado) |
| Frogger       | Sí            | Sí |
| Tower Defense | Sí            | Sí (isométrica) |

## Consequences

### Positivas

- OutRun no se ve forzado a implementar una inversa inválida.
- El contrato es honesto sobre las capacidades de cada juego.
- Los sistemas de input consultan la capacidad opcional antes de convertir.

### Negativas / costos

- Los sistemas de input deben manejar el caso "sin inversa" (ej. OutRun no soporta tap-to-world).
- Tests deben cubrir ambos casos (con y sin inversa).

## Alternatives considered

- **Inversa universal obligatoria:** rechazada por inaplicabilidad a OutRun.
- **Inversa que devuelve NaN/Infinity en fallo:** rechazada por violar el principio de no introducir valores inválidos silenciosamente.

## ADR Dependencies

| Field | Value |
|-------|-------|
| **Depends On** | ADR-016, ADR-017 |
| **Enables** | ADR-020 |
| **Blocks** | OutRun migration |