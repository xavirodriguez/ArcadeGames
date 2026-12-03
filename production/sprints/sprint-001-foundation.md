# Sprint 001: Foundation & Core Systems

> **Goal:** Establish deterministic ECS core, dual renderer, and input contract
> **Dates:** 2026-12-03 → 2026-12-17 (2 weeks)
> **Capacity:** 2 developers × 10 days = 20 dev-days
> **Status:** PLANNING

---

## Stories

| ID | Title | Type | Estimate | Status |
|----|-------|------|----------|--------|
| ST-001 | ECS Core: World, Schedule, Systems | feature | 5d | TODO |
| ST-002 | Fixed Timestep GameLoop + FrameScheduler | feature | 3d | TODO |
| ST-003 | Deterministic Random (gameplay/render split) | feature | 2d | TODO |
| ST-004 | Snapshot System + FNV-1a Hash | feature | 3d | TODO |
| ST-005 | Canvas Renderer (IRenderer impl) | feature | 3d | TODO |
| ST-006 | Skia Renderer (IRenderer impl) | feature | 5d | TODO |
| ST-007 | Input Contract: InputFrame + Serializer | feature | 3d | TODO |
| ST-008 | Touch Input Components (joystick, buttons) | feature | 3d | TODO |
| ST-009 | Module Boundaries Linting Setup | tech-debt | 2d | TODO |
| ST-010 | Type Safety Ratchet Baseline | tech-debt | 1d | TODO |

**Total Estimated:** 30d (over capacity — prioritize ST-001 to ST-007)

---

## Definition of Done
- [ ] All stories `DONE` (code + tests + docs)
- [ ] Smoke check: `pnpm run test:ci` passes
- [ ] Determinism test: `pnpm run test:determinism-scope` passes
- [ ] Boundary checks: `pnpm run check:agent-guardrails` passes
- [ ] Dual renderer parity: visual diff < 1 pixel
- [ ] QA sign-off: `/smoke-check` PASS

## Retrospective
Link: `production/session-logs/sprint-001-retro.md`
