# Bug Reports

> Created by `/bug-report` skill, managed by `/bug-triage`
> Last triage: 2026-12-15 — BUG-002/003/004 closed and archived; BUG-001 formally reopened (see below).

## Structure

```
production/qa/bugs/
├── README.md                      ← this index
├── BUG-001-determinism-divergence.md   ← OPEN (reopened 2026-12-15)
├── ANALISIS-DETALLADO-BUGS-2026-12-10.md   ← consolidation analysis (superseded — see banner)
└── closed/                        ← resolved bugs, kept for traceability
    ├── BUG-002-typecast-ratchet-ci-failure.md     (CLOSED 2026-12-09)
    ├── BUG-003-test-ci-baseline-failures.md       (CLOSED 2026-12-09)
    └── BUG-004-docs-check-stale-ratchet-baselines.md (CLOSED 2026-12-09)
```

## Bug Template
- **Severity**: `CRITICAL` | `HIGH` | `MEDIUM` | `LOW`
- **Priority**: `P0` (block release) | `P1` (next sprint) | `P2` (backlog) | `P3` (wontfix)
- **Repro Steps**: Minimal deterministic sequence
- **Expected vs Actual**: Clear delta
- **Root Cause**: Analysis (filled during triage)
- **Fix Commit**: Link when resolved
- **Regression Test**: Path to test added

## Bugs index (2026-12-15)

| ID | Severity | Priority | Status | Area | Regression test | Notes |
|----|----------|----------|--------|------|-----------------|-------|
| BUG-001 | CRITICAL | P0 (blocks multiplayer) | **OPEN (reopened 2026-12-15)** | Rollback netcode / Asteroids | `packages/network/src/__tests__/determinism-rollback.test.ts` (PASS) vs `src/games/asteroids/__tests__/AsteroidsRollbackDeterminism.test.ts` (**FAIL**: hash mismatch after rollback) | 2026-12-09 CLOSED tag not confirmed on HEAD `7aa1d02bb`; formally reopened by team decision (waiver declined); moved back out of `closed/`. Closure criteria inside the bug file. See `production/qa/bug-triage-2026-12-15.md`. |
| BUG-002 | HIGH | P1 (blocks M0 CI) | CLOSED | 2026-12-09 | `@tiny-aster/core` renderer + test harness | `pnpm run check:ratchet` ✅ PASS; archived `production/qa/bugs/closed/BUG-002-typecast-ratchet-ci-failure.md` |
| BUG-003 | HIGH | P1 (blocks M0 CI evidence) | CLOSED | 2026-12-09 | `renderer-canvas` + shared UI test config | `CanvasRendererDrawerContract.test.ts` ✅ 4/4; `CampaignScreen.test.ts` ✅ 8/8; archived `production/qa/bugs/closed/BUG-003-test-ci-baseline-failures.md` |
| BUG-004 | MEDIUM | P1 (blocks `pnpm run ci`) | CLOSED | 2026-12-09 | `docs/TECHNICAL_DEBT_RATCHETS.md` vs baselines | `pnpm run docs:check` ✅ PASS; archived `production/qa/bugs/closed/BUG-004-docs-check-stale-ratchet-baselines.md` |

> Archived per team decision 2026-12-15; BUG-001 reopened the same day and moved back to `bugs/` root (open bugs never live in `closed/`). Bugs are never deleted — closed ones remain in `closed/` with root cause, fix summary and regression tests for traceability, per the repository operating contract (`AGENTS.md`, `docs/agents/OPERATING_CONTRACT.md`).
