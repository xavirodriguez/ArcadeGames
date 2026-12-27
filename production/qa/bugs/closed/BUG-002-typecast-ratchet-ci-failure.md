# BUG-002: Typecast Ratchet Regression Blocks `pnpm run ci` on HEAD

> **Severity:** HIGH
> **Priority:** P1 (blocks M0 CI gate)
> **Status:** CLOSED (2026-12-09 — verified on HEAD; original remediation 2026-12-06)
> **Reported:** 2026-12-04
> **Resolved:** 2026-12-09
> **Reporter:** producer (M0 baseline)
> **Assignee:** engine-programmer
> **Due:** 2026-12-08 (fix or technical-director waiver)
> **Area:** `@arcadekernel/core` renderer + test harness
> **Related:** BUG-001 (determinism), M0 gate

---

## Summary

`pnpm run ci` fails on commit `2177ef2` at `check:ratchet` with two typecast
regressions. The working tree has no local changes in the affected files, so
this is a pre-existing failure on HEAD, not caused by the Vertical Shmup M0 work.

---

## Reproduction Steps

1. `git checkout 2177ef2`
2. `pnpm install` (if needed)
3. `pnpm run ci`
4. Observe failure at `check:ratchet` (typecast ratchet).

---

## Expected vs Actual

| Aspect | Expected | Actual |
|---|---|---|
| `check:ratchet` | Passes at baseline | Fails with 2 categories over baseline |
| `pnpm run ci` | Reaches docs/typecheck/bench | Stops at guardrails |
| Affected files | No new casts | 1 `as any` + 1 `as unknown` over baseline |

**Exact output:**

```
❌ TYPECAST REGRESSION: 2 file(s) exceeded an individual category baseline:

  - packages/core/src/renderer/shared/SpriteUtils.ts: as any=1 (baseline 0, +1);
    as unknown=0 (baseline 0, +0); as never=0 (baseline 0, +0)
  - scripts/asteroids-harness/__tests__/bots.test.ts: as any=0 (baseline 0, +0);
    as unknown=1 (baseline 0, +1); as never=0 (baseline 0, +0)
```

---

## Evidence

- `git diff --stat HEAD -- packages/core/src/renderer/shared/SpriteUtils.ts scripts/asteroids-harness/__tests__/bots.test.ts` → empty.
- `git log -1 --oneline --` those files → `b61330c65 Phase 2: Runner, metrics, CLI`.
- Baseline commit: `2177ef25ff3735896276a235daf676fcc22cd582`.
- Unrelated working-tree changes (outrun, space-invaders) do not touch these files.
- Re-run 2026-12-04 also reports `scripts/outrun-calibration.ts` and
  `src/app/asteroids/index.tsx`; those are unrelated working-tree changes, not
  part of this bug's two baseline casts.

---

## Root Cause (TBD)

- [ ] Inspect `SpriteUtils.ts` to replace `as any` with a proper union/type guard.
- [ ] Inspect `bots.test.ts` to replace `as unknown` with a typed fixture/mock.
- [ ] If a cast is truly unavoidable, update the ratchet baseline **only** with
      evidenced debt reduction, per `AGENTS.md`; do not hide it.
- [ ] Confirm whether the baseline file is stale relative to `b61330c65`.

---

## Fix Plan

1. Reproduce on a clean worktree to avoid unrelated local changes.
2. Fix the two casts with real types; run `pnpm run check:ratchet`.
3. If the casts are legitimate, add a narrow typed helper or a documented
   exception; do not add `as any`.
4. Add/keep a regression guard so the ratchet does not regress again.
5. Run `pnpm run test:ci` and `pnpm run check:agent-guardrails`.
6. Link the fix commit here.

---

## Impact

- M0 gate cannot claim “CI verde”; it can only claim “pre-existing defect
  documented and isolated” until this is fixed or waived.
- Blocks the `AC-10` evidence chain.
- **M1 is blocked until 2026-12-08 fix or a technical-director waiver dated
  before 2026-12-09.**
- Does not block shmup unit tests or local development.

---

## Workaround

None recommended. Do not skip `check:ratchet` or update the baseline without
evidence; that violates the repository operating contract.
