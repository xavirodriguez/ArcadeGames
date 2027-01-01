# ST-010: Enforce BaseGame lifecycle extension contract

> **Epic:** EP-001 (Core ECS & Determinism)
> **Status:** DONE (2026-12-13 — checker AST + tests + integración en guardrails)
> **Type:** tech-debt
> **Priority:** P1
> **Estimate:** 2 days
> **Assignee:** tools-programmer
> **Reviewer:** technical-director
> **Sprint:** backlog (follow-up inmediato de la corrección principal de lifecycle)
> **Created:** 2026-12-13

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | BaseGame restart lifecycle — corrección principal en `21f8b00a6` (`docs/audit/EJECUCION_BASEGAME_LOG.md`, PASO B/§B.4) |
| **ADR Refs** | ADR-001 (ECS Architecture); sin ADR nueva salvo excepción justificada |
| **GDD Coverage** | Fundación core (`GDD-CORE-01`, subsistema de ciclo de vida de `BaseGame`) |
| **Epic** | EP-001 |

---

## Acceptance Criteria

| AC | Criterion | Verification / evidence file |
|----|-----------|------------------------------|
| AC-01 | Auditoría completa de subclases de `BaseGame` (incl. `PlatformerArcadeGame` como clase intermedia): ningún juego sobrescribe `destroy()`; la limpieza de simulación vive en `onTeardown()` | Informe de auditoría en la descripción del PR; `grep` de overrides vacío en `src/games` |
| AC-02 | Una subclases de prueba que sobrescriba `destroy()` hace fallar el checker de forma explícita | Test del propio checker con fixture (pasa con fixture válida, falla con fixture infractora) |
| AC-03 | El checker forma parte de `pnpm run check:agent-guardrails` y pasa sobre el repo actual | Salida de guardrails en CI |
| AC-04 | Excepciones solo vía allowlist explícita y justificada en el checker; mocks/fakes de tests quedan fuera del alcance por diseño documentado | Allowlist revisable en el script; sin excepciones en el alta de esta historia |
| AC-05 | Los puntos de extensión permitidos quedan documentados junto al contrato de lifecycle | TSDoc de `BaseGame.onTeardown()` / `destroy()` actualizado si procede; sección en la historia/PR |

---

## Technical Specification

### Contexto

Desde `21f8b00a6`, `restart()` ejecuta `teardownSimulation()` (que invoca `onTeardown()`) y **ya no** pasa por `destroy()`. Una subclase que sobrescriba `destroy()` para limpiar estado de simulación (pools, sesiones) reintroduce el fallo original: su limpieza no se ejecutaría en restart. TypeScript no tiene `final`; la protección debe ser estática (regla/checker en guardrails), no de lenguaje.

### Trabajo

- Auditar todas las subclases reales de `BaseGame`/`PlatformerArcadeGame` en `src/games` y runtime de paquetes; clasificar cada override de `destroy()` existente (hoy: ninguno tras la migración de `AsteroidsGame` y `HitAndRunGame` a `onTeardown()`).
- Implementar el checker (nuevo script en `scripts/` o extensión de `scripts/check-game-patterns.ts`, decisión de implementación) con análisis AST (precedente: `ts-morph` en `scripts/typecast-ratchet.ts`) — no solo regex sobre texto.
- Integrarlo en `check:agent-guardrails` (`package.json`) y cubrir el checker con tests (fixture válida / fixture infractora).
- Documentar el contrato: `onTeardown()` = limpieza propia de simulación en restart y destroy; `destroy()` = liberación terminal propiedad de `BaseGame`; ningún juego sobrescribe `destroy()` sin pasar por la allowlist.

### Fuera de alcance

- Cambiar la API de `BaseGame` (p. ej. renombrar ganchos o sellar métodos: TS no lo permite sin rediseño mayor).
- Mocks y fakes de tests que definan `destroy()` como propiedad plana (no heredan de `BaseGame`).

---

## Test Evidence Path
`production/qa/evidence/ST-010/` (salida del checker sobre el repo + tests del checker)

---

## Definition of Done

- [x] AC-01…AC-05 verificados
- [x] `pnpm run check:agent-guardrails` verde con el nuevo check incluido
- [x] Sin overrides de `destroy()` en subclases de juego; allowlist vacía o justificada

## Out of Scope / Dependencies

- Independiente de ST-011…ST-014. Protege directamente la corrección de `21f8b00a6`; puede integrarse en la misma PR si esta se reabre, o ir en PR propia inmediata posterior.
- Relacionado (no incluido): limitación de listeners externos del `EventBus` registrada en `docs/audit/INVESTIGACION_BASEGAME.md` §5.

## Notes

> Criterio de éxito en una frase: introducir un override indebido de `destroy()` en una subclase debe romper CI con un mensaje que nombre el fichero y el hook correcto (`onTeardown()`).
