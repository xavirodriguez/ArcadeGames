# Sprint 002 — Flappy Bird + Hit & Run Tech-Debt Reduction (2026-12-18 → 2026-12-31)

## Sprint Goal
Burn down the highest-priority Flappy Bird debt (TD-009/TD-004 + piggybacks) and land the composed-render test safety net (TD-010 slice) that unblocks the TD-002/TD-003 refactors; piggyback the same silent-preload fix class in Hit & Run (TD-019 + TD-022 slice) — while clearing Sprint 001's carryover conditions.

Source register: `docs/tech-debt-register.md` (prioritized 2026-12-16; Hit & Run TD-019–TD-022 appended 2026-12-16).
Producer feasibility gate (PR-SPRINT): **skipped — Lean mode** (`production/review-mode.txt`).
QA Plan: `production/qa/qa-plan-sprint-002-flappy-tech-debt-2026-12-16.md` (written 2026-12-16).

## Capacity
- Total days: 20 dev-days (2 devs × 10 days, 2-week sprint, per Sprint 001 baseline — assumption, adjust if staffing differs)
- Buffer (20%): 4 dev-days
- Available: 16 dev-days · Planned: 9 Must + 5 Should + 2 Nice = 16.0 (fits exactly; zero slack beyond buffer)

## Tasks

### Must Have (Critical Path)
| ID | Task | Agent/Owner | Est. Days | Dependencies | Acceptance Criteria |
|----|------|-------------|-----------|-------------|-------------------|
| TD-009 | Surface sprite-preload failures (throttled warning + failure marker, both backends) | gameplay-programmer | 1 | — | No `.catch(()=>{})` remains in Flappy visuals; persistent failure test passes; invisible-sprite debugging path documented |
| TD-004 | Input buffer: TTL expiry + prune on entity death (or world resource), remove double-consume | gameplay-programmer | 1 | — | Buffer expires; dead entities pruned; rollback/determinism regression test passes; Flappy suite green |
| TD-007 | Remove deprecated `deferred` param + caller; migrate tests to `resolveFlappyTheme`; delete `typesCompat` after zero-consumer grep | gameplay-programmer | 0.5 | — | No `@deprecated` in `src/games/flappybird` production code; suite green |
| TD-008 | LRU eviction for gradient/shader caches (both backends) | gameplay-programmer | 1 | — | No `.clear()`-all on overflow; cache unit tests; no frame-time regression in smoke |
| TD-010-slice | Composed renderer+drawer tests: both backends × both themes (bird/pipe/ground/background in place) | qa-tester + gameplay-programmer | 3 | — | Tests fail if a drawer double-translates or draws off-viewport (HitRun-class guard); runs in Flappy Jest project |
| SO-001 (carryover) | Sprint 001 condition: ST-006 Lote 3/3 manual QA (TC-07…09, physical hardware) | qa-tester | 1 | Hardware access | Results recorded; skipped-batch condition closed or explicitly waived |
| SO-002 (carryover) | Sprint 001 condition: combat polish (`PlaySFX` guarded by `!isReSimulating`; `ScreenShakeSystem.runsWhileFrozen`) | gameplay-programmer | 1 | — | Guard + flag landed with regression tests; guardrails pass |
| TD-019 (Hit & Run) | Sumi-e village preload: clear `canvasPreloadRequested`/`skiaPreloadRequested` on failure, throttled dev warning, both backends | gameplay-programmer | 0.5 | — | Failed preload retries; persistent failure warns (no silent latched `.catch(()=>{})`); regression test; Hit & Run suite green |

### Should Have
| ID | Task | Agent/Owner | Est. Days | Dependencies | Acceptance Criteria |
|----|------|-------------|-----------|-------------|-------------------|
| TD-006 | Remove 5 production boundary casts (registry Ground, `createEmitter` generics, Skia `RenderContext`, session-hook return type) | gameplay-programmer | 2 | — | Casts deleted at owning boundary; ratchet baseline lowered only on real removal; `check:ratchet` passes |
| TD-005 | Move `isMultiplayer` to world resource; rebind/recreate juice orchestrator per world | gameplay-programmer | 2 | TD-004 (same file — sequence after) | Restart regression test (no stale world); no mutable gameplay state on system instance |
| TD-022-slice (Hit & Run) | Deprecated-shim cleanup: point `HitAndRunGame` at `debug/HitRunDebugMetrics`; delete the `rendering/HitRunDebugMetrics.ts` shim after zero-consumer grep; migrate tests off `@deprecated HitRunSpriteAnimatorPlaybackSystem`/`activateHitAndRunTheme`; drop `HitRunScreenShake` re-export if no prod consumer | gameplay-programmer | 0.5 | — | Zero imports of the shim; Hit & Run suite green |
| TD-001-DEC | Decision paper: fund authoritative Flappy multiplayer vs remove room+client path (no implementation) | producer | 0.5 | — | Decision recorded; register TD-001 updated with outcome |

### Deferred (not in this sprint)
| ID | Task | Reason | Est. |
|----|------|--------|------|
| TD-011 | Flappy gameplay-pass addendum | Lowest register priority (1.0); cut first to fund the Hit & Run piggybacks | 0.5 |
| TD-020 | Hit & Run boundary casts | Needs core registry/Skia boundary typing, not a piggyback | 2 |
| TD-021 | Hit & Run god files | Unblocked by existing composed tests, but capacity-gated | L |

### Nice to Have
| ID | Task | Agent/Owner | Est. Days | Dependencies | Acceptance Criteria |
|----|------|-------------|-----------|-------------|-------------------|
| TD-003-SPIKE | Breakdown spike: split Canvas/Skia duplication into story-sized slices w/ estimates | gameplay-programmer | 1 | TD-010-slice done | Spike doc with slices ≤3d each; no production code changed |
| TD-002-SPIKE | God-file split plan for screen + Game.ts (seams, order) | gameplay-programmer | 1 | TD-010-slice done | Plan recorded; first split story ready for `/story-readiness` |

## Carryover from Previous Sprint
| Task | Reason | New Estimate |
|------|--------|-------------|
| ST-006 Lote 3/3 (SO-001) | Skipped during Sprint 001 QA; release condition | 1d |
| Combat polish follow-ups (SO-002) | QA sign-off condition #3 (`production/qa/qa-signoff-sprint-001-foundation-2026-12-11.md`) | 1d |
| Story metadata reconcile (sign-off condition #2) | Statuses ST-001…009 still IN_PROGRESS on paper | 0.5d (inside buffer) |

## Risks
| Risk | Probability | Impact | Mitigation |
|------|------------|--------|------------|
| TD-004/TD-005 same-file sequencing causes merge churn | Med | Med | TD-005 explicitly sequenced after TD-004; single owner for the file |
| TD-010 slice expands to full L | Med | Med | Scope locked to composed drawer placement tests; wiring/isolated-system tests deferred |
| Sprint 001 conditions resurface as release blockers | Low | High | Scheduled as Must (SO-001/SO-002) in week 1 |
| TD-001 decision stalls again | Med | Low | Time-boxed 0.5d decision paper as Should-Have with producer owner |
| No milestone/risk-register docs exist to plan against | — | Low | Noted gap; goal derived from register + Sprint 001 sign-off instead |
| Plan fits capacity exactly (16/16) — any overrun consumes the buffer | Med | Med | Defer TD-022-slice to Sprint 003 first; TD-019 is 0.5d and piggybacks TD-009 |
| Hit & Run Jest suite not executed during its scan | Low | Low | Run `pnpm exec jest --config src/games/hitandrun/jest.config.cjs --runInBand` before starting TD-019/TD-022 |

## Dependencies on External Factors
- Physical hardware for ST-006 Lote 3/3 (SO-001).
- Producer decision on TD-001 (paper only, no external dependency).

## Definition of Done for this Sprint
- [ ] All Must Have tasks completed
- [ ] All tasks pass acceptance criteria
- [ ] QA plan exists (`production/qa/qa-plan-sprint-002-flappy-tech-debt-2026-12-16.md`)
- [ ] All Logic/Integration stories have passing unit/integration tests
- [ ] Smoke check passed (`/smoke-check sprint`)
- [ ] QA sign-off report: APPROVED or APPROVED WITH CONDITIONS (`/team-qa sprint`)
- [ ] No S1 or S2 bugs in delivered features
- [ ] Design documents updated for any deviations
- [ ] Code reviewed and merged
- [ ] Debt register updated (`/tech-debt report` run; resolved items removed with evidence)

> **Scope check:** If this sprint includes stories added beyond the original epic scope, run `/scope-check [epic]` to detect scope creep before implementation begins.
