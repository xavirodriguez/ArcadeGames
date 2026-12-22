# ST-030: Port reglas shogun + tests (Jest)

> **Epic:** EP-010 (Migración arcade-esteroids)
> **Status:** READY
> **Type:** Migration
> **Estimate:** 1.5 days
> **Assignee:** gameplay-programmer
> **Reviewer:** technical-director
> **Sprint:** sprint-007-esteroids-migration (propuesto)
> **Created:** 2026-12-22

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | ADR-022 §Decision-1 (fase 1: capa de reglas pura) |
| **ADR Refs** | ADR-022 (alcance/topología), ADR-001 (determinismo), ADR-008/009 (ratchet/jscpd) |
| **Source (fuente de lectura)** | `arcade-esteroids-archive/src/engine/shogunRules.ts` + `shogunRules.test.ts` @ `ab1164a3589797e63b1309e0edab942dfd4e47ba` |
| **Epic** | EP-010 |

> No existe GDD para shogun (juego rescatado del estudio). La especificación
> es el código fuente del archive: el port debe ser **fiel**, no reinventado.
> Cualquier ajuste de balance queda fuera (fase de playtest posterior).

---

## Acceptance Criteria

| AC | Criterion | Verification |
|----|-----------|--------------|
| AC-01 | `src/games/shogun/shogunRules.ts` existe con paridad funcional con el original: `buildShogunTrack()` (960 segmentos, curvas, elevación por bioma, props modulares, checkpoints 240/480/720 + finish), `projectSegmentPoint`, `computeCentrifugalPush`, `computeHorseAccel`, `checkRoadObstacleCollision`, specs de 4 biomas y constantes | Tests portados (AC-02) + revisión contra fuente |
| AC-02 | Tests del studio portados Vitest→Jest y verdes: misma cobertura asertiva que `shogunRules.test.ts` (sin relajar expectativas) | `pnpm exec jest src/games/shogun` verde |
| AC-03 | Golden de pista: `buildShogunTrack()` con semilla fija produce hashes idénticos segmento a segmento entre dos ejecuciones (oráculo de paridad con el estudio: comparar salidas del original vs portado con un script desechable) | `shogunTrackGolden.test.ts` (nuevo) + evidencia en Test Evidence Path |
| AC-04 | Cero dependencias: el módulo no importa ECS, canvas, React ni nada del archive en runtime | Revisión de imports + `grep` |
| AC-05 | Guardrails: cero typecasts nuevos, sin violación jscpd, guardrails verdes | `check:agent-guardrails` + `check:duplication` |

---

## Technical Specification

### Source of truth (solo lectura)
- `/Users/javierrodriguez/React-Projects/arcade-esteroids-archive/src/engine/shogunRules.ts`
- `/Users/javierrodriguez/React-Projects/arcade-esteroids-archive/src/engine/shogunRules.test.ts`
- Verificar SHA del archive antes de empezar (`git rev-parse HEAD` = `ab1164a3…`).

### New work
- `src/games/shogun/shogunRules.ts`: port fiel. TypeScript puro, sin estado
  de módulo mutable. Las reglas del original son deterministas por diseño
  (sin, módulo entero, literales) — preservar esa propiedad, no introducir
  RNG ni `Math.random`.
- `src/games/shogun/types/`: tipos compartidos que el controlador (ST-033)
  consumirá (`ShogunSegment`, `ShogunBiomeSpec`, `RoadsideProp`,
  `ProjectedPoint`, etc.).
- `src/games/shogun/__tests__/shogunRules.test.ts`: conversión mecánica
  Vitest→Jest (globals de Jest, mismas aserciones). Prohibido reescribir
  expectativas para "arreglar" tests.
- `src/games/shogun/__tests__/shogunTrackGolden.test.ts` (nuevo): golden de
  `buildShogunTrack()` — hash FNV-1a (o serialización estable) de los 960
  segmentos, fijado como constante en el test.

### Paridad con el estudio (AC-03)
Script desechable (no commitear como parte del build): ejecutar
`buildShogunTrack()` del archive y del port con el mismo entorno Node y
comparar salidas campo a campo. La evidencia (resumen + SHA del archive) va
en Test Evidence Path. Si divergen, el port manda sobre la memoria, no al
revés: investigating root cause antes de ajustar expectativas.

### Determinism Requirements (ADR-001/004)
- Funciones puras; sin `Date.now()`, sin `Math.random()`.
- Este módulo no consume `world.gameplayRandom` (es puro); el controlador
  ST-033 sí lo usará para tráfico/fugitivo.

---

## QA Test Cases

- **AC-01/02** Given el port, When corre la suite portada, Then todas las aserciones del test original pasan sin cambios de expectativas.
- **AC-03** Given el archive y el port, When se ejecuta `buildShogunTrack()` en ambos, Then las 960 salidas son campo a campo idénticas.
- **AC-04** Given el módulo portado, When se inspeccionan sus imports, Then solo importa de sí mismo/tipos locales.
- **AC-05** Given el PR, When corren guardrails, Then exit 0.

---

## Test Evidence Path

`src/games/shogun/__tests__/shogunRules.test.ts`,
`src/games/shogun/__tests__/shogunTrackGolden.test.ts` + salida de runs +
resumen de la comparación de paridad con el archive (SHA fijado).

---

## Definition of Done

- [ ] Port fiel + tests verdes en Jest
- [ ] Golden de pista fijado y verde (ejecución repetida)
- [ ] Paridad contra archive verificada y evidenciada
- [ ] `pnpm run check:agent-guardrails` + `check:duplication` exit 0
- [ ] Code review PASS (revisor: technical-director)

---

## Out of Scope / Dependencies

- Controlador ECS y systems → ST-033. Renderer → ST-035. Balance/tuning → fase de playtest.
- Depends on: nada (primera story del epic). Unlocks: ST-033.