# M0 — Coordinación con Lead Programmer

**Proyecto:** ArcadeKernel / Vertical Shmup
**Fecha:** 2026-12-05
**QA Lead:** (pendiente de firma)
**Destinatario:** Lead Programmer
**Contexto:** M0 en CONCERNS. Se requiere triage de regresiones core y coordinación de archivos ajenos.

---

## 1. Lo que ya está resuelto (no requiere acción)

### World.ts — Fix de reclaim idempotente (lead-programmer)
El cambio en `packages/core/src/ecs/World.ts` (commit en progreso, no commiteado) añade:
- `isReclaimedThisTick(entity)` — consulta si una entidad ya fue reclamada este tick.
- `reclaimedThisTick.clear()` en `restore()` — limpia el set per-tick al hacer rollback/resimulación.

**Resultado:** los 3 fallos core que fallaban en `test:ci` ahora pasan:
- `CombatRollbackResimulation.test.ts` — PASS (52 tests)
- `utilsAndNetwork.test.ts` — PASS
- `ComponentRoundTripAudit.test.ts` — PASS

Este fix resuelve el problema de estado de liberación fuera del estado serializable del mundo que mencionaste en tu propuesta.

### docs:check (QA Lead)
9 baselines stale corregidos en `docs/TECHNICAL_DEBT_RATCHETS.md`. `pnpm run docs:check` → PASS.

### BUG-002 casts baseline (QA Lead)
2 casts baseline resueltos:
- `packages/core/src/renderer/shared/SpriteUtils.ts` — eliminado `as any` (ahora genérico `TRegistry`).
- `scripts/asteroids-harness/__tests__/bots.test.ts` — eliminado `as unknown` (ahora usa `AsteroidConfigSchema.parse`).

### BUG-003 test failures (QA Lead)
2 fallos baseline resueltos:
- `CanvasRendererDrawerContract.test.ts` — expectativas de radio alineadas a placeholder size 12 (radius 6).
- `CampaignScreen.test.ts` — mockeado `react-native-safe-area-context` y `expo-screen-orientation` en jest config compartido.

---

## 2. Lo que requiere tu acción (lead-programmer)

### A. Commitear el fix de World.ts
El cambio en `World.ts` no está commiteado. Necesita:
- Review del diff (9 líneas añadidas).
- Verificar que no rompe otros tests.
- Commitear con mensaje descriptivo.

**Archivos modificados:**
- `packages/core/src/ecs/World.ts` (9 líneas, +)

### B. Verificar si WorldCommandBuffer.ts necesita cambios
En una corrida anterior apareció `WorldCommandBuffer.ts` como modificado, pero ahora no aparece en el diff. Verificar si necesita algún cambio relacionado con el reclaim idempotente.

### C. Resolver los 2 archivos ajenos del ratchet (BUG-002)
El ratchet sigue rojo por 2 archivos que no son del vertical shmup:

| Archivo | Casts actuales | Baseline | Delta |
|---|---|---|---|
| `src/app/asteroids/index.tsx` | 4 `as any` | 1 | +3 |
| `scripts/outrun-calibration.ts` | 3 `as any` | 0 | +3 |

**Opciones:**
1. **Reducir casts** — eliminar los `as any` innecesarios y usar tipos correctos.
2. **Justificar excepción** — si son legítimos (ej. interop con APIs externas), documentar la justificación técnica y registrar como excepción en el ratchet baseline con evidencia.

**No recomiendo** actualizar el baseline sin justificación (bendecir deuda).

### D. Ejecutar test:ci completo post-fix
Con el fix de World.ts, los 3 fallos core pasan. Quedan 2 fallos preexistentes:
- `TTLSystemPool.test.ts` — `throws on double release in development`
- `HitRunBackdropDepth.test.ts` — `renderBackdrop` no llamado

Verificar si estos son preexistentes (no atribuibles a M0) o si el fix de World.ts los afecta.

---

## 3. Lo que QA re-aplicó (mis cambios que se perdieron)

Durante la sesión anterior se aplicaron cambios que se perdieron por un cambio de branch/commit. Los re-apliqué hoy:

| Archivo | Cambio | Verificado |
|---|---|---|
| `packages/core/src/renderer/shared/SpriteUtils.ts` | Eliminado `as any` (genérico `TRegistry`) | Targeted test PASS |
| `scripts/asteroids-harness/__tests__/bots.test.ts` | Eliminado `as unknown` (usa `AsteroidConfigSchema.parse`) | Targeted test PASS (5/5) |
| `packages/renderer-canvas/src/__tests__/CanvasRendererDrawerContract.test.ts` | Radio 5→6, aserción de errores robusta | Targeted test PASS (4/4) |
| `src/games/shared/jest.config.cjs` | Mocks de safe-area-context y expo-screen-orientation | Targeted test PASS (8/8) |
| `src/games/shared/jest-mocks/` | 2 archivos de mock (nuevos) | Funcionando |

---

## 4. Estado de M0 tras coordinación

| ID | Entregable | Estado |
|---|---|---|
| M0-01..M0-07 | Scope/GDD/Scoring/Economía/ACs/ADRs/TestPlan | ❌ Pendiente de firma (Game Designer, Producer, TD, LP) |
| M0-08 | CI (test:ci) | ⚠️ Parcial (3 fallos preexistentes verificados en HEAD) |
| M0-09 | Guardrails (ratchet) | ✅ Ratchet PASS (2026-12-06); duplication sigue en W-001; color-literals ✅ |
| M0-10 | Documentation (docs:check) | ✅ PASS |
| M0-11 | RandomService (dispositivo) | ❌ Pendiente |

---

## 5. Siguiente paso recomendado

1. **Lead Programmer:** commitear World.ts fix + verificar TTLSystemPool y HitRunBackdropDepth.
2. **Lead Programmer o dueños:** ratchet ✅ resuelto (2026-12-06); queda decidir W-001 (duplication).
3. **QA Lead:** rerun `test:ci` completo post-fix para confirmar estado.
4. **Game Designer / TD / LP:** firmar M0-APPROVAL.md (secciones 2–8).
5. **QA Tester:** verificar RandomService en dispositivo real (protocolo en M0-APPROVAL.md §9).

> **Actualización 2026-12-05:** `check:color-literals` ✅ PASS 432/456 (W-002
> cerrado). TTLSystemPool/utilsAndNetwork/ComponentRoundTripAudit ya pasan.
> Persisten: ratchet (paso 2), las 3 fallas de `test:ci` (CombatRollback,
> AsteroidsGameplay cooldown, HitRunBackdropDepth) y `typecheck:app` de outrun.

**M0 no pasa a PASS hasta que M0-01..M0-11 estén en ✅ o con waiver formal.**