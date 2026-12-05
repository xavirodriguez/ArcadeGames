# CI Baseline Evidence — 2026-12-05

**Proyecto:** Tiny Aster / Vertical Shmup
**Fecha:** 2026-12-05
**QA Lead:** (pendiente de firma)
**Propósito:** Evidencia verificable del estado de CI para el informe de cierre M0.

---

## 1. test:ci

**Comando:** `pnpm run test:ci`
**Exit code:** 1
**Duración:** ~253 s
**Suites:** 5 failed / 509 passed / 514 total
**Tests:** 8 failed / 2838 passed / 2846 total
**Snapshots:** 5 passed / 5 total

### Suites fallando

| Suite | Test | Estado | Atribuible a M0 |
|---|---|---|---|
| `packages/core/tests/TTLSystemPool.test.ts` | `throws on double release in development` | Fallando | No (preexistente, no tocado) |
| `src/games/hitandrun/rendering/__tests__/HitRunBackdropDepth.test.ts` | `screen-space backdrops no longer receive or draw the walkable band` | Fallando | No (preexistente, no tocado) |
| `packages/core/tests/CombatRollbackResimulation.test.ts` | `Case 2 & 4: rollback before death -> deterministic final state unchanged & normal hash == resimulated hash` | Fallando (hash `641159da` vs `6d8eb914`) | A confirmar (no tocado por mis cambios) |
| `packages/core/tests/utilsAndNetwork.test.ts` | `ComponentSetPool > should acquire and release component sets` (`onReclaim` undefined) | Fallando | A confirmar (no tocado por mis cambios) |
| `packages/core/src/snapshots/__tests__/ComponentRoundTripAudit.test.ts` | `Reclaimable / filled-optionals / JSON should preserve all source fields` | Fallando (test `.failing` ahora pasa) | A confirmar (no tocado por mis cambios) |

### Cambios aplicados por QA (no gameplay vshmup)
- `packages/core/src/renderer/shared/SpriteUtils.ts`: eliminado cast `as any` (BUG-002).
- `scripts/asteroids-harness/__tests__/bots.test.ts`: eliminado cast `as unknown` (BUG-002).
- `packages/renderer-canvas/src/__tests__/CanvasRendererDrawerContract.test.ts`: alineadas expectativas de radio (5→6) y aserción de errores inválidos (BUG-003).
- `src/games/shared/jest.config.cjs`: mockeado `react-native-safe-area-context` y `expo-screen-orientation` (BUG-003).
- Mocks reubicados a `src/games/shared/jest-mocks/` (fuera de `__tests__`).

### Verificación targeted (post-fix)
- `pnpm exec jest packages/renderer-canvas/src/__tests__/CanvasRendererDrawerContract.test.ts --runInBand` → PASS (4/4)
- `pnpm exec jest src/games/shared/__tests__/CampaignScreen.test.ts --runInBand` → PASS (8/8)
- `pnpm exec tsx --test scripts/asteroids-harness/__tests__/bots.test.ts` → PASS (5/5)

---

## 2. check:agent-guardrails

**Comando:** `pnpm run check:agent-guardrails`
**Exit code:** 1
**Fallo en:** `check:ratchet` (bloquea el resto por `&&`)

### Checks que pasaron (antes del fallo)
- `check:core-boundaries` ✅
- `check:gameplay-kit-boundaries` ✅
- `check:network-boundaries` ✅
- `check:input-contract` ✅

### Ratchet (fallando)
- `scripts/outrun-calibration.ts`: `as any=3` (baseline 0, +3)
- `src/app/asteroids/index.tsx`: `as any=4` (baseline 1, +3)

### Checks no ejecutados (bloqueados por `&&`)
- `check:duplication`
- `check:color-literals`
- `check:game-patterns`
- `story:lint`

---

## 3. docs:check

**Estado:** PASS (2026-12-05).
**Comando:** `pnpm run docs:check` → exit 0.
**Corrección BUG-004:** 9 baselines stale actualizados en `docs/TECHNICAL_DEBT_RATCHETS.md` (7 typecast + 2 duplication).

---

## 4. RandomService

- Headless: PASS (confirmado en corridas anteriores).
- Dispositivo real: **Pendiente de verificación.**

---

## 5. Suites específicas del Vertical Shmup

**Comando:** `pnpm exec jest src/games/vertical-shmup --runInBand`
**Resultado (baseline previa):** PASS — 18 suites / 99 tests.
**No re-ejecutado en esta corrida** (no se modificó código vshmup).

---

## Resumen para informe de cierre M0

| Check | Estado | Exit code |
|---|---|---|
| test:ci | ❌ Fallando | 1 |
| check:agent-guardrails | ❌ Fallando (ratchet) | 1 |
| docs:check | ✅ PASS | 0 |
| RandomService (headless) | ✅ PASS | — |
| RandomService (dispositivo) | ❌ Pendiente | — |
| Suites shmup | ✅ PASS (baseline) | 0 |

**Conclusión:** CI baseline no está verde. M0 permanece en CONCERNS hasta que los fallos se resuelvan o reciban waiver formal.
