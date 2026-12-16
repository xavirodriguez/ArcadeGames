# ST-017: Verify and tune hit-stop + screen shake on rock destruction (Asteroids)

> **Epic:** EP-005 (Game: Asteroids)
> **Status:** PLANNING (created 2026-12-16 from PT-001 action items; scope audited against current code)
> **Type:** Juice Verification / Tuning
> **Priority:** P2
> **Estimate:** 1–2 days
> **Assignee:** gameplay-programmer
> **Reviewer:** technical-director
> **Sprint:** backlog
> **Created:** 2026-12-16

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | PT-001 §Concerns: "No screen shake on asteroid destroy — Missing juice" (suggested: `GameplayFreeze` 4 ticks + shake); action item ST-017 (owner gameplay-programmer) |
| **ADR Refs** | ADR-001/ADR-003 (determinism/rollback: freeze state is snapshot-registered; shake is presentation-only); juice-consolidation ledger (`docs/agents/juice-consolidation-ledger.md`) |
| **GDD Coverage** | Asteroids (EP-005), game feel |
| **Epic** | EP-005 |

---

## Current State (audited 2026-12-16)

PT-001 tested a 2026-12-08 build, **before** the juice consolidation. Today the mechanisms exist:

- `registerHitStopSystem(world)` is registered in `AsteroidsGame` (`AsteroidsGame.ts:216`).
- Rock destruction triggers the juice catalog event `rock:destroyed` (`AsteroidCollisionSystem.ts:352-358`), with the documented semantics: hit-stop allowed during resimulation, shake/particles suppressed (determinism-safe).
- `ScreenShakeSystem` is registered once in Presentation phase (`AsteroidsGame.ts:309`) — single registration (the duplicate-registration failure mode documented for Hit&Run in the operating contract does not apply here; keep it that way).
- `GameplayFreeze` is snapshot-registered by default in core (`World.ts`), so freeze state replays deterministically.

What is **unverified** is the actual in-play result on current builds/backends (duration in ticks, perceptibility, both renderers) — the original PT-001 gap may already be closed, partially tuned, or present only on one backend.

## Acceptance Criteria

| AC | Criterion | Verification / evidence file |
|----|-----------|------------------------------|
| AC-01 | Baseline measured: on rock destruction, freeze duration (ticks) and shake occurrence/amplitude recorded on web/Canvas and native/Skia | Instrumented test or probe output + captures in `production/qa/evidence/ST-017/` |
| AC-02 | Feel meets PT-001 bar: hit-stop ≈4 ticks on rock destruction (or catalog value explicitly re-decided with technical-artist/TD sign-off) and shake perceptible on both backends | Post-tuning captures both backends + sign-off |
| AC-03 | Determinism preserved: rollback re-simulation does not double-apply freeze/shake; BUG-001 suites green (`AsteroidsRollbackDeterminism`, `determinism-rollback`, `AsteroidsHumanInputContract`) | Suite results recorded |
| AC-04 | Single-writer/single-registration invariants hold: exactly one `ScreenShakeSystem`, one hit-stop registration path (no double timer decay) | Registration assertion in test or code audit note in evidence |

## Technical Specification

1. Measure first (AC-01): deterministic test/probe — destroy a rock, count ticks with `GameplayFreeze` active and shake offset magnitude per tick (presentation `VisualOffset`), both via headless sim and visual captures on web/native.
2. Tune only if AC-01 misses AC-02: adjust catalog values (freeze duration, shake intensity/duration) in the juice catalog/profile — not ad-hoc system edits. Keep resim semantics (freeze allowed, shake/particles suppressed) intact.
3. Re-run AC-03 suites; record evidence.

### Fuera de alcance

- New juice effects beyond hit-stop/shake tuning; audio (ST-016); thrust VFX (ST-015).
- Changes to freeze snapshot semantics in core (working as designed; any change needs TD approval).

## Test Evidence Path
`production/qa/evidence/ST-017/` (tick measurements, captures both backends, suite results)

## Definition of Done

- [ ] AC-01…AC-04 verified with evidence in `production/qa/evidence/ST-017/` (verification-only closure is acceptable if AC-02 already met)
- [ ] Determinism suites green

## Out of Scope / Dependencies

- Independent of ST-015/ST-016. Verification blocked until HEAD compiles again (unrelated TS2345 in `DialogueSystem.ts`, see BUG-006 note).

## Notes

> This story exists because PT-001's build predates the juice consolidation. Treat "implement hit-stop+shake" as already done; the deliverable is measured proof it feels right on both backends — or a small catalog tuning diff if it doesn't. Do not rebuild the systems.
