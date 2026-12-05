# M0 — Borrador de Waiver Técnico (No atribuible a Vertical Shmup)

**Proyecto:** Tiny Aster / Vertical Shmup
**Fecha:** 2026-12-05
**Estado:** BORRADOR — requiere firma del Technical Director
**Relacionado con:** M0-APPROVAL.md, M0-CHECKLIST.md, CI-BASELINE-2026-12-05.md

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
| Causa conocida | Clones reportados en galaxian/EntityPool, geometrywars/SpaceInvaders, shared procedural renderer, asteroids iceberg backdrop, centipede EntityFactory. Ninguno en `src/games/vertical-shmup/`. |
| Impacto sobre vshmup | Ninguno directo. No modifica lógica, render, input ni determinismo del vertical shmup. |
| Riesgo aceptado | Bajo para M0 vshmup. Deuda de mantenibilidad en otros módulos. |
| Responsable | Dueños de galaxian/geometrywars/space-invaders/shared/asteroids/centipede (asignar). |
| Fecha de vencimiento | 2026-12-16 (propuesto) |
| Firma Technical Director | PENDIENTE |

**Evidencia:** salida `check:duplication` del 2026-12-05 (ver CI-BASELINE / log local).

---

## Waiver W-002 — Color literals (no vshmup / UI ajena)

| Campo | Valor |
|---|---|
| ID | W-002 |
| Check | `pnpm run check:color-literals` |
| Estado | FAIL |
| Causa conocida | Literales nuevos en HUD/UI/theme: `GameThemeContext/Provider`, `HudCombo/IconButton/Notification/Progress`, `ArkanoidHud`, `FroggerHud`, `SpaceInvadersHud`, `TowerDefenseHud`, y 1 en `SpriteUtils.ts` / `SkiaAdapter.ts`. No hay cambios en `src/games/vertical-shmup/`. |
| Impacto sobre vshmup | Ninguno directo. No afecta simulación ni determinismo del vertical shmup. |
| Riesgo aceptado | Bajo para M0 vshmup. Riesgo de inconsistencia visual/tema en otros juegos/UI. |
| Responsable | UI/Theme owners + dueños de HUDs afectados (asignar). |
| Fecha de vencimiento | 2026-12-16 (propuesto) |
| Firma Technical Director | PENDIENTE |

**Evidencia:** salida `check:color-literals` del 2026-12-05.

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
| `test:ci` | ✅ PASS | 512 suites / 2813 tests (2026-12-05) |
| `docs:check` | ✅ PASS | Baselines TECHNICAL_DEBT_RATCHETS actualizados |
| `check:ratchet` | ✅ PASS | 4 typecasts reducidos vs baseline |
| `check:core-boundaries` | ✅ PASS | |
| `check:gameplay-kit-boundaries` | ✅ PASS | |
| `check:network-boundaries` | ✅ PASS | |
| `check:input-contract` | ✅ PASS | |
| `check:game-patterns` | ✅ PASS | Verificado aislado |
| `story:lint` | ✅ PASS | Verificado aislado |
| Vertical shmup suite | ✅ PASS | 18 suites / 99 tests |

---

## Decisión solicitada al Technical Director

- [ ] Aprobar W-001 (duplication, no vshmup) con fecha de vencimiento.
- [ ] Aprobar W-002 (color-literals, no vshmup) con fecha de vencimiento.
- [ ] Aprobar W-003 (condicional).
- [ ] Rechazar waiver y exigir fix antes de M0.

**Nota:** incluso con W-001/W-002 aprobados, M0 sigue bloqueado por M0-01..M0-07 (firmas) y M0-11 (RandomService en dispositivo). Los waivers no sustituyen firmas ni verificación de determinismo en dispositivo.
