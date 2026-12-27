# M0-CHECKLIST — Vertical Shmup v1.0 Vertical Slice

**Proyecto:** ArcadeKernel / Vertical Shmup
**Fecha de emisión:** 2026-12-05
**QA Lead:** (pendiente de firma)
**Estado M0:** CONCERNS

---

## Checklist verificable de cierre M0

Cada ítem debe tener evidencia verificable (documento firmado, resultado de test, captura de dispositivo). No se marca PASS por "tarea completada" sino por evidencia.

| ID | Entregable | Condición de PASS | Estado | Evidencia | Fecha |
|---|---|---|---|---|---|
| M0-01 | Scope Matrix | Documento firmado por Game Designer + Producer | ❌ Pendiente | `design/vertical-shmup-scope-matrix.md` (sin firma) | |
| M0-02 | GDD v1.1 | Versión 1.1 aprobada | ❌ Pendiente | `design/gdds/GDD-VERTICAL_SHMUP-v1.1-CHANGES.md` (sin firma) | |
| M0-03 | Scoring | Modelo B aprobado | ❌ Pendiente | `design/balance/vertical-shmup/scoring-v2.md` (provisional) | |
| M0-04 | Economía | Valores aprobados (power, bombas, vidas) | ❌ Pendiente | `design/balance/vertical-shmup/economy.md` (sin firma) | |
| M0-05 | Acceptance Criteria | AC vinculados a tests | ❌ Pendiente | `production/qa/vshmup-v1-acceptance.md` (sin firma) | |
| M0-06 | Arquitectura | ADR-011 y ADR-012 aprobados | ❌ Pendiente | `docs/architecture/ADR-011-*.md`, `ADR-012-*.md` (sin firma) | |
| M0-07 | Test Plan | Pruebas identificadas y ejecutables | ❌ Pendiente | `production/qa/test-plans/vshmup-v1.md` (sin firma) | |
| M0-08 | CI | Sin regresiones atribuibles a M0 | ⚠️ Parcial | `test:ci` exit 1: 3 suites preexistentes (CombatRollbackResimulation, AsteroidsGameplay cooldown, HitRunBackdropDepth), verificadas con `git stash -u` en HEAD limpio; 512/515 suites y 2850/2853 tests pasan. `typecheck:app`: los 4 archivos que fallaban (outrun-calibration, useOutrunHaptics, RacerInputSystem.test, GameHudTop) ya tipan; quedan 12 errores del trabajo en curso de RandomService (`packages/core/random`) | 2026-12-06 |
| M0-09 | Guardrails | Checks aprobados | ⚠️ Parcial | `color-literals` ✅ PASS 432/456 (W-002 cerrado). `ratchet` ✅ PASS (2026-12-06; baseline reducido, entrada `asteroids/index.tsx` eliminada). `duplication` ❌ +9 preexistente (W-001). `game-patterns`, `story:lint` ✅ | 2026-12-06 |
| M0-10 | Documentation | Docs check aprobado | ✅ PASS | `pnpm run docs:check` → exit 0 (2026-12-05). 9 baselines stale corregidos | 2026-12-05 |
| M0-11 | Runtime | RandomService verificado en dispositivo | ❌ Pendiente | Solo headless PASS; dispositivo no verificado | |

---

## Leyenda de estados

| Símbolo | Significado |
|---|---|
| ✅ | PASS — evidencia verificable disponible |
| ❌ | Pendiente — sin evidencia o sin firma |
| ⚠️ | Parcial — ejecutado pero con fallos o incompleto |

---

## Resumen de bloqueos actuales

### Bloqueos de firma (M0-01..M0-07)
Ningún documento de diseño ha sido firmado formalmente. Las decisiones existen (en docs, scoring, economía, ADRs) pero no tienen aceptación explícita por rol.

### Bloqueos de CI (M0-08, M0-09)
- `test:ci`: 3 suites fallando, **verificadas preexistentes en HEAD** con `git stash -u` (CombatRollbackResimulation, AsteroidsGameplay cooldown, HitRunBackdropDepth).
- `check:agent-guardrails`: `ratchet` ✅ PASS (baseline reducido; sin `as any` en `asteroids/index.tsx` ni `outrun-calibration.ts`); duplication +9 preexistente (W-001).
- `check:color-literals`: ✅ PASS (432/456) — W-002 cerrado, no requiere waiver.
- `docs:check`: ✅ PASS.

### Bloqueos de runtime (M0-11)
- `RandomService` no verificado en dispositivo real.

---

## Criterio para pasar M0 a PASS

**Todos los ítems M0-01..M0-11 deben estar en ✅.**

Los ítems ⚠️ o ❌ pueden aceptarse con **waiver formal** (ver sección 10 de `M0-APPROVAL.md`) que incluya:
- ID del problema
- Causa conocida
- Impacto sobre vshmup
- Riesgo aceptado
- Responsable
- Fecha de vencimiento
- Firma del technical director

**No se aceptan waivers para:**
- Regresión nueva de determinismo
- Funcionalidad esencial del juego (spawn, colisión, scoring, replay)

---

## Roadmap de cierre (hasta 2026-12-09)

| Fecha | Actividad |
|---|---|
| 2026-12-05 | Congelar alcance y working tree; reproducir BUG-002/003/004; clasificar fallos propios vs preexistentes |
| 2026-12-06 | ComponentSetPool/TTL ya pasan; validar rollback y determinismo; corregir AsteroidsGameplay cooldown; investigar HitRunBackdropDepth; ratchet ✅ resuelto |
| 2026-12-07 | Decidir W-001 (duplication) o refactor; re-ejecutar test:ci + guardrails + docs:check; verificar RandomService en dispositivo |
| 2026-12-08 | Aprobar Scope Matrix, GDD v1.1, scoring, economía, AC Mapping, Test Plan, ADR-011, ADR-012 |
| 2026-12-09 | Ejecutar CI desde working tree limpio; validar suites shmup; resolver/documentar excepciones; revisión technical director; decisión PASS/CONCERNS; autorizar/bloquear M1 |
