# M0 — Borrador de Waiver Técnico (No atribuible a Vertical Shmup)

**Proyecto:** ArcadeKernel / Vertical Shmup
**Fecha:** 2026-12-05
**Estado:** BORRADOR — requiere firma del Technical Director
**Relacionado con:** M0-APPROVAL.md, M0-CHECKLIST.md, CI-BASELINE-2026-12-05.md

> **Actualización (2026-12-05, sesión Engine/color-literals):** W-002 queda
> **CERRADO — no requiere waiver** (`check:color-literals` PASS, 432/456).
> W-001 se actualiza con la medición vigente (1527 vs 1518, +9 preexistente).
> El ratchet sigue rojo por deuda preexistente (BUG-002).

---

## Propósito

Documentar excepciones formales para checks de guardrail/CI que fallan por deuda **no atribuible al Vertical Shmup v1.0**, permitiendo evaluar M0 con evidencia sin esconder regresiones reales del slice.

**Regla:** no se acepta waiver para regresiones de determinismo, rollback, pool/reclaim, o funcionalidad esencial del vshmup (spawn, colisión, scoring, replay).

---

## Waiver W-001 — Duplication baseline (no vshmup)

| Campo | Valor |
|---|---|
| ID | W-001 |
| Check | `pnpm run check:duplication` |
| Estado | FAIL (sobre baseline) |
| Medición vigente | Duplicadas: 1527 (0.99%) vs baseline 1518 (+9). Clones totales: 191. |
| Causa conocida | Clones en sound design packs (`design/pack.ts` ↔ `design/racingPack.ts`), `asteroids/mods/iceberg/IcebergBackground.ts`, `centipede/EntityFactory.ts`, renderer procedural compartido. Ninguno en `src/games/vertical-shmup/` ni en los archivos tocados por la remediación de color-literals. |
| Impacto sobre vshmup | Ninguno directo. No modifica lógica, render, input ni determinismo del vertical shmup. |
| Riesgo aceptado | Bajo para M0 vshmup. Deuda de mantenibilidad en otros módulos. |
| Responsable | Dueños de galaxian/geometrywars/space-invaders/shared/asteroids/centipede (asignar). |
| Fecha de vencimiento | 2026-12-16 (propuesto) |
| Firma Technical Director | PENDIENTE |

**Evidencia:** salida `check:duplication` del 2026-12-05; `git stash -u` no elimina el delta (deuda de HEAD).

---

## Waiver W-002 — Color literals (CERRADO)

| Campo | Valor |
|---|---|
| ID | W-002 |
| Check | `pnpm run check:color-literals` |
| Estado | ✅ **RESUELTO — no requiere waiver** |
| Medición vigente | `Color literals: 432 (baseline 456)`, `Files above baseline occurrence count: 0` |
| Acción aplicada | Literales movidos a `src/theme/hudTokens.ts`, `src/theme/overlayTokens.ts`, tokens existentes de `src/theme/colors.ts` y `RENDERER_COLOR_TOKENS` en `packages/core/src/theme/VisualTheme.ts`. **Baseline y allowlist sin cambios.** |
| Cobertura | HUD genéricos, overlays, `GameHudTop`, shells de app (arkanoid/space-invaders/asteroids), HUDs de juego (arkanoid/frogger/space-invaders/tower-defense) y renderers Canvas/Skia. |
| Delta visual | Sólo en SpaceInvaders HUD por mapeo semántico (decisión del usuario): `#FF4444→#FF315B`, `#CC00FF→#FF00FF`. Semántica de eventos y tipos de kamikaze preservada. |
| Firma Technical Director | NO REQUERIDA (check verde) |

**Evidencia:** `pnpm run check:color-literals` (2026-12-05) + suites space-invaders 21/21, frogger/arkanoid/tower-defense 31/31, renderer-canvas 4/4, `typecheck:core` PASS. Detalle en `production/qa/evidence/CI-BASELINE-2026-12-05.md` §6.

---

## Waiver W-003 — Archivos ajenos no-vshmup en working tree (si aplica)

| Campo | Valor |
|---|---|
| ID | W-003 |
| Check | Guardrails/CI afectados por cambios ajenos |
| Estado | CONDICIONAL |
| Causa conocida | El working tree puede contener cambios ajenos a vshmup (`.devinignore`, otros módulos) que no deben incluirse en el gate M0. |
| Impacto sobre vshmup | Ninguno si se excluyen del commit/gate. |
| Riesgo aceptado | Bajo, siempre que el gate se evalúe sobre commits verificados. |
| Responsable | Release/QA Lead |
| Fecha de vencimiento | Al momento de cortar release/gate M0 |
| Firma Technical Director | PENDIENTE |

---

## Checks que NO requieren waiver

| Check | Estado | Nota |
|---|---|---|
| `check:color-literals` | ✅ PASS | 432/456, 0 archivos por encima (W-002 cerrado) |
| `check:game-patterns` | ✅ PASS | Verificado aislado |
| `story:lint` | ✅ PASS | Verificado aislado |
| `docs:check` | ✅ PASS | Baselines TECHNICAL_DEBT_RATCHETS actualizados |
| `check:core-boundaries` | ✅ PASS | |
| `check:gameplay-kit-boundaries` | ✅ PASS | |
| `check:network-boundaries` | ✅ PASS | |
| `check:input-contract` | ✅ PASS | |
| Vertical shmup suite | ✅ PASS | 18 suites / 99 tests |

## Checks que SÍ siguen fallando (preexistentes en HEAD)

| Check | Estado | Seguimiento |
|---|---|---|
| `check:ratchet` | ❌ FAIL | BUG-002: `scripts/outrun-calibration.ts` (+3) y `src/app/asteroids/index.tsx` (+3; HEAD ya tenía 3 `as any`, el diff no añade) |
| `check:duplication` | ❌ FAIL | W-001 (+9 preexistente) |
| `test:ci` | ❌ FAIL | BUG-003: CombatRollbackResimulation, AsteroidsGameplay cooldown, HitRunBackdropDepth (mismas fallas en HEAD limpio vía stash) |
| `typecheck:app` | ❌ FAIL | Errores preexistentes en outrun (3 archivos) y typing de `useAnimatedStyle` en `GameHudTop` |

---

## Decisión solicitada al Technical Director

- [ ] Aprobar W-001 (duplication, no vshmup) con fecha de vencimiento.
- [x] ~~Aprobar W-002~~ **CERRADO: check:color-literals PASS, no requiere waiver.**
- [ ] Aprobar W-003 (condicional).
- [ ] Rechazar waiver y exigir fix antes de M0.

**Nota:** incluso con W-001 aprobado, M0 sigue bloqueado por M0-01..M0-07 (firmas), M0-11 (RandomService en dispositivo) y la deuda preexistente de ratchet/test:ci (BUG-002/BUG-003). Los waivers no sustituyen firmas ni verificación de determinismo en dispositivo.
