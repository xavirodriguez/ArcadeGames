# QA Test Plan: `sprint-001-foundation`

**Date:** 2026-12-11  
**Sprint:** `sprint-001-foundation` (2026-12-03 → 2026-12-17)  
**Stories:** `ST-001`–`ST-009` (9 stories)  
**Prepared by:** `qa-lead` (`/team-qa` Phase 3)

---

## 1. Scope

Validate all 9 foundation stories in `production/sprints/sprint-001-foundation.md` (`ST-001`–`ST-009`), covering deterministic ECS core, fixed-timestep loop, deterministic RNG, snapshot/rollback, input contract, touch input components, module boundaries, type-safety ratchet, and duplication ratchet.

---

## 2. Story Classification Table

| Story | Type | Automated Required | Manual Required | Blocker? |
| :--- | :--- | :--- | :--- | :--- |
| **ST-001:** ECS Core (`World`, `Schedule`, `Systems`) | Logic | Yes | No | No |
| **ST-002:** Fixed Timestep `GameLoop` + `FrameScheduler` | Logic / Integration | Yes | Optional (frame pacing spot-check) | No |
| **ST-003:** Deterministic Random (`gameplay`/`render` split) | Logic | Yes | No | No |
| **ST-004:** Snapshot System + FNV-1a Hash | Logic / Integration | Yes | No | No |
| **ST-005:** Input Contract (`InputFrame` + `InputSerializer`) | Logic / Integration | Yes | No | No |
| **ST-006:** Touch Input Components (`TouchVirtualJoystick`, `TouchActionButton`, `TouchHoldButton`, `TouchDragZone`, `TouchTapZone`) | UI / Integration / Visual/Feel | Yes | **Yes** | **Soft Blocker** (requires device/manual walkthrough) |
| **ST-007:** Module Boundaries Linting Setup | Config/Data | Yes | No | No |
| **ST-008:** Type Safety Ratchet Baseline | Config/Data | Yes | No | No |
| **ST-009:** Duplication Ratchet Baseline (`jscpd`) | Config/Data | Yes | No | No |

---

## 3. Automated Test Requirements

| Story | Required Suites / Commands |
| :--- | :--- |
| **ST-001** | `packages/core/tests/ecs.test.ts`, `AddSystemContract.test.ts`, `generational_handles_and_versioning.test.ts`, `check:core-boundaries` |
| **ST-002** | `packages/core/tests/loop.test.ts`, `TemporalContract.test.ts`, `pnpm run test:determinism-scope` |
| **ST-003** | `SeededRandom.test.ts`, `determinism.test.ts`, `determinism-scope.test.ts` |
| **ST-004** | `snapshots.test.ts`, `BaseGameHash.test.ts`, `SnapshotRoundTrip.test.ts`, `RollbackSimulation.test.ts`, `determinism-rollback.test.ts`, `AsteroidsRollbackDeterminism.test.ts` |
| **ST-005** | `CanonicalInput.test.ts`, `serializeInput.test.ts`, `InputSerializer.test.ts`, `InputRingBuffer.test.ts`, `check:input-contract` |
| **ST-006** | `TouchControls.test.tsx`, `GestureControls.test.tsx`, `TouchInputState.test.ts` |
| **ST-007** | `pnpm run check:agent-guardrails` |
| **ST-008** | `pnpm run check:ratchet`, `pnpm run check:agent-guardrails` |
| **ST-009** | `pnpm run check:duplication`, `pnpm run check:agent-guardrails` |

---

## 4. Manual QA Scope

- **Session 1 (`ST-006` Mobile Touch & Feel):**
  - `TouchVirtualJoystick` (floating/anchored modes, deadzone filtering, direction-change haptics).
  - `TouchActionButton` (≥ 48px target, press begin/finalize haptics).
  - `TouchHoldButton` (continuous hold/thrust/charge).
  - `TouchDragZone` (paddle/pointer mapping & gesture isolation).
  - `TouchTapZone` (tap vs long-press).
  - Coexistence with keyboard/gamepad inputs without conflicts; ≥ 4/5 feel rating.
- **Session 2 (`ST-002` / `ST-006` / Combat Polish Regression):**
  - `prefers-reduced-motion` static fallback verification.
  - Native/web `FrameScheduler` frame pacing spot-check.
  - Combat rollback/hit-stop audio-visual spot-check.

---

## 5. Out of Scope

- **Canvas / Skia dual-renderer visual parity (`EP-002`)** — explicitly deferred out of `sprint-001-foundation`.
- **Platformer Onboarding Screen UI (`design/visual/onboarding-visual-design-spec.md`)** — covered by its own feature QA cycle after Phase 3 UI implementation.
- **Physical iOS device verification** — no iOS hardware available; iOS-specific safe-area/back-icon behavior marked `no verificado`.

---

## 6. Entry Criteria

- [x] Smoke check **PASS WITH WARNINGS** (`production/qa/smoke-2026-12-10.md`: 541/541 suites, 2,995/2,995 tests; `test:determinism-scope` 7/7).
- [x] Guardrails & CI green (`production/qa/polish-combat-2026-12-11.md`: `pnpm run check:agent-guardrails` PASS, `pnpm run ci` PASS).
- [x] No open P0/P1 bugs in `production/qa/bugs/`.

---

## 7. Exit Criteria

- [ ] All automated suites in §3 pass with 0 failures.
- [ ] Manual QA test cases for `ST-006` (and `ST-002` spot-check) executed and recorded (`PASS` or `FAIL` with formal bug report in `production/qa/bugs/`).
- [ ] Story statuses (`ST-001`–`ST-009`) and minor spec/AC drift reconciled.
- [ ] Formal QA Sign-off Report written by `qa-lead` in `production/qa/`.
