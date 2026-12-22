# ST-030: Port reglas shogun + tests (Jest)

> **Epic:** EP-010 (Migración arcade-esteroids)
> **Status:** Complete (2026-12-22)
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

- [x] Port fiel + tests verdes en Jest (2 suites / 9 tests, 2026-12-22)
- [x] Golden de pista fijado y verde (ejecución repetida): sha256 `ee290756adbc829b6f0bd599022eb260823109dcd5ac79685130d814e0df10cd`
- [x] Paridad contra archive verificada y evidenciada (ver Evidence)
- [x] `pnpm run check:agent-guardrails` + `check:duplication` exit 0 (guardrails 0 errors; jscpd ratchet PASS, −5 líneas vs baseline)
- [x] Code review PASS — APPROVED WITH SUGGESTIONS (`/code-review src/games/shogun/`, 2026-12-22; sin cambios bloqueantes; revisión automatizada con especialistas, firma humana de technical-director no registrada)

---

## Evidence (2026-12-22, archive @ `ab1164a3589797e63b1309e0edab942dfd4e47ba`)

- **Paridad de código:** diff byte-a-byte de la sección de código (desde
  `export const SHOGUN_VIEW_WIDTH`) entre port y archive: idéntica.
- **Paridad runtime:** harness desechable (tsx, no commiteado) comparando
  ambos módulos: 9/9 checks PASS — 960 segmentos campo a campo (index/z/y/
  curve/biome/checkpoint/finish/props), 4 biomas, `projectSegmentPoint`,
  `computeCentrifugalPush`, `computeHorseAccel`, `checkRoadObstacleCollision`,
  `formatShogunTimer`, `getBiomeForSegment` sobre inputs muestreados.
- **Golden:** `shogunTrackGolden.test.ts` pin `ee290756…f10cd` (sha256 de
  `JSON.stringify(buildShogunTrack())`), reproducible.
- **Tests:** `pnpm exec jest --selectProjects shogun` → 2 suites, 9 tests PASS.
- **Typecheck:** `typecheck:app` NO EJECUTABLE (tsc SIGABRT/OOM sobre el
  proyecto completo — ambiental, preexistente). Typecheck dirigido
  `tsc --noEmit --strict` sobre los 3 archivos shogun: OK.
- **Color literals:** el port aporta 68 literales legítimos (paletas de
  biomas = datos de arte). `colors:update-baseline` → 530 (462 + 68 neto).
  El rescan absorbe además drift ajeno ya mergeado (SpriteDrawer
  lowercase→uppercase en refactor de otra sesión): neto neutral, documentado.

## Deviations

- **Corrección de supuestos de la story:** los tests del estudio usaban
  `node:test` + `node:assert` (no Vitest como decía el análisis previo).
  Conversión mecánica node:test→Jest; expectativas preservadas verbatim.
- **Un typo de transcripción caught during port:** la curva del tramo
  742-828 es POSITIVA en el archive (`Math.sin`, sin minus); el primer
  borrador la puso negativa y el grep de verificación contra la fuente lo
  corrigió antes de fijar el golden. Evidencia de que AC-03/04 trabajan.
- `tr-registry.yaml` no existe en este repo (flujo GDD); gobernanza =
  ADR-022 según lo documentado en la story. Deviation aceptada por el
  usuario al aprobar el plan EP-010.

---

## Out of Scope / Dependencies

- Controlador ECS y systems → ST-033. Renderer → ST-035. Balance/tuning → fase de playtest.
- Depends on: nada (primera story del epic). Unlocks: ST-033.

---

## Completion Notes
**Completed**: 2026-12-22
**Criteria**: 5/5 passing (AC-01…AC-05; 0 deferred, 0 untested)
**Deviations**:
- ADVISORY: `docs/architecture/tr-registry.yaml` no existe en este repo; gobernanza = ADR-022 (ya documentado arriba).
- ADVISORY: `src/games/shogun/types/` previsto en la spec no se creó; tipos exportados inline desde `shogunRules.ts`.
- ADVISORY: `Type: Migration` no pertenece al catálogo canónico; evaluada bajo gate Logic (unit tests PASS). Añadir `Type: Logic` en futuras stories de reglas puras.
- ADVISORY: `src/games/shogun/jest.config.cjs` mantiene `diagnostics: false` y `moduleNameMapper` vestigial; recomendado eliminar antes de ST-033.
- ADVISORY: deudas heredadas del port fiel (complejidad/hardcoded/JSDoc/`Math.sin` cross-engine/edge cases) diferidas a ST-033/035 según ADR-022 y `/code-review` (APPROVED WITH SUGGESTIONS). No se registran en `docs/tech-debt-register.md` por decisión del usuario; quedan como gates de ST-033.
**Test Evidence**: Logic — `src/games/shogun/__tests__/shogunRules.test.ts` + `shogunTrackGolden.test.ts` (2 suites / 9 tests PASS; golden `ee290756…f10cd`; paridad 9/9 vs archive `@ ab1164a3`). Guardrails `pnpm run check:agent-guardrails` exit 0 (2026-12-22).
**Code Review**: Complete — `/code-review src/games/shogun/` = APPROVED WITH SUGGESTIONS (revisor declarado: technical-director; sin firma humana separada).