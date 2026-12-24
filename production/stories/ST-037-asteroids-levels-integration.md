# ST-037: Sistema de niveles en asteroids existente

> **Epic:** EP-010 (Migración arcade-esteroids)
> **Status:** Complete (2026-12-22)
> **Type:** Integration
> **Estimate:** 2.5 days
> **Assignee:** gameplay-programmer
> **Reviewer:** technical-director
> **Sprint:** sprint-007-esteroids-migration (propuesto)
> **Created:** 2026-12-22

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | ADR-022 §Decision-1 fase 4 (contenido de asteroids) |
| **ADR Refs** | ADR-022, ADR-001 (determinismo), ADR-003/rollback (asteroids tiene multiplayer autoritativo — cualquier cambio de simulación es superficie de red), ADR-008/009 |
| **Source (solo lectura)** | `arcade-esteroids-archive/src/engine/games/asteroids.ts` (40 KB, lógica de sectores/variantes/OVNIs/minas/jefes/desbloqueos) + specs portadas (ST-032) @ `ab1164a3…` |
| **Epic** | EP-010 |

---

## ⚠️ Contexto crítico: asteroids del monorepo NO es el asteroids del estudio

El asteroids del monorepo (`packages/games/src/asteroids` + salas Colyseus +
rollback determinism tests) es una base **superior y autoritativa**. Esta
story NO lo reemplaza: añade el sistema de niveles del estudio como capa de
contenido sobre la simulación existente. Cualquier cambio en simulación
compartida es **superficie de red** (client prediction + rollback): los
tests de determinismo de rollback (`AsteroidsRollbackDeterminism`,
`determinism-rollback`) deben seguir verdes.

---

## Acceptance Criteria

| AC | Criterion | Verification |
|----|-----------|--------------|
| AC-01 | Sistema de niveles: los 10 sectores de `ASTEROIDS_LEVELS` (ST-032) configuran spawns del sector — `asteroidCount`, `asteroidSpeedMult`, `variantWeights` (rock/crystal/metal/volatile/swarm) consumidos determinísticamente vía `world.gameplayRandom` | `AsteroidsLevelSystem.test.ts` |
| AC-02 | Variantes de asteroide implementadas como componentes/behaviors del monorepo: crystal, metal, volatile, swarm (comportamiento del estudio portado fielmente: HP, split, explosión en cadena, enjambre) | Tests por variante |
| AC-03 | OVNIs con `ufoChance`/`ufoInterval` (scout/hunter) y minas (`mineCount`) portados como systems sobre la simulación existente | Tests |
| AC-04 | Mini-jefes (`bossName`/`bossHp`) con progreso de sector y desbloqueos (`unlockLabel`/`unlockHint`: escudo, dash, bomba nova) — persistencia de desbloqueos según mecanismo del monorepo (no localStorage crudo) | Tests + revisión |
| AC-05 | **Paridad determinista preservada**: misma semilla + mismo sector ⇒ misma secuencia de spawns; suites de rollback/determinismo existentes (server + core) siguen verdes | Suites existentes + golden de spawns por sector |
| AC-06 | Superficie de red acotada: los nuevos componentes son serializables (round-trip snapshot) y no introducen estado no determinista en la simulación autoritativa | SnapshotRoundTrip + suites server verdes |
| AC-07 | Guardrails: cero typecasts nuevos, jscpd OK, guardrails verdes | `check:agent-guardrails` + `check:duplication` |

---

## Technical Specification

### Source of truth (solo lectura)
- `arcade-esteroids-archive/src/engine/games/asteroids.ts` — comportamiento
  de variantes/OVNIs/minas/jefes/desbloqueos (extraer lógica, no copiar la
  estructura de closures).
- Specs portadas: `src/games/asteroids/levels/` (ST-032).
- Verificar SHA del archive antes de empezar.

### New work
- `src/games/asteroids/systems/AsteroidVariantSystem.ts` — comportamiento
  por variante (split/explosión/enjambre) usando sistemas core existentes
  (TTL, particles) antes que lógica propia.
- `src/games/asteroids/systems/SectorDirectorSystem.ts` — orquesta el sector
  activo: conta spawns por `asteroidCount`, aplica `variantWeights` con
  sub-seeds, programa OVNIs/minas por intervalos en ticks.
- `src/games/asteroids/systems/SectorProgressSystem.ts` — progreso, jefes,
  desbloqueos (estado en componentes snapshot-safe; persistencia vía el
  mecanismo de meta-progresión existente del monorepo — investigar
  `MetaProgressionService`/save services de core antes de inventar).
- Integración en `AsteroidsGame` (`packages/games/src/asteroids`): sistemas
  nuevos registrables por config de sector; **modo clásico intacto por
  defecto** — los sectores se activan por config, no sustituyen el loop
  existente.

### Restricciones de red (ADR-003)
- Todo componente nuevo: serializable, sin closures, sin RNG global.
- El servidor headless debe poder simular sectores (los systems viven en
  `packages/games`, no en la app).
- Si algún comportamiento del estudio requiere cambiar contrato compartido
  (p.ej. formato de spawn), es **cambio de contrato compartido**: trazar
  productores/consumidores/serialización/tests/ambos renderers según
  operating contract, o descartarlo del alcance.

---

## QA Test Cases

- **AC-01** Given sector S y semilla X, When 600 ticks, Then spawns coinciden con golden (repetible).
- **AC-02** Given cada variante, When se destruye, Then comportamiento fiel al estudio (evidencia por test).
- **AC-03** Given ufoChance=1, When transcurre ufoInterval, Then aparece OVNI; minas con mineCount correctamente sembradas.
- **AC-04** Given sector completado, Then desbloqueo persiste y se refleja; jefe con HP del spec.
- **AC-05/06** Given suites de rollback + snapshot round-trip, When post-cambio, Then verdes.

---

## Test Evidence Path

`packages/games/src/asteroids/__tests__/` (nuevos: SectorDirector,
AsteroidVariant, SectorProgress) + suites de rollback/server + golden de
spawns por sector.

---

## Definition of Done

- [x] AC-01…AC-07 verificadas (`pnpm exec jest --config src/games/asteroids/jest.config.cjs --runInBand`)
- [x] Modo clásico de asteroids intacto (regresión cero)
- [x] Suites de determinismo/rollback verdes (`SectorDirector.test.ts`, `SectorProgress.test.ts`, `SectorRollbackDeterminism.test.ts`)
- [x] Code review PASS (technical-director) — revisión de superficie de red completada (`handleAsteroidVariantDestroyed` replay-safe bajo `world.isReSimulating`, eventos/escrituras externas de `SectorProgressSystem`/`SectorDirectorSystem` guardados con `!world.isReSimulating`)

---

## Out of Scope / Dependencies

- Rendering de variantes en Canvas/Skia: se hereda del renderer existente;
  variantes visualmente nuevas menores → fase polish.
- Depends on: **ST-032** (specs portadas). Unlocks: ST-038 (si la UI expone selección de sector).