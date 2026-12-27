# Sprint 001: Foundation & Core Systems

> **Goal:** Establish deterministic ECS core, dual renderer, and input contract
> **Dates:** 2026-12-03 → 2026-12-17 (2 weeks)
> **Capacity:** 2 developers × 10 days = 20 dev-days
> **Status:** IN_PROGRESS (blocked: core tests 7 failing, guardrails failing — see Blockers)

---

## Stories (aligned to production/stories/ST-001..ST-009)

| ID | Title | Type | Estimate | Status |
|----|-------|------|----------|--------|
| ST-001 | ECS Core: World, Schedule, Systems | feature | 5d | IN_PROGRESS (tests failing) |
| ST-002 | Fixed Timestep GameLoop + FrameScheduler | feature | 3d | IN_PROGRESS (depends on ST-001) |
| ST-003 | Deterministic Random (gameplay/render split) | feature | 2d | IN_PROGRESS (spec drift: RandomService vs SeededRandom) |
| ST-004 | Snapshot System + FNV-1a Hash | feature | 3d | IN_PROGRESS (tests failing) |
| ST-005 | Input Contract: InputFrame + Serializer | feature | 3d | IN_PROGRESS |
| ST-006 | Touch Input Components (joystick, buttons) | feature | 3d | IN_PROGRESS (verify tests) |
| ST-007 | Module Boundaries Linting Setup | tech-debt | 2d | DONE (boundaries pass) |
| ST-008 | Type Safety Ratchet Baseline | tech-debt | 1d | IN_PROGRESS (ratchet regressions) |
| ST-009 | Duplication Ratchet Baseline (jscpd) | tech-debt | 1d | IN_PROGRESS (ratchet regressions) |

**Total Estimated:** 23d (over 20d capacity — critical path ST-001 → ST-002 → ST-004; tooling in parallel)
**Note:** Canvas/Skia renderers moved to EP-002 (not in this sprint).

---

## Blockers (2026-12-04)

- Core tests: 7 failing (`ComponentRoundTripAudit` Reclaimable, `ComponentSetPool`, `TTLSystemPool`, `CombatRollbackResimulation` Case 2&4). Linked to in-progress reclaim/pool refactor in `World.ts`, `WorldCommandBuffer.ts`, `TTLSystem.ts`, `ComponentSetPool.ts`.
- Guardrails: `check:ratchet` fails (3 files), `check:duplication` fails, `check:color-literals` fails. ST-008/ST-009 not satisfied until baselines restored.
- ST-003 spec drift: implementation uses `RandomService` (LCG) instead of spec `SeededRandom` (Xoshiro) with `gameplayRandom`/`renderRandom`.
- ST-005: `InputSerializer` lives in `@arcadekernel/network`, not core; spec/AC need alignment.

## Definition of Done
- [ ] All stories `DONE` (code + tests + docs)
- [ ] Smoke check: `pnpm run test:ci` passes
- [ ] Determinism test: `pnpm run test:determinism-scope` passes
- [ ] Boundary checks: `pnpm run check:agent-guardrails` passes
- [ ] Dual renderer parity: visual diff < 1 pixel
- [ ] QA sign-off: `/smoke-check` PASS

## Retrospective
Link: `production/session-logs/sprint-001-retro.md`
