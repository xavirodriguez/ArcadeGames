# Sprint 002 — Flappy Bird Tech-Debt Reduction (2026-12-18 → 2026-12-31)

> **Rebaselined 2026-12-18** after auditing the code against the 2026-12-16 plan:
> **TD-006, TD-007 and TD-009 are already resolved** (landed 2026-12-16; see
> `docs/tech-debt-register.md` → *Resolved items* and the Rebaseline Log below).
> **TD-004 implementation also landed in `4c8ac47d`** — reclassified from feature
> work to **verification & closure**. **TD-012 (OutRun) stays out of this sprint.**

## Sprint Goal
Burn down the remaining high-priority Flappy Bird debt — land the composed-render
test safety net (TD-010-slice), bound the visual caches (TD-008), and close TD-004
with regression evidence — while clearing Sprint 001's carryover conditions.
Freed capacity is **not** auto-converted into new scope; the buffer is kept.

Source register: `docs/tech-debt-register.md` (prioritized 2026-12-16).
Producer feasibility gate (PR-SPRINT): **skipped — Lean mode** (`production/review-mode.txt`).

## Capacity
- Total days: 20 dev-days (2 devs × 10 days, 2-week sprint, per Sprint 001 baseline — assumption, adjust if staffing differs)
- Buffer (20%): 4 dev-days (maintained)
- Freed by closed items (TD-006/007/009): 3.5 dev-days — **stays unallocated**
- Available: 16 dev-days · Planned: ~7 Must + ~2–4 Should + ~2 Nice ≈ 11–13 dev-days

## Stories (created 2026-12-18)

| Story | Debt ID | Title | Type | Est |
|-------|---------|-------|------|-----|
| `ST-018` | TD-010-slice | Composed renderer+drawer tests (both backends × both themes) | Integration | 3d |
| `ST-019` | TD-008 | LRU eviction for gradient/shader caches (both backends) | Logic | 1d |
| `ST-020` | TD-004 | Input-buffer lifecycle verification & closure (impl landed `4c8ac47d`) | Integration | 1d |
| `ST-021` | SO-002 (carryover) | Combat polish guards: regression tests + closure (guards landed `4c8ac47d`) | Integration | 1d |
| `ST-022` | SO-001 (carryover) | ST-006 Lote 3/3 manual QA (TC-07…09, physical hardware) | Visual/Feel | 1d |
| `ST-023` | TD-005 | Per-world JuiceOrchestrator rebind + restart test (narrowed scope) | Integration | 1d |
| `ST-024` | TD-011 | Addendum to gameplay-pass report | Config/Data | 0.5d |
| `ST-025` | TD-001-DEC | Decision paper: authoritative Flappy multiplayer vs remove room+client path | Config/Data | 0.5d |
| `ST-026` | TD-003-SPIKE | Breakdown spike: split Canvas/Skia duplication into story-sized slices | Config/Data | 1d |
| `ST-027` | TD-002-SPIKE | God-file split plan for screen + Game.ts | Config/Data | 1d |

## Tasks

### Must Have (Critical Path)
| ID | Story | Task | Agent/Owner | Est. Days | Dependencies | Acceptance Criteria |
|----|-------|------|-------------|-----------|-------------|-------------------|
| TD-010-slice | ST-018 | Composed renderer+drawer tests: both backends × both themes (bird/pipe/ground/background in place) | qa-tester + gameplay-programmer | 3 | — | Tests fail if a drawer double-translates or draws off-viewport (HitRun-class guard); runs in Flappy Jest project |
| TD-008 | ST-019 | LRU eviction for gradient/shader caches (both backends) | gameplay-programmer | 1 | — | No `.clear()`-all on overflow; cap evicts least-recently-used; cache unit tests; no frame-time regression in smoke |
| TD-004 | ST-020 | Input buffer lifecycle verification & closure (implementation landed in `4c8ac47d`; per-component buffer, single consume) | gameplay-programmer | 1 | — | `FlappyInputBufferLifecycle.test.ts` passes (TTL expiry, single consume, death clears buffer, snapshot→restore→repeat determinism); register marks TD-004 resolved with evidence |
| SO-002 (carryover) | ST-021 | Combat polish guards: regression tests + closure (`PlaySFX` resim guard, `ScreenShakeSystem.runsWhileFrozen` landed in `4c8ac47d`) | gameplay-programmer | 1 | — | `FlappyResimGuards.test.ts` passes (PlaySFX silent while `isReSimulating`; shake runs while frozen and decays once); sign-off condition #3 closed |
| SO-001 (carryover) | ST-022 | Sprint 001 condition: ST-006 Lote 3/3 manual QA (TC-07…09, physical hardware) | qa-tester | 1 | **1 Android phone confirmed 2026-12-18** (no iOS device) | Results recorded; skipped-batch condition closed or explicitly waived; Android-only coverage recorded, iOS dispositioned by qa-lead |

### Should Have
| ID | Story | Task | Agent/Owner | Est. Days | Dependencies | Acceptance Criteria |
|----|-------|------|-------------|-----------|-------------|-------------------|
| TD-005 | ST-023 | **Narrowed scope (confirmed 2026-12-18):** rebind/recreate `JuiceOrchestrator` per world (the multiplayer-flag world resource already landed in `4c8ac47d`) | gameplay-programmer | 1 | ST-020 (same file — sequence after) | Restart regression test (no stale world); no mutable gameplay state on system instance |
| TD-011 | ST-024 | Addendum to gameplay-pass report (current validation status) | gameplay-programmer | 0.5 | — | Dated addendum linked; `docs:check` passes |
| TD-001-DEC | ST-025 | Decision paper: fund authoritative Flappy multiplayer vs remove room+client path (no implementation) | producer | 0.5 | — | Decision recorded; register TD-001 updated with outcome |

### Nice to Have
| ID | Story | Task | Agent/Owner | Est. Days | Dependencies | Acceptance Criteria |
|----|-------|------|-------------|-----------|-------------|-------------------|
| TD-003-SPIKE | ST-026 | Breakdown spike: split Canvas/Skia duplication into story-sized slices w/ estimates | gameplay-programmer | 1 | ST-018 done | Spike doc with slices ≤3d each; no production code changed |
| TD-002-SPIKE | ST-027 | God-file split plan for screen + Game.ts (seams, order) | gameplay-programmer | 1 | ST-018 done | Plan recorded; first split story ready for `/story-readiness` |

## Rebaseline Log (2026-12-18)

| Item | Disposition | Evidence |
|------|-------------|----------|
| TD-006 | **Closed 2026-12-16** (2d freed) — removed from outstanding work | `4c3de50a`; register *Resolved items* |
| TD-007 | **Closed 2026-12-16** (0.5d freed) — removed from outstanding work | `e593e0c4`; register *Resolved items* |
| TD-009 | **Closed 2026-12-16** (1d freed) — removed from outstanding work | `a39dd5d4`; register *Resolved items* |
| TD-004 | **Reclassified feature → verification & closure** (ST-020): per-component buffer (`FlappyInput.flapBufferRemaining`), single consume, world-resource multiplayer flag already in `4c8ac47d`; no `static Map`, no manual prune/rollback system to add | `4c8ac47d` (`FlappyBirdInputSystem.ts`, `FlappyBirdTypes.ts`); snapshot coverage of `FlappyInput` |
| TD-005 | **Scope narrowed** to the per-world `JuiceOrchestrator` rebind; multiplayer flag work already landed in `4c8ac47d` — **scope confirmed 2026-12-18** (ST-023) | `FlappyBirdInputSystem.ts:19,96` |
| SO-002 | **Code landed in `4c8ac47d`**; remaining work reclassified to regression tests + closure (ST-021) | `BaseGame.ts:467`, `ScreenShakeSystem.ts:26`, `ContactDamageUtils.ts:140` |
| TD-012 | **Excluded from Sprint 002** — OutRun item, not worth the context switch; remains in register | register TD-012 row |
| Capacity | 3.5 dev-days freed; **not converted into new scope**; buffer kept at 4d | this plan |

## Carryover from Previous Sprint
| Task | Story | Reason | New Estimate |
|------|-------|--------|-------------|
| ST-006 Lote 3/3 (SO-001) | ST-022 | Skipped during Sprint 001 QA; release condition | 1d |
| Combat polish follow-ups (SO-002) | ST-021 | QA sign-off condition #3 (`production/qa/qa-signoff-sprint-001-foundation-2026-12-11.md`); code landed `4c8ac47d` | 1d |
| Story metadata reconcile (sign-off condition #2) | — | Statuses ST-001…009 still IN_PROGRESS on paper | 0.5d (inside buffer) |

## Risks
| Risk | Probability | Impact | Mitigation |
|------|------------|--------|------------|
| TD-004/TD-023 (TD-005) same-file sequencing causes merge churn | Med | Med | ST-023 explicitly sequenced after ST-020; single owner for the file |
| TD-010 slice expands beyond composed drawer placement tests | Med | Med | Scope locked to composed drawer placement tests; wiring/isolated-system tests deferred |
| SO-001 single Android device only (no iOS) | Med | Med | Execute TC-07…09 on Android; record iOS as unverified; qa-lead accepts Android-only evidence or records a dated waiver |
| TD-001 decision stalls again | Med | Low | Time-boxed 0.5d decision paper (ST-025) owned by producer |
| Holiday-period capacity below 2×10d assumption | Med | Med | Buffer held at 4d; freed 3.5d stays unallocated |
| No milestone/risk-register docs exist to plan against | — | Low | Noted gap; goal derived from register + Sprint 001 sign-off instead |

## Dependencies on External Factors
- Physical hardware for ST-006 Lote 3/3 (SO-001 / ST-022) — **confirmed 2026-12-18: 1 Android phone only (no iOS device)**.
- Producer decision on TD-001 (paper only, no external dependency).

## Definition of Done for this Sprint
- [ ] All Must Have tasks completed (ST-018, ST-019, ST-020, ST-021, ST-022)
- [ ] All tasks pass acceptance criteria
- [ ] QA plan exists and matches the rebaselined scope (`production/qa/qa-plan-sprint-002-flappy-tech-debt-2026-12-16.md`, updated 2026-12-18)
- [ ] All Logic/Integration stories have passing unit/integration tests
- [ ] Smoke check passed (`/smoke-check sprint`)
- [ ] QA sign-off report: APPROVED or APPROVED WITH CONDITIONS (`/team-qa sprint`)
- [ ] No S1 or S2 bugs in delivered features
- [ ] Design documents updated for any deviations
- [ ] Code reviewed and merged
- [ ] Debt register updated (`/tech-debt report` run; resolved items removed with evidence)

> **Scope check:** If this sprint includes stories added beyond the original epic scope, run `/scope-check [epic]` to detect scope creep before implementation begins.
