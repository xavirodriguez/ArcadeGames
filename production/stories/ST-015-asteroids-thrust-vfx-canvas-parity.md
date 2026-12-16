# ST-015: Asteroids thrust VFX visibility parity (Canvas vs Skia)

> **Epic:** EP-005 (Game: Asteroids) / EP-002 (Dual Renderer)
> **Status:** PLANNING (created 2026-12-16 from PT-001 action items; scope audited against current code)
> **Type:** Presentation / Polish
> **Priority:** P2
> **Estimate:** 2 days
> **Assignee:** technical-artist
> **Reviewer:** technical-director
> **Sprint:** backlog
> **Created:** 2026-12-16

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | PT-001 §Concerns: "Thrust particle VFX too subtle — Low visibility on web (Canvas)"; action item ST-015 (owner technical-artist) |
| **ADR Refs** | Dual-renderer parity (EP-002); operating-contract rule: presentation-only effects must never enter the authoritative snapshot/hash |
| **GDD Coverage** | Asteroids (EP-005), presentational juice |
| **Epic** | EP-005 |

---

## Current State (audited 2026-12-16)

- PT-001 (2026-12-08, pre-fix build) flagged thrust feedback as too subtle specifically on **web/Canvas**.
- No dedicated thrust particle system exists under `packages/games/src/asteroids/systems/` (grep `thrust.*particle|exhaust` = 0 hits); thrust visuals come from ship rendering (flame/sprite drawers in both backends) and juice events. Baseline visibility per backend is **unmeasured** — that measurement is AC-01, before any tuning.

## Acceptance Criteria

| AC | Criterion | Verification / evidence file |
|----|-----------|------------------------------|
| AC-01 | Baseline audit: thrust visuals captured on both backends (Canvas web + Skia native/simulator) at matched ship state; deficit (if any) characterized (particle count, contrast, size) | Screenshots/clips in `production/qa/evidence/ST-015/` |
| AC-02 | Thrust is clearly perceptible on Canvas at normal zoom on web, at parity with Skia | Post-change captures both backends + technical-artist sign-off |
| AC-03 | Effect stays presentation-only: no authoritative entities/components added; snapshot hash unchanged by the effect | BUG-001 determinism suites green (`AsteroidsRollbackDeterminism`, `determinism-rollback`) |
| AC-04 | No perf regression: effect uses pooled particles/shared juice paths (no per-frame allocation in hot path) | bench smoke (`bench:asteroids:smoke` or equivalent) recorded |

## Technical Specification

1. Audit first (AC-01): locate thrust rendering in both drawers (`renderer-canvas` ship drawer vs `renderer-skia`), capture matched-state frames.
2. Tune the Canvas side only where the deficit is measured (particle count, alpha/contrast, flame scale); keep Skia as reference unless it also fails AC-02.
3. Respect the established guard pattern for cosmetic spawns (`AsteroidInputSystem` muzzle-flash guard: never emit presentation entities during `isReSimulating`, headless, or networked authoritative ticks).
4. Re-run AC-03 suites; record captures.

### Fuera de alcance

- New juice systems or ship redesign; audio (ST-016); hit-stop/shake (ST-017).
- Gameplay physics of thrust (movement feel tuning is a separate concern; cf. orphaned PT-001 "ST-008 joystick spring" item, which maps to no existing story file).

## Test Evidence Path
`production/qa/evidence/ST-015/` (baseline vs post-change captures both backends, bench result)

## Definition of Done

- [ ] AC-01…AC-04 verified with evidence in `production/qa/evidence/ST-015/`
- [ ] Determinism suites green (presentation-only invariant)

## Out of Scope / Dependencies

- Independent of ST-016/ST-017. Depends only on a compilable HEAD (suites importing `AsteroidsGame` currently blocked by unrelated TS2345 in `DialogueSystem.ts` — see BUG-006 note).

## Notes

> PT-001's suggested fix ("increase particle count/contrast for Canvas") is treated as a hypothesis to confirm in AC-01, not as the spec. If the audit shows parity already, this story closes as verification-only with the captures as evidence.
