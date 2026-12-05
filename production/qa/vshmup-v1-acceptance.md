# Vertical Shmup v1.0 — Acceptance Criteria Mapping (M0-09)

> **Status:** DRAFT — pendiente de firma de qa-lead + producer.
> **Owner:** qa-lead
> **Fecha:** 2026-12-04
> **Alcance:** Stage 1 + boss, Type-A, single-player.

---

## 1. Mapa AC → milestone → evidencia

| AC | Criterio v1.0 | Owner | Milestone | Tipo de test | Evidencia | Estado |
|---|---|---|---|---|---|---|
| AC-01 | 512 balas enemigas + 128 jugador a 60 fps en iPhone 12 / Pixel 5 | engine-programmer | M5 | Perf + soak | `production/qa/evidence/M5-perf.md` + captura de perfil | PENDING |
| AC-02 | Stage 1: 10 seeds × run completa reproducen hashes | engine-programmer | M2 (staged) / M5 | Determinismo | `tests/replay/stage1-10-seeds.json` + Jest | PENDING |
| AC-03 | Graze frame-perfect (18px, una vez por bala) | gameplay-programmer | M2 | Unit + integration | `VerticalShmupGraze.test.ts` | PENDING |
| AC-04 | Boss de Stage 1 completable no-miss por diseñador | game-designer | M4 | Playtest | `production/qa/playtests/PT-vshmup-boss.md` | PENDING |
| AC-05 | Scoring v2 (modelo B) coincide con la hoja | gameplay-programmer | M2 | Unit | `VerticalShmupScoringV2.test.ts` | PENDING |
| AC-06 | Co-op local + red | — | 1.x | — | **N/A v1.0 — diferido** | DEFERRED |
| AC-07 | Practice guarda/carga/reproduce ghost | engine-programmer | M5 | Integration | `VerticalShmupGhost.test.ts` | PENDING |
| AC-08 | Canvas/Skia muestran las mismas posiciones de bala | technical-artist | M5 | Visual diff | `production/qa/evidence/M5-renderer-parity.md` | PENDING |
| AC-09R | No frameskip; LOD bajo carga | technical-director | M5 | Perf + soak | `production/qa/evidence/M5-lod-soak.md` | PENDING |
| AC-10 | `test:ci` + `check:agent-guardrails` verdes | devops-engineer | M6 | CI | `production/qa/gates/M6.md` | PENDING |

---

## 2. Criterios por milestone

### M1 — Contracts

- [ ] GDD v1.1 firmado.
- [ ] ADR-011 y ADR-012 aprobados.
- [ ] Scope matrix firmada.
- [ ] `test:ci` y guardrails verdes (o defectos preexistentes aislados con
      waiver firmado).
- [ ] BUG-002/003/004 corregidos o waiver firmado **antes del 2026-12-09**;
      M1 no empieza antes.
- [ ] `RandomService` verificado/actualizado en PRD.

### M2 — Deterministic core

- [ ] AC-03, AC-05.
- [ ] AC-02 staged: 10 seeds de un segmento de 600 ticks.
- [ ] 512/513 test de ADR-011.
- [ ] Sin `Math.random()` en gameplay.

### M3 — Stage 1

- [ ] Stage 1 jugable de inicio a mid-boss.
- [ ] Wave table determinista.
- [ ] Carriers autorados suman 36–40 unidades; sin 15 % aleatorio; L4=38.
- [ ] Sin balas fuera de presupuesto.

### M4 — Boss

- [ ] AC-04.
- [ ] 3 fases, timeout 45 s/fase, global 135 s (Stage 1); 1.x Stage 5 = 270 s.
- [ ] Scoring de boss coincide con modelo B.
- [ ] Deathbomb validado en fase 3.

### M5 — Practice/ghost/perf

- [ ] AC-01, AC-07, AC-08, AC-09R.
- [ ] Ghost guarda/carga/reproduce; replay graba input resuelto (ADR-012).
- [ ] 10 seeds full Stage 1.
- [ ] Soak 10 min sin leaks.

### M6 — Release gate

- [ ] AC-10.
- [ ] Smoke E2E en móvil.
- [ ] Ranking con continues.
- [ ] Sin bugs P0/P1 abiertos.

---

## 3. Evidencia y formato

- Cada AC debe tener un archivo en `production/qa/evidence/` o un test Jest
  enlazado; no se acepta “verificado a mano” sin captura/log.
- Los tests deben correr en `pnpm run test:ci` o en un comando documentado.
- Los playtests siguen el formato de `production/qa/playtests/README.md` y firma del tester.
- Los perfiles incluyen dispositivo, OS, build, commit, duración y FPS p95.

---

## 4. Firmas

| Rol | Nombre | Fecha | Estado |
|---|---|---|---|
| qa-lead | Xavi | 2026-12-05 | FIRMADO |
| technical-director | — | — | PENDIENTE |
| producer | — | — | PENDIENTE |

---

*Este documento es la evidencia de M0-09. Sin él, `story-done` no puede verificar
ACs y el gate M6 no es falsable.*
