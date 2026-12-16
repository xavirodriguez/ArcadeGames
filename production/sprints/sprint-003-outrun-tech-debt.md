# Sprint 003 — OutRun Tech-Debt Reduction (2027-01-01 → 2027-01-14)

## Sprint Goal
Burn down the highest-priority OutRun debt from the 2026-12-16 scan — bound the unbounded scenery path caches (TD-012), fix the audio restart reset (TD-016), and land the composed renderer+drawer test safety net (TD-017 slice 1) that unblocks the TD-013/TD-014 refactors.

Source register: `docs/tech-debt-register.md` (OutRun addendum, scanned 2026-12-16).
Producer feasibility gate (PR-SPRINT): **skipped — Lean mode** (`production/review-mode.txt`).
Epic alignment: EP-006 owner pair (engine-programmer + technical-artist); the register already anticipated OutRun work around sprint-004 — this sprint lands debt first so the EP-006 build starts on a clean base.

## Capacity
- Total days: 20 dev-days (2 devs × 10 days, 2-week sprint, Sprint 001/002 baseline)
- Buffer (20%): 4 dev-days
- Available: 16 dev-days · Planned: ~4.5 Must + ~4 Should + ~2.5 Nice ≈ **11/16** (deliberate slack to absorb Sprint 002 spillover — same owners, adjacent sprints)

## Tasks

### Must Have (Critical Path)
| ID | Task | Agent/Owner | Est. Days | Dependencies | Acceptance Criteria |
|----|------|-------------|-----------|-------------|-------------------|
| TD-012 | Bounded eviction for the 4 scenery path caches (Canvas+Skia mountain/snow), key quantized to the existing `toFixed(3)` granularity | engine-programmer | 1 | — | No unbounded `Map` growth: unit test asserts cache size stays bounded across ≥200 distinct blend/resize keys; no visual regression in Scenery/Palette tests; OutRun suite green |
| TD-016 | `OutrunAudioSystem`: reset `lastPhase` in `onRestart()`; read speed thresholds (12000/6000) from config | engine-programmer | 0.5 | — | Restart-during-countdown unit test (fake `IAudioPlayer` spy) proves countdown cue replays; no hard-coded speed constants remain |
| TD-017-a | Composed renderer+drawer tests, slice 1: real `CanvasRenderer`+`SkiaRenderer` drawing road/car/racer in place — local-space and camera assertions, both backends | engine-programmer + qa-tester | 3 | — | Tests fail on double-translate or off-viewport draw (HitRun-class guard per `OPERATING_CONTRACT.md` §7); runs in OutRun Jest project |

### Should Have
| ID | Task | Agent/Owner | Est. Days | Dependencies | Acceptance Criteria |
|----|------|-------------|-----------|-------------|-------------------|
| TD-015 | Remove boundary `any`/casts: `OutrunAudioSystem` → `IAudioPlayer`, fix `EffectDrawer` mismatch at the mod/`RendererUtils` boundary (kill `as never` ×2), drop `Renderer<…, any>` + eslint-disable | engine-programmer | 2 | TD-016 (same file — sequence after) | Zero `any`/`as never` at listed sites; drawer draw-validity guard test; `check:agent-guardrails` passes |
| TD-017-b | TD-017 slice 2: unit tests for `useOutrunKeyboardControls`/`GamepadControls`/`TouchControls` + isolated tests for indirect-only systems (`TrafficSystem`, `TrafficSpawnSystem`, `ParallaxSystem`, `ColorScriptSystem`) | engine-programmer + qa-tester | 2 | TD-017-a | Each input adapter and system has direct tests; suite green; register TD-017 closable or residual scoped |

### Nice to Have
| ID | Task | Agent/Owner | Est. Days | Dependencies | Acceptance Criteria |
|----|------|-------------|-----------|-------------|-------------------|
| TD-013-SPIKE | Breakdown spike: split Canvas/Skia drawer duplication (TD-013, XL) into story-sized slices ≤3d | engine-programmer | 1 | TD-017-a | Spike doc with slices; no production code changed |
| TD-014-SPIKE | God-file split plan for `OutrunCanvasVisuals`/`SkiaVisuals`/`VisualHelpers`/`RenderShared` (TD-014, L) | engine-programmer | 1 | TD-017-a | Split plan with seams/order; first split story ready for `/story-readiness` |
| TD-018 | Haptics `catch (_e) {}`: document feature-detect intent or add throttled dev warning | engine-programmer | 0.5 | — | Either documented intent comment or throttled warning consistent with TD-009's fix pattern; item consciously accepted or closed |

## Carryover from Previous Sprint
| Task | Reason | New Estimate |
|------|--------|-------------|
| *(TBD at Sprint 002 close, 2026-12-31)* | Sprint 002 runs Dec 18–31 with the same owners; 003 is planned at 11/16 so unfinished Flappy work spills here | Buffer absorbs |

## Risks
| Risk | Probability | Impact | Mitigation |
|------|------------|--------|------------|
| TD-017-a expands to full L (wiring + all systems) | Med | Med | Slice locked to road/car/racer placement in both backends; wiring/hooks deferred to TD-017-b |
| Cache-key quantization changes visuals | Low | Med | Quantize to the same `toFixed(3)` step already used in the key — zero granularity change; Scenery/Palette parity tests guard |
| Sprint 002 spillover consumes 003 slack | Med | Med | Planned at 11/16 explicitly for absorption; Nice-to-Haves are first to drop |
| TD-015 boundary fix reveals core `EffectDrawer` friction | Low | Med | Fix at OutRun mod boundary; escalate to technical-director only if the core contract itself must change |

## Dependencies on External Factors
- None hard. Sprint 002 retrospective (Dec 31) determines carryover; no hardware or product decisions gate this sprint.

## Definition of Done for this Sprint
- [ ] All Must Have tasks completed
- [ ] All tasks pass acceptance criteria
- [ ] QA plan exists (`production/qa/qa-plan-sprint-003.md`)
- [ ] All Logic/Integration stories have passing unit/integration tests
- [ ] Smoke check passed (`/smoke-check sprint`)
- [ ] QA sign-off report: APPROVED or APPROVED WITH CONDITIONS (`/team-qa sprint`)
- [ ] No S1 or S2 bugs in delivered features
- [ ] Design documents updated for any deviations
- [ ] Code reviewed and merged
- [ ] Debt register updated (`/tech-debt report`; resolved items removed with evidence)

> ⚠️ **No QA Plan yet**: this sprint was planned without a QA plan. Run `/qa-plan sprint`
> before implementation begins (after Sprint 002 closes). The Production → Polish gate
> requires a QA sign-off report, which requires a QA plan. Note: Sprint 002 also lacks
> its QA plan and needs one before 2026-12-18.

> **Scope check:** If this sprint includes stories added beyond the original epic scope, run `/scope-check EP-006` to detect scope creep before implementation begins.
