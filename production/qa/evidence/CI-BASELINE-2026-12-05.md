# CI Baseline Evidence — 2026-12-05

**Proyecto:** ArcadeKernel / Vertical Shmup
**Fecha:** 2026-12-05
**QA Lead:** (pendiente de firma)
**Propósito:** Evidencia verificable del estado de CI para el informe de cierre M0.

> **Actualización (2026-12-05, sesión Engine/color-literals):** se re-midieron
> `test:ci` y los guardrails tras la remediación de `check:color-literals`.
> Las fallas restantes fueron verificadas como **preexistentes en HEAD** con
> `git stash -u` (misma falla sin los cambios de la sesión). El detalle de la
> remediación de color-literals está en la sección 6.

---

## 1. test:ci

**Comando:** `pnpm run test:ci`
**Exit code:** 1
**Duración:** ~246 s
**Suites:** 3 failed / 512 passed / 515 total
**Tests:** 3 failed / 2850 passed / 2853 total
**Snapshots:** 5 passed / 5 total

### Suites fallando (verificadas preexistentes en HEAD)

| Suite | Test | Estado | Verificación de preexistencia |
|---|---|---|---|
| `packages/core/tests/CombatRollbackResimulation.test.ts` | `Case 2 & 4: rollback before death -> deterministic final state unchanged & normal hash == resimulated hash` (hash `c1362cfd` vs `7bd1209b`) | Fallando | Falla igual con `git stash -u` (HEAD limpio) |
| `src/games/asteroids/__tests__/AsteroidsGameplay.test.ts` | `should allow shooting multiple times with appropriate cooldown` (`0.2` vs `> 0.2`) | Fallando | Falla igual con `git stash -u` (HEAD limpio) |
| `src/games/hitandrun/rendering/__tests__/HitRunBackdropDepth.test.ts` | `screen-space backdrops no longer receive or draw the walkable band` | Fallando | Falla igual con `git stash -u` (HEAD limpio) |

> Nota: en la medición anterior figuraban también `TTLSystemPool`,
> `utilsAndNetwork` y `ComponentRoundTripAudit`. Esas suites **ahora pasan**;
> el delta corresponde a cambios ya presentes en HEAD, no a la remediación de
> color-literals (que sólo movió valores de color a módulos de tema).

### Cambios aplicados por QA en la sesión previa (no gameplay vshmup)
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

### Ratchet (fallando, preexistente)

Salida AST del ratchet (no coincide con `grep` textual; el script cuenta nodos):

- `scripts/outrun-calibration.ts`: `as any=3` (baseline 0, +3) — archivo **no modificado** por esta sesión.
- `src/app/asteroids/index.tsx`: `as any=4` (baseline 1, +3) — el archivo ya tenía 3 `as any` en HEAD; el diff de la sesión **no añade ninguno**.

### Checks ejecutados aislados (post-fallo del ratchet)

| Check | Estado |
|---|---|
| `check:duplication` | ❌ 1527 vs baseline 1518 (+9) — clones en sound packs, `IcebergBackground`, `centipede/EntityFactory`; **ningún clon en archivos tocados** |
| `check:color-literals` | ✅ **PASS** — 432 (baseline 456), 0 archivos por encima |
| `check:game-patterns` | ✅ PASS |
| `story:lint` | ✅ PASS |

---

## 3. docs:check

**Estado:** PASS (re-verificado 2026-12-05 tras la remediación).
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

## 6. Remediación check:color-literals (2026-12-05)

**Resultado:** ✅ PASS — `Color literals: 432 (baseline 456)`, `Files above baseline occurrence count: 0`.

**Alcance real:** el snapshot inicial de 515 literales era anterior al checkout de
la sesión. El estado estable de HEAD tenía 549 literales / 117 ubicaciones nuevas
en 12 archivos (HUD top, overlays, shell de asteroids, HUDs de juego, renderer
Canvas/Skia y componentes raíz). Se añadió un lote adicional para esa deuda
preexistente; **baseline y allowlist no se modificaron**.

**Nuevos módulos de tema (capa permitida):**
- `src/theme/hudTokens.ts` — `HudDesignTokens`/`DEFAULT_HUD_TOKENS` (fuente única), superficies, acentos y tiers de combo.
- `src/theme/overlayTokens.ts` — scrims/paneles/acentos de overlays.
- `packages/core/src/theme/VisualTheme.ts` — `RENDERER_COLOR_TOKENS` (clear + perf HUD).

**SpaceInvaders HUD:** mapeo semántico a `semanticColors`/`colors` (decisión del
usuario, sin allowlist). Deltas visuales aceptados: `#FF4444→#FF315B` y
`#CC00FF→#FF00FF`.

**Verificación targeted:** suites space-invaders 21/21, frogger+arkanoid+tower-defense
31/31, renderer-canvas 4/4, `typecheck:core` PASS.

**typecheck:app:** falla sólo por errores preexistentes (`scripts/outrun-calibration.ts`,
`src/app/outrun/useOutrunHaptics.ts`, `src/games/outrun/__tests__/RacerInputSystem.test.ts`
y el typing de `useAnimatedStyle` en `GameHudTop.tsx`, reproducido con el literal original).

---

## Resumen para informe de cierre M0

| Check | Estado | Exit code |
|---|---|---|
| test:ci | ❌ Fallando (3 fallas preexistentes en HEAD) | 1 |
| check:agent-guardrails | ❌ Fallando (ratchet + duplication preexistentes) | 1 |
| check:color-literals | ✅ PASS (432/456) | 0 |
| check:game-patterns | ✅ PASS | 0 |
| story:lint | ✅ PASS | 0 |
| docs:check | ✅ PASS | 0 |
| RandomService (headless) | ✅ PASS | — |
| RandomService (dispositivo) | ❌ Pendiente | — |
| Suites shmup | ✅ PASS (baseline) | 0 |

**Conclusión:** color-literals queda **cerrado sin waiver**. CI baseline sigue
roja por deuda preexistente en HEAD (ratchet BUG-002, test:ci BUG-003, duplication
W-001); M0 permanece en CONCERNS hasta que esos ítems se resuelvan o reciban
waiver formal.
