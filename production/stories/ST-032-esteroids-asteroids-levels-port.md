# ST-032: Port asteroidsLevels + tests (Jest)

> **Epic:** EP-010 (Migración arcade-esteroids)
> **Status:** READY
> **Type:** Migration
> **Estimate:** 1 day
> **Assignee:** gameplay-programmer
> **Reviewer:** technical-director
> **Sprint:** sprint-007-esteroids-migration (propuesto)
> **Created:** 2026-12-22

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | ADR-022 §Decision-1 (fase 1: contenido declarativo de asteroids) |
| **ADR Refs** | ADR-022 (alcance), ADR-001 (determinismo), ADR-008/009 (ratchet/jscpd) |
| **Source (fuente de lectura)** | `arcade-esteroids-archive/src/engine/asteroidsLevels.ts` + `asteroidsLevels.test.ts` @ `ab1164a3589797e63b1309e0edab942dfd4e47ba` |
| **Epic** | EP-010 |

> Contenido, no juego nuevo: los 10 sectores del asteroids del estudio se
> portan como specs declarativas que ST-037 integrará en el asteroids
> existente del monorepo.

---

## Acceptance Criteria

| AC | Criterion | Verification |
|----|-----------|--------------|
| AC-01 | `src/games/asteroids/levels/asteroidsLevels.ts` con paridad funcional: `AsteroidsLevelSpec` (10 sectores: id, name, subtitle, themeId, asteroidCount, asteroidSpeedMult, variantWeights para rock/crystal/metal/volatile/swarm, ufoChance, ufoInterval, mineCount, bossName/bossHp, unlockLabel/unlockHint, parallax, solarPulse) + tipos `AsteroidVariant` y `SpaceParallaxConfig` | Tests portados (AC-02) + revisión contra fuente |
| AC-02 | Tests del studio portados Vitest→Jest y verdes, misma cobertura asertiva que `asteroidsLevels.test.ts` | `pnpm exec jest src/games/asteroids` verde (suite existente + nueva) |
| AC-03 | Golden: hash de serialización estable de `ASTEROIDS_LEVELS` (10 sectores) idéntico entre ejecuciones y par con el original (script desechable de comparación) | `asteroidsLevelsGolden.test.ts` (nuevo) + evidencia |
| AC-04 | Adaptación de tipos al monorepo: `themeId` mapea a los `VisualTheme` existentes del monorepo (no inventar temas nuevos); si el estudio usaba 5 temas y el monorepo tiene otros, documentar el mapeo en el PR y signaler desviaciones | Revisión technical-director + notas en PR |
| AC-05 | Cero dependencias: sin ECS, canvas, React ni imports del archive en runtime | Revisión de imports + `grep` |
| AC-06 | Guardrails: cero typecasts nuevos, jscpd OK, guardrails verdes; la suite de asteroids existente (rooms, rollback determinism) sigue verde | `check:agent-guardrails` + suites asteroids |

---

## Technical Specification

### Source of truth (solo lectura)
- `arcade-esteroids-archive/src/engine/asteroidsLevels.ts`
- `arcade-esteroids-archive/src/engine/asteroidsLevels.test.ts`
- Verificar SHA del archive (`ab1164a3…`) antes de empezar.

### New work
- `src/games/asteroids/levels/asteroidsLevels.ts`: port fiel de las 10 specs.
- `src/games/asteroids/levels/types.ts`: `AsteroidsLevelSpec`,
  `AsteroidVariant`, `SpaceParallaxConfig` (o reutilizar equivalentes del
  monorepo si existen — comprobar antes de crear).
- `src/games/asteroids/levels/__tests__/asteroidsLevels.test.ts`:
  conversión mecánica Vitest→Jest.
- `__tests__/asteroidsLevelsGolden.test.ts` (nuevo): hash golden de las
  10 specs.
- **NO** tocar todavía la simulación del asteroids existente: este epic
  entrega los datos; su integración es ST-037. El módulo portado debe ser
  dead-code seguro hasta entonces (sin side-effects en import).

### Mapeo de temas (AC-04)
El estudio define `VisualThemeId` propios (5 temas). El monorepo tiene su
sistema de themes. El port NO debe importar themes del estudio; se mapea
`themeId` a un identificador del monorepo y se documenta la tabla de
correspondencias en la descripción del PR. Si algún tema del estudio no
tiene equivalente, se marca `TODO(ST-037)` en el spec y se señala al
reviewer — no se inventa un tema nuevo en esta story.

### Determinism Requirements (ADR-001)
- Datos constantes; sin RNG. El consumo determinista (pesos de variantes en
  spawns) es responsabilidad de ST-037 con `world.gameplayRandom`.

---

## QA Test Cases

- **AC-01/02** Given el port, When corre la suite, Then aserciones originales verdes sin cambios.
- **AC-03** Given archive y port, When serializan `ASTEROIDS_LEVELS`, Then hashes coinciden.
- **AC-04** Given los 10 specs, When se revisa el mapeo de temas, Then cada `themeId` resuelve a un tema existente del monorepo o queda marcado TODO con señalización.
- **AC-06** Given el PR, When corre la suite asteroids completa + guardrails, Then verde y exit 0.

---

## Test Evidence Path

`src/games/asteroids/levels/__tests__/asteroidsLevels.test.ts`,
`asteroidsLevelsGolden.test.ts` + salidas + resumen de paridad + tabla de
mapeo de temas (SHA fijado).

---

## Definition of Done

- [ ] Port fiel de specs + tests verdes en Jest
- [ ] Golden fijado y verde
- [ ] Paridad contra archive verificada y evidenciada
- [ ] Mapeo de temas documentado; desviaciones señalizadas
- [ ] Suite asteroids existente intacta; guardrails exit 0
- [ ] Code review PASS (technical-director)

---

## Out of Scope / Dependencies

- Integración en la simulación (spawns por sectores, variantes, OVNIs, minas, jefes, desbloqueos) → ST-037.
- Depends on: nada (paralelizable con ST-030/031). Unlocks: ST-037.