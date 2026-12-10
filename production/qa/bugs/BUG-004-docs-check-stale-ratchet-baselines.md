# BUG-004: `docs:check` Fails — Technical-Debt Policy Baselines Are Stale

> **Severity:** MEDIUM
> **Priority:** P1 (blocks `pnpm run ci`)
> **Status:** CLOSED (2026-12-09 — `scripts/typecast-baseline.json` consolidated -1 `as any` to 619/175/392 = 1,186; `docs/TECHNICAL_DEBT_RATCHETS.md` synced; `pnpm run docs:check` PASS)
> **Reported:** 2026-12-04
> **Resolved:** 2026-12-09
> **Reporter:** producer (M0 baseline)
> **Assignee:** devops-engineer
> **Due:** 2026-12-08 (fix or technical-director waiver)
> **Area:** `docs/TECHNICAL_DEBT_RATCHETS.md` vs committed ratchet measurements
> **Related:** BUG-002, BUG-003, M0 gate

---

## Summary

`pnpm run docs:check` fails because the technical-debt policy table in
`docs/TECHNICAL_DEBT_RATCHETS.md` no longer matches the committed measurement
files. This is separate from the typecast ratchet failure (BUG-002) and would
block `pnpm run ci` even after the ratchet is fixed.

The affected policy file has no local diff, so this is a pre-existing
documentation/debt-baseline drift on HEAD.

---

## Reproduction

```bash
git checkout 2177ef25ff3735896276a235daf676fcc22cd582
pnpm run docs:check
```

Observed:

```
Documentation consistency check failed:
- Technical-debt policy is stale: current as any baseline.
- Technical-debt policy is stale: current as unknown baseline.
- Technical-debt policy is stale: current as never baseline.
- Technical-debt policy is stale: current any/unknown baseline.
- Technical-debt policy is stale: current total type assertion baseline.
- Technical-debt policy is stale: current any/unknown file count.
- Technical-debt policy is stale: current never file count.
- Technical-debt policy is stale: duplication baseline.
- Technical-debt policy is stale: duplication line-count baseline.
```

---

## Expected vs Actual

| Aspect | Expected | Actual |
|---|---|---|
| `docs:check` | Passes | Fails with 9 stale-baseline errors |
| Policy table | Matches committed `typecast-baseline.json` / `duplication-baseline.json` | Drift |
| `pnpm run ci` | Reaches typecheck/bench | Stops earlier at `check:ratchet`; docs check also red |

---

## Evidence

- `git diff --stat HEAD -- docs/TECHNICAL_DEBT_RATCHETS.md` → empty.
- `scripts/docs-check.mjs` compares the policy table to the baselines.
- Policy file says snapshot **2026-11-30**; baseline/measurement files may have
  changed since then.

---

## Root Cause (TBD)

- [ ] Determine whether the policy table or the measurement files are canonical.
- [ ] Check whether a ratchet update changed `scripts/typecast-baseline.json`
      and/or `scripts/duplication-baseline.json` without updating
      `docs/TECHNICAL_DEBT_RATCHETS.md`.
- [ ] Confirm the color-literal baseline is also current (not listed in the
      current failure output, but re-run after fixes).

---

## Fix Plan

1. Run the three scanners and capture current totals:
   `pnpm run check:ratchet`, `pnpm run check:duplication`,
   `pnpm run check:color-literals`.
2. Update `docs/TECHNICAL_DEBT_RATCHETS.md` to the measured values **only if**
   the measurement files are correct and the change is evidenced.
3. If the measurement files are stale, fix the measurement/baseline instead; do
   not “update docs to match bad numbers.”
4. Re-run `pnpm run docs:check` and `pnpm run ci`.
5. Add a guard/test if the policy drift can recur silently.

---

## Impact

- M0 cannot claim `pnpm run ci` green.
- `AC-10` evidence blocked.
- **M1 is blocked until 2026-12-08 fix or a technical-director waiver dated
  before 2026-12-09.**
- Does not block shmup unit tests.

---

## Workaround

None recommended. Do not skip `docs:check` or edit the policy without a measured
before/after. This is a documentation consistency gate, not a cosmetic check.
