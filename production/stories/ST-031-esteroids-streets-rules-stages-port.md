# ST-031: Port reglas + stages de streets + tests (Jest)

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

- [ ] Port fiel de reglas + stages + tests verdes en Jest
- [ ] Golden de etapas fijado y verde
- [ ] Paridad contra archive verificada y evidenciada
- [ ] `check:agent-guardrails` + `check:duplication` exit 0
- [ ] Code review PASS (technical-director)

---

## Out of Scope / Dependencies

- Controlador ECS (combate, IA de arquetipos, cámara) → ST-034. Renderer → ST-036.
- Depends on: nada (paralelizable con ST-030). Unlocks: ST-034.