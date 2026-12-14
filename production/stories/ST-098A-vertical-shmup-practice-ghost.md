# ST-098A: Practice Modes + Ghost Record/Load/Playback

> **Epic:** EP-009A (Vertical Shmup v1.0 Vertical Slice)
> **Status:** DONE (2026-12-13 — ADR-012 Accepted). Practice Arcade (3 lives/3 bombs, ghost+ranking eligible) and Training (infinite, no ghost/no ranking) sub-modes; ShmupReplayV1 records resolved input per tick + per-600-tick checkpoint hashes; INCOMPATIBLE version gate; versioned local persistence. Verified: 25 suites / 206 tests green, check:agent-guardrails exit 0, typecheck exit 0.
> **Type:** Integration
> **Estimate:** 3 days
> **Assignee:** engine-programmer
> **Reviewer:** technical-director
> **Sprint:** sprint-008-vshmup
> **Created:** 2026-12-12

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | `GDD-VSHMUP-07` (Practice/Ghost — per epic scope matrix) |
| **ADR Refs** | **ADR-012 (replay/ghost format, resolved-input recording) — Accepted (2026-12-13)** |
| **GDD Coverage** | `design/gdds/GDD-VERTICAL_SHMUP.md` §7; slice modes `design/vertical-slice-v1.md` §4 |
| **Epic** | EP-009A |

---

## Acceptance Criteria

| AC | Criterion | Verification |
|----|-----------|--------------|
| AC-01 | Practice sub-modes: Arcade rules (3 lives/3 bombs, ghost recorded) and Training (infinite lives/bombs, no ghost, no ranking) | `VerticalShmupGhost.test.ts` (new) |
| AC-02 | Ghost round-trip: record resolved input per tick → save → load → playback reproduces identical hashes | Round-trip test (14,400-sample full stage per test plan) |
| AC-03 | Version gate: `simVersion`/`contentVersion` mismatch ⇒ ghost rejected as `INCOMPATIBLE` (explicit, never silent divergence) | Mismatch tests |
| AC-04 | Practice results never publish to the main ranking (ST-102A isolation) | Integration assertion |

---

## Technical Specification

### Existing code to reuse
- Core `ReplayRecorder` / `ReplayPlayer` (verify resolved-input recording capability — ADR-012 exists precisely because raw touch capture diverges; see `production/qa/gates/M0.md` §3.6).
- Stage runtime from ST-091A (Practice boots sections/boss entry points).

### New work (after ADR-012 acceptance)
- Recording of the **resolved input frame** per tick + header (seed, versions, stage id); quantized storage; local persistence.
- Playback driver feeding the same input path as live play; desync detection via checkpoint hashes.
- Mode flags on run state (ranking eligibility, ghost eligibility) consumed by ST-102A.

### Determinism Requirements (ADR-001/004/012)
- Playback must be bit-identical to the recorded run on both renderers; any content-version bump invalidates old ghosts explicitly.

---

## QA Test Cases

- **AC-02** Given a recorded Arcade-rules run, When played back, Then hash at every 600-tick checkpoint matches the original.
- **AC-03** Given a ghost with bumped `contentVersion`, When loaded, Then result is `INCOMPATIBLE` and no partial playback occurs.
- **AC-04** Given a Training finish, When ranking is read, Then no entry was added.

---

## Test Evidence Path
`src/games/vertical-shmup/__tests__/VerticalShmupGhost.test.ts` (new) + replay quantize/version suites.

---

## Definition of Done

- [ ] ADR-012 Accepted (prerequisite — unblocks this story)
- [ ] Round-trip + version tests green; `test:ci` + guardrails green

---

## Out of Scope / Dependencies

- Ranking UI/persistence → ST-102A. Online ghosts/validation → EP-009B (1.x).
- Depends on: ADR-012 acceptance + ST-091A. Unlocks: ST-103A AC-07 evidence.

## Notes

> ✅ ADR-012 formally Accepted (2026-12-13). ST-098A unblocked and implemented.
