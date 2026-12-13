# ST-091A: VerticalShmupGame + Stage 1 Flow + System Registration

> **Epic:** EP-009A (Vertical Shmup v1.0 Vertical Slice)
> **Status:** DONE (2026-12-12; code-review CHANGES REQUIRED → snapshot-resource fix + regression test applied and re-verified; see DoD caveats)
> **Type:** Integration
> **Estimate:** 2 days
> **Assignee:** gameplay-programmer
> **Reviewer:** technical-director
> **Sprint:** sprint-006-vshmup
> **Created:** 2026-12-12

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | `GDD-VSHMUP-03.2` (Enemy & Wave System / Stage Structure) |
| **ADR Refs** | ADR-001 (ECS & Determinism), ADR-004 (Fixed Timestep) |
| **GDD Coverage** | `design/gdds/GDD-VERTICAL_SHMUP.md` §3.2; slice scope `design/vertical-slice-v1.md` §2 |
| **Epic** | EP-009A |

---

## Acceptance Criteria

| AC | Criterion | Verification |
|----|-----------|--------------|
| AC-01 | `VerticalShmupGame` registers Stage 1 flow (sections A→B→C→boss→clear) and **not** the endless spawner in slice mode | `VerticalShmupStageFlow.test.ts` (new) |
| AC-02 | Stage state machine advances deterministically by tick: section transitions, mid-boss gate, boss entry, `CAPTURED` / `TIMEOUT` result | Unit tests in `VerticalShmupStageFlow.test.ts` |
| AC-03 | 10 seeds × 600-tick staged segment reproduce identical hashes (AC-02 staged, per M1) | Golden-hash test (`production/qa/vshmup-v1-acceptance.md` AC-02 staged) |
| AC-04 | Existing shmup suites (18 suites / 99 tests) remain green | `pnpm exec jest src/games/vertical-shmup --runInBand` |

---

## Technical Specification

### Existing code to reuse (do not rebuild)
- `src/games/vertical-shmup/VerticalShmupGame.ts` — game shell, definition, input state.
- `src/games/vertical-shmup/scenes/ShmupGameScene.ts` — scene entry; currently registers the endless/wave systems. Slice mode replaces the endless spawner with the stage runtime.
- Existing systems: `ShmupSpawnSystem`, `ShmupWaveAnnouncementSystem`, `ShmupBossPhaseSystem`, `ScrollSystem`, `BulletPatternSystem`.

### New work
- Stage schema (JSON, validated at load): `stageId`, sections (id, duration budget, waveTable ref, midBoss?), boss ref, timeout policy. Invalid schema fails fast.
- `StageRuntimeSystem` (stateless system; all state in components/world resources): section timer in **ticks** (no accumulated `dt`), transitions, warning state before boss, clear condition → `CAPTURED` or `TIMEOUT` (boss timeout owned by ST-095A; this story consumes the result).
- Registration in `ShmupGameScene.onEnter`: slice mode on/off flag (gameOptions), keeping legacy endless mode available for the prototype menu.
- Stage state exposed on `ShmupGameState` component (extend type; keep serialization round-trip — snapshot-safe).

### Determinism Requirements (ADR-001/004)
- No instance state on systems; tick-based timers; no `Math.random()` / `Date.now()`.
- Section/spawn decisions derived from `(stageSeed, spawnId, purpose)` sub-seeds (roadmap M1-02).

---

## QA Test Cases

- **AC-01** Given slice mode, When the game initializes, Then the registered systems include `StageRuntimeSystem` and exclude the endless spawner.
- **AC-02** Given a 600-tick run, When section duration elapses, Then the stage advances A→B exactly once, at the scheduled tick, for seeds 1..10.
- **AC-03** Given seeds 1..10, When each runs 600 ticks, Then final state hashes are identical across repeat runs (run twice, compare).
- **AC-04** Given the full shmup suite, When run post-change, Then 18+ suites pass with 0 failures.

---

## Test Evidence Path
`src/games/vertical-shmup/__tests__/VerticalShmupStageFlow.test.ts` (new) + full suite run output.

---

## Definition of Done

- [x] Implementation complete; existing suites green (19 suites / 114 tests, verified 2026-12-12 post-fix)
- [x] `pnpm run test:ci` + `pnpm run check:agent-guardrails` green — *caveat:* one pre-existing load-flaky perf assertion in `packages/core/src/tests/stress.test.ts` (25.5 ms vs 25 ms under full-suite load) failed in the full run and **passed in isolation**; unrelated to this story (core ECS movement benchmark, no shmup code). Guardrails exit 0.
- [x] 10-seed staged hashes recorded (AC-02 staged evidence) — *caveat:* pairwise repeat-equality asserted; golden pinning deferred as a QA suggestion (G-2), non-blocking per review.
- [x] Code review PASS — initial verdict CHANGES REQUIRED (unregistered `ShmupBossResult` snapshot resource → rollback divergence); fixed via `registerSnapshotResource` + BOSS-phase regression test (mutation-checked), re-verified green. Remaining suggestions (update() SRP/complexity refactor) deferred, non-blocking.

---

## Out of Scope / Dependencies

- Wave composition and mid-boss → ST-093A. Boss timeout/capture rules → ST-095A.
- Depends on: EP-001 code (exists). Unlocks: ST-092A, ST-093A, ST-095A, ST-096A, ST-098A, ST-099A.

## Notes

> Foundation of the slice. Nothing in EP-009A is slice-shaped until the endless prototype can run an authored Stage 1 with a defined end.
