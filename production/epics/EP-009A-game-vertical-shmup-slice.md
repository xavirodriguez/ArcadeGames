# Epic: EP-009A — Vertical Shmup v1.0 Vertical Slice

> **Status:** PLANNING
> **Priority:** P1 (showcase: bullet hell, graze economy, deterministic patterns)
> **Estimated:** 34 dev-days (engineering + content + QA)
> **Sprint Target:** M1–M6 (sprint-006-vshmup → sprint-011-release)
> **Owner:** gameplay-programmer + engine-programmer
> **Created:** 2026-12-04
> **Supersedes:** EP-009 for v1.0 scope. EP-009B covers 1.x.

---

## Goal

Entregar una run completa de **Stage 1 + mid-boss + boss** con Type-A, power
L1–L4, options, focus, deathbomb, scoring v2, Practice/ghost local y ranking
local. Es el vertical slice que valida el pilar “bullet hell claro + graze
economy + dominio determinista”.

**Decisiones M0 (2026-12-04):** scoring B provisional; bombas sin recompensa por
graze; power autorado 36–40 con L4=38; boss 45 s/fase y global `fases × 45 s`;
replay con input resuelto.

---

## Scope

| Sistema | v1.0 | GDD ref | Dependencia |
|---|---|---|---|
| `VerticalShmupGame` + stage flow | Stage 1, 3 secciones | 3.2 | EP-001 |
| `PlayerSystem` Type-A | Power L1–L4 (8/24/38), carriers 36–40, 2 options, focus, hitbox | 3.1 | EP-004 |
| `WaveSystem` | 12–16 formaciones, 1 mid-boss, carriers autorados | 3.2 | EP-004 |
| `BulletSystem` | 7 tipos, 512 enemigas + 128 jugador | 3.3 | ADR-011 |
| `BossSystem` | Cloud Serpent, 3 fases | 3.4 | EP-004 |
| `ScoringSystem` v2 | Graze + kills, extends, bonus | 3.5 | `scoring-v2.md` |
| `BombSystem` + deathbomb | 3 bombas, 12 ticks, i-frames | 3.1/3.5 | EP-004 |
| `PracticeSystem` + ghost | Stage 1/boss, local | 7 | ADR-012 |
| `ShmupInputSystem` | Drag, focus, bomb, pause | 5.3 | EP-001/010 |
| HUD/menus | Score, lives, bombs, power, rank | 5.1/5.2 | EP-002 |
| Assets Stage 1 | Type-A, 5 enemigos, 1 mid-boss, 1 boss, BG | 6.1 | EP-002 |
| Audio cues | Kit existente; sin FM | 4.4 | EP-004 |
| QA/balance | Stage 1, boss, deathbomb, ghost | ACs | EP-005 |

**Fuera de scope:** stages 2–5, Type-B/C, co-op, FM/música, rankings online,
editor de patrones, arrange/tate/ship editor.

---

## Governing ADRs

| ADR | Aplicación |
|---|---|
| ADR-001 | Determinismo ECS; `world.gameplayRandom` |
| ADR-002 | Batch draw; Canvas/Skia parity |
| ADR-004 | Fixed timestep; no frameskip |
| ADR-006 | Atlas de balas/UI |
| ADR-007 | Módulos y boundaries |
| ADR-010 | Input contract; touch |
| **ADR-011** | Presupuesto 512/128 y rechazo determinista |
| **ADR-012** | Replay/ghost versionado; graba input resuelto |

---

## Stories

| ID | Título | Estimate | GDD ref | Owner |
|---|---|---:|---|---|
| ST-091A | `VerticalShmupGame` + Stage 1 flow + system registration | 2d | 3.2 | gameplay-programmer |
| ST-092A | Type-A player: power L1–L4 (8/24/38), options, focus, hitbox | 4d | 3.1 | gameplay-programmer |
| ST-093A | Stage 1 waves + 1 mid-boss + carriers autorados 36–40 | 3d | 3.2 | level-designer |
| ST-094A | Bullet patterns + 512/128 budget + spatial hash | 4d | 3.3, ADR-011 | engine-programmer |
| ST-095A | Cloud Serpent 3 phases + 45 s/phase + global 135 s | 3d | 3.4 | ai-programmer |
| ST-096A | Scoring v2: graze, kills, extends, bonuses | 2d | 3.5 | gameplay-programmer |
| ST-097A | Bombs + deathbomb + miss/respawn/power loss (no graze reward) | 2d | 3.1/3.5 | gameplay-programmer |
| ST-098A | Practice + ghost save/load/playback (input resuelto) | 3d | 7, ADR-012 | engine-programmer |
| ST-099A | Input táctil: drag/focus/bomb/pause + arbitration | 2d | 5.3 | ui-programmer |
| ST-100A | Art Stage 1: Type-A, enemies, mid-boss, boss, BG | 3d | 6.1 | technical-artist |
| ST-101A | Audio cues: shot, death, graze, bomb, extend, warning | 1d | 4.4 | sound-designer |
| ST-102A | HUD, title, practice, ranking, pause | 2d | 5.1/5.2 | ui-programmer |
| ST-103A | QA + balance: seeds, boss, deathbomb, perf, ghost | 3d | ACs | qa-lead |

**Total:** 34 dev-days.

> Story files created 2026-12-12 in `production/stories/`: `ST-091A-vertical-shmup-stage-flow.md` … `ST-103A-vertical-shmup-qa-balance.md`. **ST-094A is BLOCKED** pending ADR-011 acceptance; **ST-098A is BLOCKED** pending ADR-012 formal acceptance. Slice scope/evidence rules: `production/vertical-slice-scope.md`.

> El estimado es mayor que el header original de EP-009 (25d) porque EP-009
> sumaba 46d en sus historias. 34d es el slice real; 1.x está en EP-009B.

---

## Acceptance Criteria

| AC | Criterio | Evidencia |
|---|---|---|
| AC-01 | 512 enemigas + 128 jugador a 60 fps | `M5-perf.md` |
| AC-02 | 10 seeds × Stage 1 reproducen hashes | `stage1-10-seeds.json` |
| AC-03 | Graze frame-perfect | `VerticalShmupGraze.test.ts` |
| AC-04 | Boss Stage 1 no-miss | `PT-vshmup-boss.md` |
| AC-05 | Scoring v2 modelo B | `VerticalShmupScoringV2.test.ts` |
| AC-06 | Co-op | **N/A v1.0 — EP-009B** |
| AC-07 | Practice ghost | `VerticalShmupGhost.test.ts` |
| AC-08 | Canvas/Skia parity | `M5-renderer-parity.md` |
| AC-09R | No frameskip + LOD | `M5-lod-soak.md` |
| AC-10 | CI gates | `M6.md` |

---

## Dependencies

| Requiere | Epic/ADR |
|---|---|
| ECS, determinismo, snapshots | EP-001, ADR-001/004 |
| Renderer dual + batch draw | EP-002, ADR-002 |
| Input contract + touch | EP-010, ADR-010 |
| Combat, PowerUp, AI, Juice | EP-004 |
| Bullet budget | ADR-011 |
| Replay/ghost | ADR-012 |
| QA harness | EP-005 |

---

## Definition of Done

- [ ] Las 13 stories `DONE` con tests.
- [ ] ACs v1.0 verificados con evidencia.
- [ ] Stage 1 completable en iPhone 12 / Pixel 5.
- [ ] Boss no-miss por diseñador.
- [ ] 10 seeds full Stage 1 sin divergencia.
- [ ] 512+128 a 60 fps p95; soak 10 min sin leaks.
- [ ] Ghost guarda/carga/reproduce; versión incompatible se rechaza.
- [ ] Ranking local con continues marcados.
- [ ] `test:ci` + `check:agent-guardrails` verdes.
- [ ] `/code-review` y `/architecture-review` PASS.
- [ ] Documentación: `src/games/vertical-shmup/README.md` + pattern authoring.

---

## Risks

| Riesgo | Mitigación |
|---|---|
| 512 balas no llegan a 60 fps | ADR-011 + LOD + batch draw; medir en M2, no en M5 |
| Deathbomb se siente gratis | Desactivar graze bomb rewards; playtest M4 |
| Patrones de boss demasiado largos | 45 s/fase; global `fases × 45 s` (Stage 1: 135 s); telemetría |
| Ghost desincronizado | Ghost visual + replay separado (ADR-012) |
| Scope creep a 1.x | Scope matrix firmada; gate M6 |

---

*Este epic reemplaza a EP-009 para v1.0. Cualquier historia de stages 2–5, Type-B/C,
co-op o FM pertenece a EP-009B.*
