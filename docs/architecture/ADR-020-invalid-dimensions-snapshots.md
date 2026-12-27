# ADR-020: Política de dimensiones inválidas y snapshots de viewport

## Status

Accepted

## Date

2026-12-18

## Last Verified

2026-12-18

## Decision Makers

UX/Architecture (proposed), pending review by game-designer and ui-programmer.

## Summary

El resolver de viewport devuelve un resultado explícito (`success` | `unavailable`) en lugar de lanzar excepciones o publicar snapshots parciales. Dimensiones cero marcan el viewport como no disponible; negativas, NaN o Infinity rechazan la entrada. Un resize durante un frame mantiene el snapshot anterior hasta el siguiente frame.

## Engine Compatibility

| Field | Value |
|-------|-------|
| **Engine** | ArcadeKernel (React Native / Expo / Web Canvas) |
| **Domain** | Rendering / Core |
| **Knowledge Risk** | LOW |
| **References Consulted** | `packages/core/src/renderer/shared/Viewport.ts` |
| **Post-Cutoff APIs Used** | None |
| **Verification Required** | None |

## ADR Dependencies

| Field | Value |
|-------|-------|
| **Depends On** | ADR-016, ADR-017 |
| **Enables** | ADR-021 |
| **Blocks** | Resolver implementation |
| **Ordering Note** | Must be Accepted before implementing resolveViewport. |

## Context

### Problem Statement

Hoy `computeViewportFit` devuelve una identidad (scale 1, offset 0) para inputs inválidos, lo que puede producir renderizado incorrecto sin señal. El plan original exigía "negro no es fallback", pero no definía qué hacer con dimensiones inválidas. Hay que establecer una política explícita y predecible, sin excepciones en el ciclo de renderizado para situaciones habituales (contenedor temporalmente a cero).

### Current State

- `computeViewportFit` retorna identidad para dimensiones no positivas/no finitas.
- `computeLogicalDimensions` retorna cero para inputs inválidos.
- No existe concepto de "viewport no disponible".

## Decision

### Tabla de comportamiento

| Situación | Comportamiento |
|-----------|----------------|
| Dimensiones positivas y finitas | Resolver normalmente → `success` |
| Ancho o alto cero | Marcar viewport como no disponible → `unavailable` |
| Dimensiones negativas | Rechazar entrada (error de contrato) |
| NaN o Infinity | Rechazar entrada (error de contrato) |
| Resize durante un frame | Mantener snapshot anterior hasta el siguiente frame |
| Error de resolución | No publicar snapshot parcial |

### Resultado de resolución

```ts
type ViewportResolveResult =
  | { status: "success"; snapshot: ViewportSnapshot }
  | { status: "unavailable" };
```

- **`success`**: snapshot válido y completo, publicable.
- **`unavailable`**: el viewport no puede resolverse ahora (ej. contenedor a cero). No se publica snapshot nuevo; se mantiene el anterior (o ninguno si es el primero).
- **Entrada inválida (negativas, NaN, Infinity)**: se considera error de contrato. En desarrollo se emite warning; en producción se trata como `unavailable` (no se lanza excepción en el ciclo de renderizado).

### Reglas

1. **No se lanzan excepciones dentro del ciclo de renderizado** para situaciones habituales (contenedor a cero, resize en vuelo). Solo para errores de contrato en desarrollo.
2. **No se publica snapshot parcial.** Si la resolución falla, se mantiene el snapshot anterior (o ninguno).
3. **Resize durante un frame no interrumpe el frame en curso.** El snapshot anterior sigue válido hasta que el siguiente frame consuma el nuevo.
4. **Repeated identical input no produce churn.** El shell compara el input con el anterior; si es idéntico, no republica.

### Interacción con rollback (preview de ADR-021)

- El resultado `unavailable` no altera el estado de simulación.
- Un frame con viewport `unavailable` puede saltarse el renderizado de world (o usar el snapshot anterior), pero la simulación avanza normalmente.

## Consequences

### Positivas

- Comportamiento predecible y testeable.
- Evita renderizado con NaN/Infinity.
- No interrumpe la simulación por problemas de layout.

### Negativas / costos

- Los renderers deben manejar el caso "sin snapshot disponible" (saltar frame o usar anterior).
- Requiere que el shell mantenga el último snapshot válido.

## Alternatives considered

- **Lanzar excepción en input inválido:** rechazada por interrumpir el ciclo de renderizado.
- **Devolver identidad (comportamiento actual):** rechazada por ocultar errores y producir renderizado incorrecto.
- **Devolver null:** rechazada por obligar a null-checks en cada consumidor; el resultado tipado es más expresivo.

## ADR Dependencies

| Field | Value |
|-------|-------|
| **Depends On** | ADR-016, ADR-017 |
| **Enables** | ADR-021 |
| **Blocks** | Resolver implementation |