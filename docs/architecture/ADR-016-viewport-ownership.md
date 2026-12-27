# ADR-016: Viewport ownership — pure resolver + GamePresentationShell lifecycle

## Status

Accepted

## Date

2026-12-18

## Last Verified

2026-12-18

## Decision Makers

UX/Architecture (proposed), pending review by game-designer and ui-programmer.

## Summary

El viewport se resuelve mediante una función pura `resolveViewport(...)` en `@arcadekernel/core` que devuelve un `ViewportSnapshot` inmutable con revisión. `GamePresentationShell` sigue siendo el dueño del ciclo de vida (resize listener, lectura de contenedor/safe-area/DPR) y delega la resolución a esa función. No se introduce una clase `ViewportManager`.

## Engine Compatibility

| Field | Value |
|-------|-------|
| **Engine** | ArcadeKernel (React Native / Expo / Web Canvas) |
| **Domain** | Rendering / Core |
| **Knowledge Risk** | LOW — in training data |
| **References Consulted** | `packages/core/src/runtime/GamePresentationShell.ts`, `packages/core/src/renderer/shared/Viewport.ts`, `AGENTS.md` |
| **Post-Cutoff APIs Used** | None |
| **Verification Required** | None |

## ADR Dependencies

| Field | Value |
|-------|-------|
| **Depends On** | None |
| **Enables** | ADR-017 (safe-area/game viewport relation), ADR-018 (projection contract), ADR-019 (RenderContext naming), ADR-020 (invalid-input behavior), ADR-021 (rollback isolation) |
| **Blocks** | Unified viewport migration (OutRun → Frogger → Tower Defense) |
| **Ordering Note** | Foundational decision; must be Accepted before implementing resolver or shell adapter. |

## Context

### Problem Statement

Hoy la resolución de viewport está dispersa en varias capas:

- `GamePresentationShell.calculateScreenConfig` lee `canvas.clientWidth/clientHeight` o `window.innerWidth/innerHeight` + DPR.
- `GameLayoutShell` (RN) calcula safe-area + `fieldRect` desde `useWindowDimensions`.
- `FroggerLayout.resolveFroggerRenderedLayout` duplica contain-fit.
- `MapUtils.fitContain` (TD) duplica contain-fit.

Esto produce mediciones inconsistentes entre backend, safe-area y juegos, y no hay un único snapshot consumido por renderers e input.

### Current State

- `computeViewportFit` (contain only) y `computeLogicalDimensions` existen en `packages/core/src/renderer/shared/Viewport.ts` como funciones puras.
- `GamePresentationShell` posee `ScreenConfig` + resize listener.
- Renderers leen `ScreenConfig` del World durante `render()`.
- No existe snapshot inmutable ni revisión.

## Decision

### Principios

1. **Resolución pura, sin estado.** Toda la geometría se calcula en funciones puras en `packages/core/src/renderer/shared/Viewport.ts` (o módulo hermano). Sin clases stateful nuevas.
2. **Dueño del ciclo de vida = `GamePresentationShell`.** Sigue registrando resize listener y escribiendo al World. Añade un adapter para recibir safe-area/contenedor desde el host (web: canvas+window; RN: layout events + `useSafeAreaInsets`).
3. **Un snapshot inmutable por revisión.** `ViewportSnapshot { revision, screen: ScreenViewport, surface: PhysicalSurface, game: GameViewport }`. El mecanismo de publicación (recurso del World vs. scope de presentación) se decide en ADR-021; hasta entonces el snapshot se mantiene en el scope de presentación y se comparte con renderers e input. El shell incrementa `revision` solo cuando cambia algún input (igualdad estructural).
4. **Renderers e input consumen un único snapshot.** `buildRenderPlan` y los renderers leen `ViewportSnapshot` (no `ScreenConfig` directamente). `ScreenConfig` se deriva del snapshot para compatibilidad durante la migración.

### Contrato mínimo (conceptual)

```ts
interface ViewportSnapshot {
  readonly revision: number;
  readonly screen: ScreenViewport;   // x,y,width,height,safeArea,revision
  readonly surface: PhysicalSurface; // pixelWidth,pixelHeight,pixelRatio
  readonly game: GameViewport;      // x,y,width,height,scale,letterboxOffsetX/Y,revision
}

function resolveViewport(input: ViewportResolveInput): ViewportSnapshot;
```

`ViewportResolveInput` contiene: host logical rect, physical surface + DPR, safe-area insets, reservas de UI (top/bottom/left/right), config de game viewport (referenceWidth/Height, policy). La aplicación de safe-area y reservas se define en ADR-017.

### Por qué no ViewportManager

- El repo ya favorece funciones puras (`Viewport.ts`, `CameraTransform.ts`) y evita estado en sistemas.
- Una clase stateful nueva duplicaría el lifecycle que ya posee `GamePresentationShell`.
- La resolución pura es trivialmente testeable (sin mocks de RN/web), lo que permite la matriz de tests con inputs arbitrarios.

### Por qué no solo extender GamePresentationShell con lógica

- Mezclaría resolución geométrica (pura, testeable) con I/O de plataforma (canvas, window, safe-area). La función pura permite tests sin jsdom/RN.

## Consequences

### Positivas

- Un único punto de resolución, testeable en aislamiento.
- Reutiliza `GamePresentationShell` (sin nueva clase, sin nuevo lifecycle).
- Compatible con rollback: snapshot inmutable, revisión monotónica.
- Permite deprecar `ScreenConfig` gradualmente (derivado del snapshot).

### Negativas / costos

- `GamePresentationShell` gana responsabilidad de ensamblar el input (safe-area, reservas). Mitigación: adapter explícito por plataforma, shell no calcula geometría.
- Requiere migrar renderers para leer `ViewportSnapshot` (fase posterior).
- El adapter RN debe pasar safe-area/contenedor; el shell web los lee del canvas/window.

### Riesgos

- Si el adapter no pasa safe-area, el snapshot queda con insets cero (comportamiento actual en web sin CSS env). Mitigación: default explícito + warning en dev.
- Revisión monotónica vs "no churn": la función debe comparar input anterior; el shell cachea el último input y solo republica si cambió.

## Alternatives considered

- **ViewportManager nuevo (Opción 1):** rechazada por duplicar lifecycle y añadir estado no testeable.
- **Extender GamePresentationShell con lógica (Opción 2):** rechazada por mezclar I/O con geometría; dificulta tests.

## Implementation notes (no implementado por este ADR)

- Fase 1: extender `computeViewportFit` para cover/stretch + tests puros.
- Fase 2: añadir `resolveViewport` + tipos + tests.
- Fase 3: adapter en `GamePresentationShell` + publicar snapshot.
- Fase 4: migrar renderers (OutRun primero).

## ADR Dependencies

| Field | Value |
|-------|-------|
| **Depends On** | None |
| **Enables** | ADR-017 (safe-area/game viewport relation), ADR-018 (projection contract), ADR-019 (RenderContext naming), ADR-020 (invalid-input behavior), ADR-021 (rollback isolation) |
| **Blocks** | Unified viewport migration (OutRun → Frogger → Tower Defense) |
| **Ordering Note** | Foundational decision; must be Accepted before implementing resolver or shell adapter. |