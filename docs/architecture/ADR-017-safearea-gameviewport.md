# ADR-017: Relación entre SafeArea y GameViewport

## Status

Accepted

## Date

2026-12-18

## Last Verified

2026-12-18

## Decision Makers

UX/Architecture (proposed), pending review by game-designer and ui-programmer.

## Summary

Las safe areas se aplican una sola vez, en el sistema de layout. `GameViewport` se calcula dentro del rectángulo disponible que entrega el layout, después de descontar safe areas y reservas de HUD/controles/menús. No se vuelve a descontar safe-area al resolver el game viewport.

## Engine Compatibility

| Field | Value |
|-------|-------|
| **Engine** | ArcadeKernel (React Native / Expo / Web Canvas) |
| **Domain** | Rendering / UI |
| **Knowledge Risk** | LOW |
| **References Consulted** | `src/components/ui/GameLayoutShell.tsx`, `packages/core/src/runtime/GamePresentationShell.ts` |
| **Post-Cutoff APIs Used** | None |
| **Verification Required** | None |

## ADR Dependencies

| Field | Value |
|-------|-------|
| **Depends On** | ADR-016 |
| **Enables** | ADR-020 (invalid inputs / snapshots) |
| **Blocks** | Unified viewport migration |
| **Ordering Note** | Must be Accepted before implementing layout adapter. |

## Context

### Problem Statement

`GameLayoutShell` ya calcula `fieldRect` descontando safe-area insets, altura de header y altura reservada de controles. Si `GameViewport` vuelve a descontar safe-area o reservas, se aplicarán dos veces (o cero), generando letterbox incorrecto o HUD superpuesto.

### Current State

- `GameLayoutShell` calcula `fieldRect` desde `useWindowDimensions` y `useSafeAreaInsets` (native + web CSS env fallback).
- `FROGGER_LAYOUT_TOKENS` / `FROGGER_CONTROLS_RESERVED_HEIGHT` reservan espacio para HUD/controles.
- No existe un flujo documentado que conecte `fieldRect` con el game viewport.

## Decision

### Flujo de resolución

```
ScreenViewport
      |
      v
SafeArea (aplicada una vez por el sistema de layout)
      |
      v
Layout Reservations (HUD / Controls / Menus)
      |
      v
Available Game Region (rectángulo disponible)
      |
      v
Aspect Ratio Resolver (contain / cover / stretch)
      |
      v
GameViewport
```

### Reglas

1. **Safe-area se aplica una sola vez**, en el sistema de layout (host/platform), produciendo el rectángulo disponible. `GameViewport` no la vuelve a aplicar.
2. **Las reservas (HUD, controles, menús) se aplican en el mismo nivel de layout**, antes del resolver de aspecto. El resultado es el "Available Game Region".
3. **El `AspectRatioPolicy` (contain/cover/stretch) opera únicamente sobre el Available Game Region**, no sobre la pantalla completa ni sobre la safe-area directamente.
4. **`safeAreaPolicy` ("respect"/"ignore") se elimina del `GameViewportConfig`**. La decisión de respetar o ignorar safe-area es una decisión de layout, no del game viewport, y se expresa eligiendo el rectángulo de entrada al resolver.

### Implicaciones para GameLayoutShell

- `fieldRect` (o su sucesor) **es** el Available Game Region de entrada al resolver.
- El resolver recibe el rectángulo disponible como `host logical rect` (no la pantalla completa).
- Los juegos que hoy calculan fit local (`FroggerLayout`, `MapUtils.fitContain`) delegan al resolver compartido usando ese rectángulo.

## Consequences

### Positivas

- Evita doble aplicación de safe-area y reservas.
- Unifica el punto de entrada al resolver (el Available Game Region).
- Permite que juegos ignoren safe-area explícitamente pasando la pantalla completa como región disponible (decisión de layout, documentada).

### Negativas / costos

- Requiere que el adapter de plataforma pase el rectángulo disponible, no solo la pantalla.
- `GameLayoutShell` debe exponer el Available Game Region como entrada al resolver (puede ser `fieldRect`).

## Alternatives considered

- **Aplicar safe-area en el resolver (GameViewportConfig.safeAreaPolicy):** rechazada por duplicar la lógica de `GameLayoutShell` y riesgo de doble descuento.

## ADR Dependencies

| Field | Value |
|-------|-------|
| **Depends On** | ADR-016 |
| **Enables** | ADR-020 |
| **Blocks** | Unified viewport migration |