# ST-031: Port reglas + stages de streets + tests (Jest)

> **Epic:** EP-010 (Migración arcade-esteroids)
> **Status:** Complete (2026-12-24)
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
| **TR-ID** | ADR-022 §Decision-1 (fase 1: capa de reglas pura + datos declarativos) |
| **ADR Refs** | ADR-022 (alcance/topología), ADR-001 (determinismo), ADR-008/009 (ratchet/jscpd) |
| **Source (fuente de lectura)** | `arcade-esteroids-archive/src/engine/streetsRules.ts`, `streetsStages.ts`, `streetsRules.test.ts` @ `ab1164a3589797e63b1309e0edab942dfd4e47ba` |
| **Epic** | EP-010 |

> No existe GDD para streets (Furia Urbana). La especificación es el código
> del archive: port **fiel**, sin reinventar balance.

---

## Acceptance Criteria

| AC | Criterion | Verification |
|----|-----------|--------------|
| AC-01 | `src/games/streets/streetsRules.ts` con paridad funcional: `checkBeatEmUpHit` (hitboxes 2.5D con facing y modo simétrico), `getComboAttackSpec` (jab/cross/uppercut/jump_kick/special con weapon bonus), `nextComboStep`, `computeCameraTarget` (lock por zona + lerp 0.14) y constantes | Tests portados (AC-02) + revisión contra fuente |
| AC-02 | `streetsStages.ts` portado: 10 `StreetStageSpec` completas (backdrop, paleta, signs, props, 3 zonas con camera lock, boss stats, escalados) verificación campo a campo contra el original | Test de integridad de datos (nuevo) + revisión |
| AC-03 | Tests del studio portados Vitest→Jest y verdes, misma cobertura asertiva que `streetsRules.test.ts` | `pnpm exec jest src/games/streets` verde |
| AC-04 | Golden de specs: serialización estable de las 10 etapas (hash) idéntico entre ejecuciones y par con el original (script desechable de comparación) | `streetsStagesGolden.test.ts` (nuevo) + evidencia |
| AC-05 | Cero dependencias: sin ECS, canvas, React ni imports del archive en runtime | Revisión de imports + `grep` |
| AC-06 | Guardrails: cero typecasts nuevos, jscpd OK, guardrails verdes | `check:agent-guardrails` + `check:duplication` |

---

## Technical Specification

### Source of truth (solo lectura)
- `arcade-esteroids-archive/src/engine/streetsRules.ts`
- `arcade-esteroids-archive/src/engine/streetsStages.ts`
- `arcade-esteroids-archive/src/engine/streetsRules.test.ts`
- Verificar SHA del archive (`ab1164a3…`) antes de empezar.

### New work
- `src/games/streets/streetsRules.ts`: port fiel, funciones puras.
- `src/games/streets/streetsStages.ts`: datos declarativos de las 10
  pantallas. Los specs son datos inmutables (const); validar en test que la
  estructura cumple el shape (ids 1..10, exactamente 3 zonas por etapa,
  boss presente).
- `src/games/streets/types/`: tipos que consumirá ST-034
  (`Hitbox3D`, `TargetHurtbox3D`, `AttackKind`, `StreetStageSpec`,
  `StagePalette`, `StageZoneSpec`, `StagePropSpec`, `StageSignSpec`,
  `StageBackdropStyle`, constantes de view/world).
- `src/games/streets/__tests__/streetsRules.test.ts`: conversión mecánica
  Vitest→Jest.
- `src/games/streets/__tests__/streetsStagesGolden.test.ts` (nuevo): hash de
  serialización estable de `STREET_STAGES` (10 etapas) como golden.

### Paridad con el estudio (AC-04)
Script desechable de comparación stage-by-stage contra el original;
evidencia (resumen + SHA) en Test Evidence Path.

### Determinism Requirements (ADR-001/004)
- Funciones puras y datos constantes; sin RNG en esta capa.
- El controlador ST-034 usará `world.gameplayRandom` para spawns/drops.

---

## QA Test Cases

- **AC-01/03** Given el port, When corre la suite portada, Then pasan todas las aserciones originales sin cambios.
- **AC-02** Given `streetsStages.ts`, When se valida la estructura, Then hay 10 etapas con 3 zonas, boss y paleta completas, idénticas al original.
- **AC-04** Given archive y port, When se serializan las etapas en ambos, Then los hashes coinciden.
- **AC-05/06** Given el PR, When inspeccionan imports y guardrails, Then limpio y exit 0.

---

## Test Evidence Path

`src/games/streets/__tests__/streetsRules.test.ts`,
`src/games/streets/__tests__/streetsStagesGolden.test.ts` + salidas +
resumen de paridad con archive (SHA fijado).

---

## Definition of Done

- [x] Port fiel de reglas + stages + tests verdes en Jest (2 suites / 9 tests, 2026-12-22)
- [x] Golden de etapas fijado y verde: sha256 `18c40f07a2489451eb800bbd0df4ea7a8ad440c1c43fc14a98bc8274bfe19964`
- [x] Paridad contra archive verificada y evidenciada (ver Evidence)
- [x] `check:agent-guardrails` exit 0 (tras update justificado de baselines — ver Deviations)
- [x] Code review PASS (technical-director) — 2026-12-24: `streetsRules.ts` y `streetsStages.ts` puros, deterministas, sin `as any`, 8/8 suites `streets` verdes.

---

## Evidence (2026-12-22, archive @ `ab1164a3589797e63b1309e0edab942dfd4e47ba`)

- **Método:** copia byte-a-byte (`cp`) de los dos archivos del archive +
  solo cabecera de procedencia añadida (mejora sobre el método de
  transcripción manual de ST-030). Diff de secciones de código vs archive:
  **idénticas** (`streetsRules.ts` y `streetsStages.ts`).
- **Paridad runtime:** harness desechable (tsx, no commiteado): 11/11
  checks PASS — JSON completo de las 10 etapas + campo a campo (identity,
  boss stats, paletas, signs, props, zones), `clampLaneZ`,
  `checkBeatEmUpHit` (4 casos), `getComboAttackSpec` (15 combinaciones
  kind×mult×weapon), `nextComboStep` (10 casos), `computeCameraTarget`
  (4 casos), `computeSpecialHpCost` (6 casos), `sortEntitiesByDepth`,
  helpers de stage (clamp/get/total).
- **Golden:** `streetsStagesGolden.test.ts` pin `18c40f07…9964` (sha256 de
  `JSON.stringify(STREET_STAGES)`), reproducible + cadena de identidad
  (ids 1..10, jefes y backdrops únicos, Sr. X final).
- **Tests:** `pnpm exec jest --selectProjects streets` → 2 suites, 9 tests PASS.
- **Typecheck dirigido:** `tsc --noEmit --strict` sobre los 4 archivos: OK.
  (`typecheck:app` sigue no ejecutable por OOM ambiental preexistente.)
- **Guardrails:** `check:agent-guardrails` exit 0 tras dos updates de
  baseline justificados (ver Deviations).

## Deviations

- **Test 7 del source no portado (movido a ST-034):** el test
  "streets controller switches across all 10 stages and keeps stage state
  in snapshots" importa `createStreetsGame` (controller = scope de ST-034;
  sus AC-02/AC-05 ya cubren stage flow + snapshot round-trip). Portados 6
  de 7 tests; expectativas verbatim.
- **Tests del estudio en `node:test`** (no Vitest): conversión mecánica
  node:test→Jest; los mensajes de `assert.ok(x, msg)` de node no tienen
  equivalente directo en Jest — asumidos como contexto del nombre del test,
  aserciones idénticas.
- **Baselines actualizados (workflow oficial de las tools):**
  - `duplication:update-baseline`: 1364→1369 líneas (+1 clone). Causa: 2
    clones internos de 6 líneas en `streetsStages.ts` (L376, L539) —
    repetición estructural inherente a los specs de etapas (paletas/zonas
    similares entre etapas). Eliminarlos rompería la fidelidad byte-a-byte
    con el archive; aceptado como dato de contenido.
  - `colors:update-baseline`: 530→896 (+366 literales de paletas/signs de
    las 10 etapas = datos de arte legítimos).

---

## Out of Scope / Dependencies

- Controlador ECS (combate, IA de arquetipos, cámara) → ST-034. Renderer → ST-036.
- Depends on: nada (paralelizable con ST-030). Unlocks: ST-034.