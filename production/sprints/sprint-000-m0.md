# Sprint 000 — M0: Baseline, contracts y scope

> **Goal:** dejar el vertical slice v1.0 contratado y falsable antes de escribir
> gameplay.
> **Fechas:** 2026-12-04 → 2026-12-11 (1 semana)
> **Capacity:** producer 5d, tech lead 3d, game-designer 3d, economy 2d, QA 2d
> **Status:** IN PROGRESS
> **Gate:** `production/qa/gates/M0.md`

---

## Stories

| ID | Título | Owner | Estimate | Status | Evidencia |
|---|---|---|---:|---|---|
| M0-01 | Baseline reproducible (`test:ci`, guardrails, docs, typecheck, commit) | producer + devops | 0.5d | CONCERNS — CI debt due 2026-12-09 | `production/qa/gates/M0.md` |
| M0-02 | Verificar `RandomService` y actualizar PRD | gameplay-programmer | 0.5d | DONE headless / device pending | `docs/ia/prd.md` |
| M0-03 | Scope matrix v1.0 / 1.x / cut | producer | 0.5d | DONE (draft) — decisiones registradas | `design/vertical-shmup-scope-matrix.md` |
| M0-04 | GDD v1.1: reconciliar scope y números | game-designer | 1d | DONE (propuesta) — decisiones registradas | `design/gdds/GDD-VERTICAL_SHMUP-v1.1-CHANGES.md` |
| M0-05 | Scoring v2 + 3 runs de referencia | economy-designer | 1d | DONE (provisional B) | `design/balance/vertical-shmup/scoring-v2.md` |
| M0-06 | Economía de vidas/bombas/power | economy-designer | 1d | DONE (provisional: bombas sin graze; power 36–40; L4=38) | `design/balance/vertical-shmup/economy.md` |
| M0-07 | ADR-011: presupuesto 512/128 | technical-director | 0.5d | DONE (propuesta) — firma pendiente | `docs/architecture/ADR-011-shmup-bullet-budget.md` |
| M0-08 | ADR-012: replay/ghost | technical-director | 0.5d | DIRECTION APPROVED — input resuelto; firma pendiente | `docs/architecture/ADR-012-shmup-replay-ghost.md` |
| M0-09 | Mapa AC → milestone → evidencia | qa-lead | 0.5d | DONE (draft) — actualizado | `production/qa/vshmup-v1-acceptance.md` |
| M0-10 | Re-baseline EP-009 → EP-009A/B | producer | 0.5d | DONE | `production/epics/EP-009A...`, `EP-009B...` |
| M0-11 | Definición del vertical slice | game-designer + level-designer | 0.5d | DONE (propuesta) — decisiones registradas | `design/vertical-slice-v1.md` |
| M0-12 | Test plan v1.0 | qa-lead | 0.5d | DONE (draft) — actualizado | `production/qa/test-plans/vshmup-v1.md` |
| M0-13 | CI gate + evidencia M0 | devops + producer | 0.5d | CONCERNS — deuda CI con fecha 2026-12-09 | `production/qa/gates/M0.md` |

**Total:** ~8.5d de esfuerzo distribuido; no bloquea una semana completa.

---

## Definition of Done

- [ ] Scope matrix firmada por creative-director, technical-director,
      game-designer, economy-designer y producer.
- [ ] GDD v1.1 firmado (o cambios aplicados con `/propagate-design-change`).
- [ ] Scoring v2 y economía firmados; modelos re-ejecutados.
- [ ] ADR-011 y ADR-012 aprobados.
- [ ] EP-009A/B reemplazan a EP-009 en la planificación.
- [ ] AC mapping y test plan firmados.
- [ ] `test:ci`, `check:agent-guardrails`, `docs:check` y `typecheck:app`
      verdes, o BUG-002/003/004 con waiver firmado por technical-director
      **antes del 2026-12-09**.
- [ ] Gate M0 con verdict PASS/CONCERNS/FAIL y blockers.

---

## Decisiones registradas (2026-12-04)

| Tema | Decisión |
|---|---|
| Scoring | Modelo B provisional |
| Bombas | Sin recompensa por graze; +1 al capturar boss; tope 3 |
| Power | Carriers autorados 36–40; umbrales 8/24/38; sin 15 % aleatorio |
| Boss | 45 s/fase; global `fases × 45 s`; Stage 1 135 s; Stage 5 270 s |
| Replay | Graba input resuelto antes de `world.step()` (ADR-012) |
| CI | BUG-002/003/004 resueltos o waiver antes del 2026-12-09; M1 no antes del 2026-12-10 y solo con M0 PASS |

---

## Riesgos

| Riesgo | Mitigación |
|---|---|
| GDD/scope sin firmar | Gate M0 bloquea M1; no se implementa con supuestos |
| CI roto por deuda preexistente | BUG-002/003/004 con fecha 2026-12-09; waiver firmado si no hay fix |
| Scoring/economía sin firma formal | Decisiones provisionales registradas; gate M0 sigue CONCERNS hasta firma |
| Scope creep a 1.x | Scope matrix + gate M6 |

---

## Retrospective

Se escribe al cerrar M0 en `production/session-logs/sprint-000-retro.md`.
