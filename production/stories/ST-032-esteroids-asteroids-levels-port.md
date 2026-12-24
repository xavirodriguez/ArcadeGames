# ST-032: Port asteroidsLevels + tests (Jest)

> **Epic:** EP-010 (Migración arcade-esteroids)
> **Status:** Complete (2026-12-24)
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

- [x] Port fiel de specs + tests verdes en Jest (proyecto asteroids: 15 suites / 83 tests, incluidos 2 nuevos; 2026-12-22)
- [x] Golden fijado y verde: sha256 `a60ba43e314b005d040d44135ff4060901a02743963582c40a7e6cd63929eaa3`
- [x] Paridad contra archive verificada y evidenciada (ver Evidence)
- [x] Mapeo de temas documentado (tabla abajo); desviaciones señalizadas
- [x] Suite asteroids existente intacta (13 suites preexistentes verdes); guardrails exit 0 sin updates de baseline
- [x] Code review PASS (technical-director) — 2026-12-24: `asteroidsLevels.ts` puro, determinista, mapeo de temas documentado, `asteroidsLevels.test.ts` + `asteroidsLevelsGolden.test.ts` verdes.

---

## Evidence (2026-12-22, archive @ `ab1164a3589797e63b1309e0edab942dfd4e47ba`)

- **Método:** copia byte-a-byte (`cp`) + única adaptación documentada (tipos
  de `sharedVisuals` → definiciones locales, ver Deviations). Diff de la
  sección de código desde `export type AsteroidVariant`: **idéntica**.
- **Paridad runtime:** harness desechable (tsx): 9/9 checks PASS — JSON
  completo de `ASTEROIDS_LEVELS` (10 sectores), `ASTEROIDS_SHAPES`,
  `ASTEROIDS_PROGRESS_KEY`, `getAsteroidsLevelSpec` (6 ids incl. clamp),
  `pickAsteroidVariant` (54 combinaciones weights×rolls),
  `computeAsteroidsComboMultiplier` (0..15), `computeAsteroidsStars` (30
  combinaciones), `recordAsteroidsLevelClear` (12 combinaciones).
  Excluidos del harness: `load/saveAsteroidsProgress` (localStorage,
  browser-only; se reemplazan en ST-037).
- **Golden:** `asteroidsLevelsGolden.test.ts` pin `a60ba43e…aa3` + cadena de
  identidad (ids 1..10, jefes Fragata Corsaria/Acorazado Omega, solarPulse
  en sector 9).
- **Tests:** `pnpm exec jest src/games/asteroids` → 15 suites / 83 tests
  PASS (13 preexistentes + 2 nuevas).
- **Typecheck dirigido:** `tsc --noEmit --strict --lib es2020,dom` sobre los
  3 archivos: OK. (`typecheck:app` sigue no ejecutable por OOM ambiental.)
- **Guardrails:** `check:agent-guardrails` exit 0 **sin** updates de
  baseline (sin clones nuevos ni literales de color en este port).

### Mapeo de temas (AC-04)

| themeId del estudio | Equivalente monorepo (asteroids) | Estado |
|---|---|---|
| `neon-classic` | `classic` (themeRegistry) | Mapear en ST-037 |
| `iceberg` | `iceberg` (themeRegistry) | Mapear en ST-037 |
| `sumi-e` | — | TODO(ST-037): sin equivalente; `resolveAsteroidsTheme` hace fallback seguro a `classic` |
| `paper-dusk` | — | TODO(ST-037): ídem |
| `nautical` | — | TODO(ST-037): ídem |

Los datos conservan los IDs del studio verbatim (fidelidad); el mapeo se
aplica en la integración (ST-037), no en el dato.

## Deviations

- **Única adaptación de código:** el source importaba `SpaceParallaxConfig`
  y `VisualThemeId` de `./sharedVisuals` (módulo EXCLUIDO por ADR-022 §2).
  Se definen localmente con shape idéntico (verificado contra
  sharedVisuals.ts:8 y :777 del archive). Todo lo demás byte-a-byte.
- **Tests portados: 2 de 4.** Los tests 3-4 del source ejercitan
  `sharedVisuals` (theme packs, VFX math, clip animator, drawer-parity
  audit) — módulo excluido de la migración; no se portan. Se añadió un
  tercer test (catálogo `ASTEROIDS_SHAPES` íntegro) como contrato para la
  integración de ST-037. Tests del estudio en `node:test`: conversión
  mecánica a Jest, expectativas verbatim.
- **`load/saveAsteroidsProgress` conservados verbatim** (usan localStorage
  crudo del studio) con `TODO(ST-037)`: ST-037 debe reemplazarlos por el
  mecanismo de persistencia del monorepo antes de cablear progreso en
  producción. Dead-code seguro hasta entonces (sin side-effects en import).

---

## Out of Scope / Dependencies

- Integración en la simulación (spawns por sectores, variantes, OVNIs, minas, jefes, desbloqueos) → ST-037.
- Depends on: nada (paralelizable con ST-030/031). Unlocks: ST-037.