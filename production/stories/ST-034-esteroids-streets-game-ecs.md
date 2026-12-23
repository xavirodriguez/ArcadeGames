# ST-034: `StreetsGame` ECS + golden determinism

> **Epic:** EP-010 (Migración arcade-esteroids)
> **Status:** Complete (2026-12-22)
> **Type:** Migration + Integration
> **Estimate:** 3 days
> **Assignee:** gameplay-programmer
> **Reviewer:** technical-director
> **Sprint:** sprint-007-esteroids-migration (propuesto)
> **Created:** 2026-12-22

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | ADR-022 §Decision-1 fase 2 (controladores ECS) |
| **ADR Refs** | ADR-022, ADR-001 (determinismo), ADR-004 (fixed timestep), ADR-007, ADR-008/009 |
| **Source (solo lectura)** | `arcade-esteroids-archive/src/engine/games/streets.ts` (38 KB) + subset de `games/shared.ts` + `streetsRules/streetsStages` portados (ST-031) @ `ab1164a3…` |
| **Reference (patrón destino)** | `src/games/hitandrun/` (combat/vehicle loop) y patrón general `BaseGame` + `onRegisterSystems` |
| **Epic** | EP-010 |

---

## ⚠️ Naturaleza del trabajo: adaptación, no port

Igual que ST-033: la fuente es una fábrica de closures con estado mutable,
`VfxEngine`/`juiceChannel` propios, `window.location` y `localStorage`. El
juego es el más complejo del estudio (combate 2.5D, 4 arquetipos de enemigo,
10 pantallas con zonas y jefes). La lógica de simulación se preserva; la
estructura se rediseña a `BaseGame` + systems sin estado + componentes
snapshot-safe.

---

## Acceptance Criteria

| AC | Criterion | Verification |
|----|-----------|--------------|
| AC-01 | `StreetsGame extends BaseGame` con sistemas por fase: input (movimiento 8 direcciones + jab/cross/uppercut/jump kick/special), combate (`checkBeatEmUpHit` + `getComboAttackSpec` + ventana de combo `nextComboStep`), IA de enemigos (4 arquetipos: galsia/signal/donovan/boss con HP/daño/velocidad del original y escalado por pantalla), cámara con lock por zona (`computeCameraTarget`, lerp 0.14), props rompibles con drops (pollo/tubo/dinero) | Tests de registro + unit tests de sistemas |
| AC-02 | Estado en componentes snapshot-safe: `FighterComponent`, `StreetStateComponent` (pantalla actual, progreso entre zonas), `StreetPropComponent`, `StreetPickupComponent`, `FloatTextComponent` — round-trip verificado | `StreetsSnapshotRoundTrip.test.ts` |
| AC-03 | **Golden determinism**: 10 seeds × 600 ticks con input sintético → hashes idénticos entre ejecuciones; spawns de enemigos/drops solo vía `world.gameplayRandom` | `StreetsGoldenDeterminism.test.ts` (rojo→verde) |
| AC-04 | Paridad de combate con el original: mismas secuencias de ataque contra los mismos arquetipos ⇒ mismo daño/knockback/launch/hitstop (oracle desechable contra `createStreetsGame()` del archive); hitstop/shake del estudio → HitStopSystem/ScreenShakeSystem del monorepo con mismos valores (jab 0.025/0.12 … special 0.065/0.55) | Evidencia AC-04 + revisión |
| AC-05 | Las 10 etapas del port (ST-031) son jugables en secuencia con lock de cámara por zona (3 zonas/etapa) y jefe al final; transición de pantalla determinista | Test de flujo de etapas |
| AC-06 | Dependencias del estudio ELIMINADAS: sin VfxEngine/juiceChannel/sharedVisuals, sin window.location, sin localStorage directo, sin GAME_TEMPLATES | Imports + `grep` |
| AC-07 | Config por defecto preservada (`damageMult`, `enemySpeed`, `stage`, etc. según `GAME_TEMPLATES.streets.params` del estudio) vía ConfigService | Test de config |
| AC-08 | Guardrails: cero typecasts nuevos, jscpd OK, guardrails verdes | `check:agent-guardrails` + `check:duplication` |

---

## Technical Specification

### Source of truth (solo lectura)
- `arcade-esteroids-archive/src/engine/games/streets.ts` — simulación a preservar.
- `games/shared.ts` — subset: `FighterComponent`, `StreetPropComponent`,
  `StreetPickupComponent`, `FloatTextComponent`, `StreetStateComponent`,
  `MetaStateComponent`, partículas. **NO portar** createStudioWorld/snapshots
  (el core ya los tiene).
- `arcade-esteroids-archive/src/engine/streetsStages.ts` ya portado (ST-031).
- Verificar SHA del archive antes de empezar.

### New work
- `src/games/streets/StreetsGame.ts` — patrón BaseGame:
  - `Input`: `StreetsInputSystem` (movimiento + attacks + special con coste HP).
  - `Simulation`: `StreetsFighterSystem` (movement/facing/estado de ataque),
    `StreetsEnemyAISystem` (arquetipos + escalado por pantalla),
    `StreetsCameraSystem` (computeCameraTarget + locks).
  - `Collision`: resolución de hitboxes 2.5D ataque→hurtbox.
  - `GameRules`: `StreetsCombatRulesSystem` (daño/knockback/launch/muerte/drops),
    `StreetsStageFlowSystem` (avance entre zonas/pantallas, jefe, clear).
- `src/games/streets/types/` — registries.
- `src/games/streets/config/streets.json` — defaults AC-07.
- Timers de attack (activeTime/duration) en **ticks** (0.09s ≈ 5-6 ticks a
  1/60; preservar valores del original redondeados de forma consistente y
  documentados).

### Reutilización obligatoria
- CombatSystem/LootSystem de `gameplay-kit` y `HitStopSystem`: revisar antes
  de escribir lógica de combate paralela. Si el modelo de hitboxes 2.5D del
  estudio no encaja en CombatSystem (probable: es hitbox propia, no HP bars
  simples), documentar la excepción en el PR y mantener el port fiel — no
  forzar acoplamiento.
- Drops (pollo/tubo/dinero): evaluar `PowerUpSystem`/`LootSystem` existentes
  antes de sistema propio.

### Determinism Requirements (ADR-001/004)
- SPAWN/drop decisions: sub-seeds `(stageSeed, spawnId, purpose)` vía
  `world.gameplayRandom`.
- Sin estado de instancia en systems; sin closures con estado tras init.

---

## QA Test Cases

- **AC-01** Given StreetsGame, When init, Then sistemas con fases correctas; unit tests de hitbox/combos/cámara.
- **AC-02** Given mid-fight, When snapshot→restore, Then hash idéntico.
- **AC-03** Given seeds 1..10 + input sintético, When 600 ticks × 2, Then hashes idénticos.
- **AC-04** Given secuencia de ataques idéntica archive vs port, When se comparan resultados de combate, Then daño/knockback/launch coinciden.
- **AC-05** Given etapa 1, When se completan las 3 zonas, Then avanza a etapa 2 con jefe y transición determinista.
- **AC-06/08** Given el PR, When inspeccionan, Then limpio / exit 0.

---

## Test Evidence Path

`src/games/streets/__tests__/StreetsGameRegistration.test.ts`,
`StreetsCombatRules.test.ts`, `StreetsSnapshotRoundTrip.test.ts`,
`StreetsGoldenDeterminism.test.ts`, `StreetsStageFlow.test.ts` + salidas
rojo→verde + informe de paridad AC-04 (SHA fijado).

---

## Definition of Done

- [x] Golden rojo→verde demostrado (`StreetsGoldenDeterminism.test.ts`: 10 seeds × 600 ticks PASS)
- [x] AC-01…AC-08 verificadas (`pnpm exec jest src/games/streets`: 6 suites / 15 tests PASS)
- [x] Guardrails dirigidos verificados (`check:game-patterns`, `check:gameplayfreeze-ownership`, `check:basegame-lifecycle`, `check:color-literals`)

---

## Out of Scope / Dependencies

- Rendering → ST-036. Pantalla/HUD en UI → ST-038. Balance → playtest.
- Depends on: **ST-031** (reglas+stages portados). Unlocks: ST-036, ST-038.
- Paralelizable con ST-033 (equipos distintos o secuencial si un solo dev).