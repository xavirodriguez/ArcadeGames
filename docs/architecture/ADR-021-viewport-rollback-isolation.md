# ADR-021: Aislamiento del viewport respecto al rollback y al estado determinista

## Status

Accepted

## Date

2026-12-18

## Last Verified

2026-12-18

## Decision Makers

UX/Architecture (proposed), pending review by game-designer and ui-programmer.

## Summary

El `ViewportSnapshot` depende de pantalla, orientación, DPR y layout; no pertenece al estado determinista de gameplay. Se mantiene en el scope de presentación con un mecanismo de acceso compartido por renderers y sistemas de input. No se publica como recurso del World hasta verificar cómo se serializan y restauran los recursos.

## Engine Compatibility

| Field | Value |
|-------|-------|
| **Engine** | ArcadeKernel (React Native / Expo / Web Canvas) |
| **Domain** | Core / Networking / Rendering |
| **Knowledge Risk** | MEDIUM — near cutoff, verify rollback serialization |
| **References Consulted** | `packages/core/src/ecs/World.ts`, `packages/core/src/snapshots/`, `AGENTS.md` (Determinism Principles) |
| **Post-Cutoff APIs Used** | None |
| **Verification Required** | Verificar cómo se serializan/restauran recursos del World antes de publicar ViewportSnapshot como recurso. |

## ADR Dependencies

| Field | Value |
|-------|-------|
| **Depends On** | ADR-016, ADR-020 |
| **Enables** | Renderer migration, input migration |
| **Blocks** | Publishing ViewportSnapshot as World resource |
| **Ordering Note** | Must be Accepted before any renderer/input consumes ViewportSnapshot from World. |

## Context

### Problem Statement

El motor utiliza rollback netcode y snapshots deterministas (FNV-1a hash en `BaseGame`). El viewport depende de pantalla, orientación, DPR y layout — factores que varían entre cliente y servidor, y entre frames. Si el snapshot se incorpora al estado determinista:

- Alteraría los hashes deterministas del gameplay.
- Se incorporaría accidentalmente a los snapshots de rollback.
- Un resize provocaría diferencias entre simulación local y remota.
- La resimulación (rollback) produciría resultados distintos.

### Current State

- `World` almacena recursos (`ScreenConfig`, `GameConfig`) vía `setResource`.
- `BaseGame` calcula hash de estado para verificación.
- No hay separación explícita entre estado de presentación y estado determinista.
- `ScreenConfig` ya se almacena como recurso, pero su impacto en hashes no está documentado.

## Decision

### Principio

**El `ViewportSnapshot` es estado de presentación, no estado de gameplay.** No debe participar en:

- Hashes deterministas de simulación.
- Snapshots de rollback.
- Serialización de estado de juego.
- Comparación local vs remota.

### Mecanismo de acceso

- El snapshot se mantiene en el **scope de presentación**, gestionado por `GamePresentationShell` (o su adapter).
- Renderers e input acceden al snapshot mediante un **mecanismo de acceso compartido** (referencia estable actualizada por el shell), no como recurso serializable del World.
- El World puede exponer el snapshot como recurso de solo lectura para conveniencia, **solo si** se verifica que no se serializa ni se incluye en hashes (ver "Verificación requerida").

### Verificación requerida antes de publicar como recurso del World

1. Confirmar cómo `World.setResource` / `getResource` interactúan con snapshot/rollback (`ComponentCloner`, serialización AoS/SoA).
2. Confirmar que los recursos de presentación se excluyen del hash de estado en `BaseGame`.
3. Confirmar que un resize no altera el hash de gameplay.
4. Si no se puede garantizar la exclusión, **no** publicar como recurso del World; usar el mecanismo de acceso compartido.

### Reglas

1. **Un resize no provoca diferencias entre simulación local y remota.** La simulación es independiente del viewport.
2. **El renderer puede consumir una revisión nueva sin modificar el estado de simulación.** El viewport es read-only para la simulación.
3. **El snapshot no se incluye en replays.** Los replays se basan en seed + input stream; el viewport se reconstruye en presentación.
4. **Acceso compartido estable.** Renderers e input leen la misma referencia actualizada por el shell; no copian ni mutan.

## Consequences

### Positivas

- Preserva determinismo y rollback.
- Evita divergencia local/remota por resize.
- Mantiene el viewport como preocupación de presentación.

### Negativas / costos

- Requiere un mecanismo de acceso compartido además (o en lugar de) del recurso del World.
- Añade complejidad a la integración renderer/input.

### Riesgos

- Si se publica como recurso del World sin verificar serialización, se rompe determinismo silenciosamente.
- Mitigación: verificación explícita + tests de hash ante resize.

## Alternatives considered

- **Publicar como recurso del World sin verificación:** rechazada por riesgo de romper rollback silenciosamente.
- **Pasar snapshot como parámetro a render/input:** aceptable pero más invasivo; el mecanismo de acceso compartido es menos disruptivo.

## ADR Dependencies

| Field | Value |
|-------|-------|
| **Depends On** | ADR-016, ADR-020 |
| **Enables** | Renderer migration, input migration |
| **Blocks** | Publishing ViewportSnapshot as World resource |