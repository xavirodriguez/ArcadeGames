# M0-APPROVAL — Vertical Shmup v1.0 Vertical Slice

**Proyecto:** ArcadeKernel / Vertical Shmup
**Fecha de emisión:** 2026-12-05
**QA Lead:** Xavi (firmado 2026-12-05)
**Estado M0:** CONCERNS

---

## 1. Propósito

Este documento consolida todas las decisiones de alcance, diseño, scoring, economía y arquitectura tomadas durante M0 para el Vertical Slice v1.0 del Vertical Shmup. No reabre diseño; registra aceptación explícita por parte de los roles responsables.

**Criterio de PASS:** todas las secciones 2–7 firmadas por los roles indicados. Sin firmas, M0 permanece en CONCERNS y M1 bloqueado.

---

## 2. Alcance v1.0 (Scope Matrix)

### Incluido en v1.0

| Área | Decisión |
|---|---|
| Contenido | Stage 1 + mid-boss + boss (3 fases) |
| Nave | Type-A únicamente |
| Power | L1–L4 (thresholds L2=8, L3=24, L4=38) |
| Controles | Focus, options (max 2), deathbomb |
| Scoring | Modelo B provisional |
| Graze | Sin recompensa de bombas por graze |
| Boss | 45 s por fase; Stage 1 = 135 s total; HP 900–1.200 |
| Bombas | Máximo 3; +1 al capturar boss; `max(b,2)` al miss |
| Replay/Ghost | Input resuelto (teclado + touch + gamepad, post-arbitraje, pre-`world.step()`) |
| Practice | Solo Stage 1 / boss |
| Ranking | Local únicamente |

### Excluido de v1.0 (deferido a 1.x)

| Área | Motivo |
|---|---|
| Stages 2–5 | Scope de v1.0 es slice vertical |
| Type-B / Type-C | Solo Type-A en v1.0 |
| Co-op | Fuera de scope |
| Full Motion (FM) | Fuera de scope |
| Rankings online | Solo local en v1.0 |
| Editor de niveles | Fuera de scope |

**Firma Scope Matrix:**

| Rol | Nombre | Fecha | Firma |
|---|---|---|---|
| Game Designer | | | |
| Producer | | | |

---

## 3. Scoring v2 (Modelo B)

Modelo provisional. Runs de referencia:

| Perfil | Score |
|---|---|
| Conservadora | 475.930 |
| Media | 800.000 |
| Experta | 1.216.150 (con overflow de power experta: 1.218.150) |

**Firma Scoring:**

| Rol | Nombre | Fecha | Firma |
|---|---|---|---|
| Game Designer | | | |
| Economy Designer | | | |

---

## 4. Economía

### Power
- Composición por Stage 1: 36–40 unidades (carriers autorados, sin drop aleatorio del 15%).
- Composición recomendada: 7 P grandes + 1–5 P pequeños (8–12 carriers total).
- Thresholds: L2=8, L3=24, L4=38.
- **L4=38 es derivado de 36–40 y queda pendiente de firma del game-designer** (decisión 1).

### Bombas
- Sin recompensa por graze.
- +1 bomba al capturar boss (tope 3).
- Recuperación al miss: `max(b, 2)` (decisión 3).
- **Pendiente de confirmación formal** (decisiones 2 y 3).

### Vidas y transiciones
- Transiciones al morir según GDD v1.1.

**Firma Economía:**

| Rol | Nombre | Fecha | Firma |
|---|---|---|---|
| Game Designer | | | |
| Economy Designer | | | |

---

## 5. Decisiones pendientes de formalización

Las siguientes 4 decisiones fueron tomadas durante M0 pero **no están formalmente aprobadas**. Deben firmarse antes de marcar M0 como PASS.

| # | Decisión | Valor actual | Estado | Firma requerida |
|---|---|---|---|---|
| 1 | Threshold L4 de power | 38 (derivado de 36–40) | Pendiente | Game Designer |
| 2 | +1 bomba por capturar boss | Activo | Pendiente | Game Designer |
| 3 | Recuperación de bombas al miss | `max(b, 2)` | Pendiente | Game Designer |
| 4 | Scoring modelo B definitivo | Provisional → definitivo | Pendiente | Game Designer + Economy Designer |

**No se marcará M0 como PASS mientras estas decisiones estén pendientes.**

---

## 6. Arquitectura (ADRs)

### ADR-011 — Shmup Bullet Budget
- Cap: 512 bullets globales / 128 por emisor.
- Rechazo determinista (no silencioso).
- Archivo: `docs/architecture/ADR-011-shmup-bullet-budget.md`

### ADR-012 — Shmup Replay/Ghost
- Replay versionado con input resuelto.
- Ghost local.
- Archivo: `docs/architecture/ADR-012-shmup-replay-ghost.md`

**Firma ADRs:**

| Rol | Nombre | Fecha | Firma |
|---|---|---|---|
| Technical Director | | | |
| Lead Programmer | | | |

---

## 7. Acceptance Criteria (AC Mapping)

Mapa AC → milestone → evidencia en `production/qa/vshmup-v1-acceptance.md`.

**Firma AC Mapping:**

| Rol | Nombre | Fecha | Firma |
|---|---|---|---|
| QA Lead | | | |
| Game Designer | | | |

---

## 8. Test Plan

Plan de pruebas en `production/qa/test-plans/vshmup-v1.md`.

**Firma Test Plan:**

| Rol | Nombre | Fecha | Firma |
|---|---|---|---|
| QA Lead | | | |
| Lead Programmer | | | |

---

## 9. Baseline de calidad CI

### test:ci (última corrida: 2026-12-05, post-remediación color-literals)
- **Exit 1** — 3 suites fallando / 512 pasando / 515 total.
- **Tests:** 3 fallando / 2850 pasando / 2853 total.
- Fallos (todos **verificados preexistentes en HEAD** con `git stash -u`):
  - `packages/core/tests/CombatRollbackResimulation.test.ts` — hash determinista distinto (`c1362cfd` vs `7bd1209b`). **No waivable** (determinismo/rollback).
  - `src/games/asteroids/__tests__/AsteroidsGameplay.test.ts` — `shootCooldownRemaining` 0.2 vs `> 0.2`.
  - `src/games/hitandrun/rendering/__tests__/HitRunBackdropDepth.test.ts` — backdrop no invoca `renderBackdrop`.
- `TTLSystemPool`, `utilsAndNetwork` y `ComponentRoundTripAudit` **ahora pasan**.

### check:agent-guardrails (última corrida: 2026-12-06)
- `check:ratchet` ✅ **PASS** — sin `as any` añadidos; baseline reducido (se eliminó la entrada de `src/app/asteroids/index.tsx`).
  - `scripts/outrun-calibration.ts`: parser tipado con guards, sin casts.
  - `src/app/asteroids/index.tsx`: eliminado el bloque muerto de `ContinueOverlay` (campos inexistentes en `GameStateComponent` de Asteroids) y el cast de `comboMultiplier`.
- Ejecutados aislados:
  - `check:duplication` ❌ 1527 vs baseline 1518 (+9 preexistente; 0 clones en archivos de color-literals).
  - `check:color-literals` ✅ **PASS** 432/456.
  - `check:game-patterns` ✅ y `story:lint` ✅.

### typecheck:app (última corrida: 2026-12-06)
- Los 4 archivos que fallaban ya tipan: `scripts/outrun-calibration.ts`, `src/app/outrun/useOutrunHaptics.ts`, `src/games/outrun/__tests__/RacerInputSystem.test.ts`, `src/components/ui/hud/GameHudTop.tsx`.
- Restan 12 errores de `SeededRandom` vs `RandomService` (`packages/core/src/random/`), trabajo en curso de M0-11.

### check:color-literals
- **PASS** (2026-12-05): `Color literals: 432 (baseline 456)`, `Files above baseline occurrence count: 0`.
- Baseline y allowlist **sin cambios**; W-002 cerrado (ver `M0-WAIVER-DRAFT-2026-12-05.md`).

### docs:check
- **PASS** (2026-12-05). 9 baselines stale corregidos en `docs/TECHNICAL_DEBT_RATCHETS.md` (7 typecast + 2 duplication). Verificado: `pnpm run docs:check` → exit 0.

### RandomService
- Headless: PASS.
- Dispositivo real: **pendiente de verificación**.

---

## 10. Waivers (excepciones formales)

*Vacío por ahora. Si algún fallo CI no puede resolverse antes del 2026-12-09, se documenta aquí con: ID, causa, impacto sobre vshmup, riesgo aceptado, responsable, fecha de vencimiento, firma del technical director.*

| ID | Causa | Impacto vshmup | Riesgo | Responsable | Vencimiento | Firma TD |
|---|---|---|---|---|---|---|
| (ninguno por ahora) | | | | | | |

---

## 11. Checklist de cierre M0 (M0-01..M0-11)

Ver `production/qa/gates/M0-CHECKLIST.md`.

---

## 12. Decisión final

| Decisión | Fecha | Firmado por |
|---|---|---|
| PASS / CONCERNS | | Technical Director |

**M0 no pasa a PASS hasta que todas las secciones 2–8 estén firmadas y la sección 9 esté verde o con waivers formales.**
