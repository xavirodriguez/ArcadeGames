# Epic: EP-009B — Vertical Shmup 1.x Content

> **Status:** DEFERRED / PLANNING
> **Priority:** P2 (post-v1.0)
> **Estimated:** 54 dev-days (rough order of magnitude)
> **Target:** 1.x, después del gate M6 de EP-009A
> **Owner:** gameplay-programmer + engine-programmer + level-designer
> **Created:** 2026-12-04
> **Nota:** no se implementa nada de este epic antes de cerrar EP-009A/M6.

---

## Goal

Completar el juego de 5 stages con 3 naves, co-op local/red, audio FM y rankings
online, manteniendo el contrato determinista y el scoring v2.

---

## Scope

| Área | Contenido | Estimate |
|---|---|---:|
| Stages 2–5 | Waves, mid-bosses, 4 bosses, backgrounds; boss timeout `fases × 45 s` (Stage 5: 270 s) | 12d |
| Type-B / Type-C | Stats, options, bombs, unlocks | 5d |
| Co-op local | Cámara, revive, bombas compartidas | 4d |
| Co-op red | Rollback, autoridad, resync | 8d |
| FM/YM2612 + música | 5 stage + 5 boss tracks | 5d |
| Rankings online | Submit, validación, ghosts | 4d |
| Arte 1.x | 2 naves, bosses, enemigos, BGs | 8d |
| QA/balance 1.x | 5 stages, co-op, soak | 8d |

**Total:** ~54 dev-days (no incluye localización ni marketing).

---

## Stories (indicativas)

| ID | Título | Estimate |
|---|---|---:|
| ST-201 | Stage 2–5 wave data + 4 mid-bosses | 6d |
| ST-202 | 4 bosses (3–6 fases) + pattern library | 6d |
| ST-203 | Type-B/C + unlocks + ship select | 5d |
| ST-204 | Co-op local: cámara, revive, bombas | 4d |
| ST-205 | Co-op red: rollback y resync | 8d |
| ST-206 | FM/YM2612 + 10 tracks | 5d |
| ST-207 | Rankings online + ghost validation | 4d |
| ST-208 | Arte 1.x | 8d |
| ST-209 | QA/balance 1.x + soak | 8d |

---

## Acceptance Criteria (1.x)

- AC-02: 10 seeds × 5 stages.
- AC-04: 5 bosses no-miss.
- AC-06: co-op local + red 30 min soak, 0 desyncs.
- AC-07: práctica por stage/boss.
- AC-09: soak extendido.
- Rankings online con anti-cheat básico.

---

## Dependencies

- EP-009A completo y estable.
- ADR-003 (rollback) y ADR-005 (audio FM) aprobados para el uso real.
- Server authoritative para co-op/rankings.
- Presupuesto de arte y QA confirmado.

---

## Definition of Done

- [ ] 5 stages jugables y completables.
- [ ] 3 naves desbloqueables.
- [ ] Co-op local/red estable.
- [ ] FM/música integrados.
- [ ] Rankings online con validación.
- [ ] Todos los ACs 1.x verificados.
- [ ] Sin regresiones en Stage 1.

---

## Notes

- Este epic **no** está comprometido en calendario; se activa tras M6.
- Cualquier recorte de 1.x se decide con scope matrix, no por slip de v1.0.
- El patrón de gates por stage aplica: cada stage tiene su propio gate de
  contenido, determinismo y perf.
- El techo de boss de 1.x no es fijo: `fases × 45 s` (Stage 5, 6 fases = 270 s).
  No se aplica un cap fijo de 150 s a Stage 5.
