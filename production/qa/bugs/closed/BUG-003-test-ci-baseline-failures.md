# BUG-003: `test:ci` Baseline Failures on HEAD (Canvas contract + CampaignScreen)

> **Severity:** HIGH
> **Priority:** P1 (blocks M0 CI evidence)
> **Status:** CLOSED (2026-12-09 — verified `pnpm run test:ci`: 540/540 suites, 2,991/2,991 tests PASS)
> **Reported:** 2026-12-04
> **Resolved:** 2026-12-09
> **Reporter:** producer (M0 baseline)
> **Assignee:** engine-programmer + devops-engineer
> **Due:** 2026-12-09 (fix or technical-director waiver)
> **Area:** `@arcadekernel/renderer-canvas`, shared UI test config
> **Related:** BUG-002, M0 gate

---

## Summary

`pnpm run test:ci` on commit `2177ef2` reports **2 failed suites / 3 failed
tests / 511 passed suites / 2,824 passed tests**. The affected files have no
local diff, so these are pre-existing failures on HEAD, not caused by the
Vertical Shmup M0 work.

The shmup suite itself is green: **18 suites / 99 tests** pass with
`pnpm exec jest src/games/vertical-shmup --runInBand`.

---

## Reproduction

```bash
git checkout 2177ef25ff3735896276a235daf676fcc22cd582
pnpm run test:ci
```

Observed:

```
Test Suites: 2 failed, 511 passed, 513 total
Tests:       3 failed, 2824 passed, 2827 total
```

---

## Failure 1 — CanvasRendererDrawerContract

`packages/renderer-canvas/src/__tests__/CanvasRendererDrawerContract.test.ts`

| Test | Expected | Actual |
|---|---|---|
| rejects a shape drawer without draw() and falls back | `ctx.arc(0, 0, 5, 0, 2π)` | `ctx.arc(0, 0, 6, 0, 2π)` |
| does not crash when an invalid drawer is already present | radius 5 | radius 6 |
| rejects effect drawers without draw() and skips them | `errorSpy` 4 calls | 6 calls |

**Hypothesis:** the fallback drawer radius or the error count changed without
updating the contract test. Need to determine whether the test or the
implementation is the source of truth (AGENTS.md: verify canonical API before
changing consumers).

**No local diff:**
`git diff --stat HEAD -- packages/renderer-canvas/src/__tests__/CanvasRendererDrawerContract.test.ts packages/renderer-canvas/src/CanvasRenderer.ts` → empty.

---

## Failure 2 — CampaignScreen test cannot parse RN dependency

`src/games/shared/__tests__/CampaignScreen.test.ts` fails to run:

```
SyntaxError: Cannot use import statement outside a module
node_modules/.../react-native/Libraries/Utilities/codegenNativeComponent.js:13
import type {HostComponent} from '../../src/private/types/HostComponent';
```

Stack reaches `react-native-safe-area-context` via `GameLayoutShell` →
`CanvasRenderer` → `CampaignScreen`.

**Hypothesis:** Jest `transformIgnorePatterns` does not include
`react-native-safe-area-context`/RN codegen for this project, or the test imports
a component that pulls native UI into a Node environment. This is a test-infra
configuration issue, not a shmup issue.

**No local diff:**
`git diff --stat HEAD -- src/games/shared/__tests__/CampaignScreen.test.ts src/components/CampaignScreen.tsx` → empty.

---

## Impact

- M0 cannot claim `test:ci` green. It can only claim “pre-existing failures
  documented and isolated” until fixed or waived.
- `AC-10` evidence is blocked.
- **M1 is blocked until 2026-12-09 fix or a technical-director waiver dated
  before 2026-12-10.**
- Shmup development/tests are not blocked.

---

## Fix Plan

### Canvas

1. Read `CanvasRenderer` fallback path and the canonical shape drawer contract.
2. Decide whether radius 5 or 6 is correct; update the **consumer or the test**
   with a documented reason, not both blindly.
3. Add a regression test for the fallback error count.

### CampaignScreen

1. Inspect `jest.config`/project config for `transformIgnorePatterns`.
2. Add the narrowest transform allowlist for `react-native-safe-area-context`
   (and RN codegen if required); do not broaden to all `node_modules`.
3. Alternatively, isolate the pure part of `CampaignScreen` from native layout
   for the test; do not add a broad mock that hides the integration.
4. Re-run the suite in the same project.

### Both

- Run `pnpm run test:ci` and `pnpm run check:agent-guardrails`.
- Link fix commits here.
- Do not mark M0 PASS until either fixed or explicitly accepted as isolated
  pre-existing debt by technical-director.

---

## Evidence

- Baseline commit: `2177ef25ff3735896276a235daf676fcc22cd582`.
- `git status` shows no changes in the failing files.
- Full test log: `production/qa/gates/M0.md` references the command; the local
  shell log is outside the repo.
