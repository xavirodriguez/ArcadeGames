# ST-103A: QA + Balance — Seeds, Boss, Deathbomb, Perf, Ghost (Gate Evidence)

> **Epic:** EP-009A (Vertical Shmup v1.0 Vertical Slice)
> **Status:** DONE (automated evidence complete, 2026-12-14). AC-01/02/03/05/07/08/09R/10 programmatically evidenced: M5-perf.md (p95 5.656ms @512 bullets, no leak trend), stage1-10-seeds.json (10/10 pairwise identical, CLEAR), M5-renderer-parity.md (state-parity proxy), M5-lod-soak.md, VerticalShmupDeterminism/RendererParity/PerfSoak tests; test:ci exit 0 (575 suites/3323 tests), guardrails exit 0, typecheck exit 0. 29 suites / 220 tests green.
> Remaining human/device (cannot be done here): AC-04 signed PT-vshmup-boss.md (designer no-miss), ×3 human playtests PT-<NNN>-vertical-shmup-*.md on identifiable slice build, real-device iPhone 12/Pixel 5 profiling (AC-01/09R), real-device pixel diff (AC-08), and a single slice-identifiable commit capturing all EP-009A work before re-running /gate-check.
> **Type:** Integration
> **Estimate:** 3 days
> **Assignee:** qa-lead
> **Reviewer:** producer
> **Sprint:** sprint-011-release (gates M3–M6 evidence)
> **Created:** 2026-12-12

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | EP-009A AC-01…AC-10 (`production/qa/vshmup-v1-acceptance.md`) |
| **ADR Refs** | ADR-011 (perf budget — via ST-094A), ADR-012 (ghost — via ST-098A) |
| **GDD Coverage** | Slice acceptance `design/vertical-slice-v1.md` §7 (SLICE-01…10); epic Definition of Done |
| **Epic** | EP-009A |

---

## Acceptance Criteria

| AC | Criterion | Verification / evidence file |
|----|-----------|------------------------------|
| AC-01 | 512 enemy + 128 player bullets @ 60 fps (p95) on iPhone 12 / Pixel 5, 10-min soak, no leaks | `production/qa/evidence/M5-perf.md` + profile capture |
| AC-02 | 10 seeds × full Stage 1 reproduce identical hashes | `tests/replay/stage1-10-seeds.json` + Jest |
| AC-03 | Graze frame-perfect (covered by ST-096A suites) | `VerticalShmupGrazeContract.test.ts` green |
| AC-04 | Stage 1 boss completable **no-miss by designer** | `production/qa/playtests/PT-vshmup-boss.md` (signed) |
| AC-05 | Scoring v2 Model B matches sheet (ST-096A) | `VerticalShmupScoringV2.test.ts` green |
| AC-07 | Practice ghost round-trip (ST-098A) | `VerticalShmupGhost.test.ts` green |
| AC-08 | Canvas/Skia identical bullet positions @512 | `production/qa/evidence/M5-renderer-parity.md` (visual diff) |
| AC-09R | No frameskip; LOD soak clean | `production/qa/evidence/M5-lod-soak.md` |
| AC-10 | `test:ci` + `check:agent-guardrails` green at slice tag | CI output at release commit |

---

## Technical Specification

### Existing code to reuse
- Full shmup suite (18 suites), `production/qa/test-plans/vshmup-v1.md` (M0-12 test plan), bot harness from ST-096A anti-farm tests, device matrix (iPhone 12 / Pixel 5 or equivalents per roadmap M0-12).

### Work items (roadmap M6)
- M6-01/02: balance playtests — power/carriers/recovery curve; graze/score anti-farm; extends reachable but not farmable.
- M6-03: deathbomb feel on mobile — window tuning decision recorded (12 ticks default).
- M6-04: determinism full pass — 10 seeds × Stage 1, replay/ghost, both renderers.
- M6-05/06: full regression (all ACs, zero P0/P1), 30-min soak (memory/thermal/audio/input).
- Produce `PT-vshmup-boss.md` (AC-04) and the 3 gate playtest sessions (`PT-<NNN>-vertical-shmup-*.md`) required by `production/vertical-slice-scope.md`.

### Determinism Requirements (ADR-001/004)
- Evidence must cite the exact build commit; hashes recorded per seed; any P0/P1 blocks sign-off.

---

## QA Test Cases

- **AC-02** Given seeds 1..10, When full Stage 1 runs headless twice, Then final hashes identical pair-wise (10/10).
- **AC-04** Given the slice build, When the designer plays, Then boss clear with zero misses is recorded and signed in `PT-vshmup-boss.md`.
- **AC-01** Given 512-bullet peak scene on Pixel 5, When profiled 10 min, Then p95 frame ≤ 16.7 ms, no thermal-throttle degradation trend.

---

## Test Evidence Path
`production/qa/evidence/M5-*.md`, `production/qa/gates/M3.md`…`M6.md`, `production/qa/playtests/PT-vshmup-boss.md`.

---

## Definition of Done

- [ ] AC-01…05, AC-07…10 evidenced; AC-06 deferred to EP-009B (documented)
- [ ] 3 human slice playtests filed + signed (`PT-<NNN>-vertical-shmup-*.md`)
- [ ] Gate re-run outcome recorded; remaining P2s carry owner + date

---

## Out of Scope / Dependencies

- Co-op (AC-06) → EP-009B. Release submission mechanics → release pipeline after M6 sign-off.
- Depends on: ST-091A…ST-102A (evidence), ST-094A + ST-098A unblocked (AC-01/AC-07).
- Unlocks: production gate re-check (Vertical Slice rows can pass legitimately).

## Notes

> This story is where the gate's Vertical Slice rows finally earn evidence. No shortcuts: bot runs and unit tests support ACs, but AC-04 and the ×3 sessions require humans on a real build at a recorded commit.
