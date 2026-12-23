# ST-033: `ShogunGame` ECS + golden determinism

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
| **ADR Refs** | ADR-022, ADR-001 (determinismo), ADR-004 (fixed timestep), ADR-007 (vivencia en app), ADR-008/009 |
| **Source (solo lectura)** | `arcade-esteroids-archive/src/engine/games/shogun.ts` (24 KB) + subset de `games/shared.ts` + `shogunRules.ts` portado (ST-030) @ `ab1164a3…` |
| **Reference (patrón destino)** | `src/games/outrun/OutrunGame.ts` (extends BaseGame + onRegisterSystems + SystemPhase) |
| **Epic** | EP-010 |

---

## ⚠️ Naturaleza del trabajo: adaptación, no port

La fuente NO usa la arquitectura del monorepo. `createShogunGame()` es una
**fábrica de closures** (`StudioGameController`) con estado mutable en
closures (`seed`, `state`, `world`, `keys`, `vfx`), lectura de
`window.location.search`, `localStorage` para best-score, `VfxEngine` +
`juiceChannel` propios, y un loop de update monolítico. La migración
requiere reestructurar a `BaseGame` + systems sin estado de instancia +
componentes serializables. La **lógica de simulación** (física de caballo,
tráfico, checkpoints, fugitivo) debe preservar comportamiento; la
**estructura** se rediseña según contratos del monorepo.

---

## Acceptance Criteria

| AC | Criterion | Verification |
|----|-----------|--------------|
| AC-01 | `ShogunGame extends BaseGame` con `onRegisterSystems()`: input (teclado/touch vía InputSystem del core), simulación (aceleración `computeHorseAccel`, empuje centrífugo, avance de pista, colisiones con tráfico), GameRules (checkpoints con bonus +18s, finish en segmento 935, timer 78s, game over), sin estado mutable en instancias de system | Tests de registro + revisión |
| AC-02 | Estado completo en componentes snapshot-safe: `ShogunStateComponent` (tiempo, checkpoints, progreso), `RoadObstacleComponent`, `MetaStateComponent` (score/best), transform/velocity — round-trip de snapshot verificado | `ShogunSnapshotRoundTrip.test.ts` |
| AC-03 | **Golden determinism**: 10 seeds × 600 ticks con input sintético determinista → hashes de estado idénticos entre ejecuciones repetidas; RNG solo vía `world.gameplayRandom` (spawns de tráfico via `pickObstacleSpec` del original, migrado a sub-seeds) | `ShogunGoldenDeterminism.test.ts` (rojo→verde demostrado) |
| AC-04 | Paridad de comportamiento con el original en física pura: mismas entradas ⇒ mismas velocidades/posición en los primeros N ticks (oracle: script desechable contra `createShogunGame()` del archive con input idéntico); divergencias documentadas y justificadas (p.ej. orden de fases del Schedule) | Evidencia en Test Evidence Path |
| AC-05 | Dependencias del estudio ELIMINADAS del port: sin `VfxEngine`/`juiceChannel`/`sharedVisuals` (juice → HitStopSystem/ScreenShake del monorepo vía eventos core), sin `window.location`, sin `localStorage` directo (persistencia según patrón existente del monorepo), sin `GAME_TEMPLATES` | Revisión de imports + `grep` |
| AC-06 | Config por defecto del estudio preservada: `maxSpeed 8800, trafficDensity 1, fugitiveSpeed 6400, curveFactor 1, startBiome 0, timeScale 1` vía ConfigService/schema del monorepo | Test de config |
| AC-07 | Guardrails: cero typecasts nuevos, jscpd OK, guardrails verdes | `check:agent-guardrails` + `check:duplication` |

---

## Technical Specification

### Source of truth (solo lectura)
- `arcade-esteroids-archive/src/engine/games/shogun.ts` — lógica de simulación a preservar.
- `games/shared.ts` — subset consumido: `ShogunStateComponent`, `RoadObstacleComponent`, `MetaStateComponent`, helpers de partículas. **NO portar** `createStudioWorld`/`collectEntitySummaries`/`makeSnapshotRecord`/`restoreWorldFromSnapshot` (el core del monorepo ya tiene snapshots: SnapshotSerializer/SnapshotRestore).
- Verificar SHA del archive antes de empezar.

### New work
- `src/games/shogun/ShogunGame.ts` — `extends BaseGame`, patrón `OutrunGame`:
  - `Input` phase: `ShogunInputSystem` (teclado + touchState; mapear throttle/brake/steer).
  - `Simulation` phase: `ShogunPhysicsSystem` (computeHorseAccel + computeCentrifugalPush + avance Z), `ShogunTrafficSystem` (spawns deterministas + movimiento + colisiones con `checkRoadObstacleCollision`), `ShogunFugitiveSystem`.
  - `GameRules` phase: `ShogunRaceRulesSystem` (checkpoints/finish/timer/best-score).
- `src/games/shogun/types/` — registries de componentes/events del juego.
- `src/games/shogun/config/shogun.json` — defaults AC-06 vía ConfigService.
- Juice: hitstop en colisiones y shake en off-road vía `HitStopSystem`/`ScreenShakeSystem` existentes (gameplay-kit/core), no canal propio.

### Reutilización obligatoria (antes de escribir system nuevo)
- Revisar `src/games/outrun/` (RoadAdvance/Traffic/ColorScript): shogun es un
  OutRun; **copiar patrones, no acoplar código** — los sistemas de shogun
  consumen `shogunRules` y su propia geometría. Si un helper es genuinamente
  genérico, extraerlo a shared del monorepo en vez de duplicar (jscpd).

### Determinism Requirements (ADR-001/004)
- Timers en ticks (78s = 4680 ticks; bonus 18s; no `dt` acumulado de reloj).
- Tráfico/fugitivo: `world.gameplayRandom` con sub-seeds `(seed, spawnId, purpose)`.
- Sin `Math.random`, `Date.now`, ni closures con estado tras la inicialización.

---

## QA Test Cases

- **AC-01** Given ShogunGame, When init, Then systems registrados con las fases correctas y cero estado en instancias.
- **AC-02** Given un world en mid-race, When snapshot→restore, Then estado idéntico (hash).
- **AC-03** Given seeds 1..10 + input sintético, When 600 ticks × 2 ejecuciones, Then hashes finales idénticos.
- **AC-04** Given input idéntico archive vs port, When 300 ticks, Then estados coinciden o divergencias están documentadas con causa.
- **AC-05/07** Given el PR, When inspeccionan imports y guardrails, Then limpio / exit 0.

---

## Test Evidence Path

`src/games/shogun/__tests__/ShogunGameRegistration.test.ts`,
`ShogunSnapshotRoundTrip.test.ts`, `ShogunGoldenDeterminism.test.ts` +
salidas rojo→verde + informe de paridad AC-04 (SHA fijado).

---

## Definition of Done

- [x] Golden rojo→verde demostrado (`ShogunGoldenDeterminism.test.ts`: 10 seeds × 600 ticks PASS)
- [x] AC-01…AC-07 verificadas (`pnpm exec jest src/games/shogun`: 5 suites / 14 tests PASS)
- [x] Guardrails dirigidos verificados (`check:game-patterns`, `check:gameplayfreeze-ownership`, `check:basegame-lifecycle`, `check:color-literals`; nota: `check:duplication` tiene regresión preexistente en `shared/sprites/fixtures/legacy-manual-sprite-catalog.ts` de PR #1314)

---

## Out of Scope / Dependencies

- Rendering → ST-035. Pantalla/persistencia de best-score en UI → ST-038.
- Balance/tuning → fase playtest.
- Depends on: **ST-030** (reglas portadas). Unlocks: ST-035, ST-038.