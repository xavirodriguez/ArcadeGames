# BUG-006: Post-Refactor Asteroids Suite Regressions (13 Tests, 3 Suites)

> **Severity:** HIGH
> **Priority:** P1 (blocks `pnpm run test:ci` green)
> **Status:** OPEN — fix applied and verified at `c0820c076`; re-verification on current HEAD blocked by unrelated TS breakage (see Fix Applied)
> **Reported:** 2026-12-15 (discovered during BUG-001 Phase 0 re-verification; A/B-verified pre-existing — identical failures with BUG-001 fix reverted)
> **Assignee:** engine-programmer
> **Area:** `packages/games/src/asteroids/__tests__/` (test-side drift after C2 input routing + games-package move)

---

## Summary

After the move of the Asteroids game to `packages/games/src/asteroids/` and the C2 human-input routing contract, 13 tests in 3 suites fail. Root causes are test-side (stale consumers of changed canonical APIs), in two clusters. No production defect is currently evidenced; each cluster below was verified against current source before any test edit.

## Reproduction

```bash
pnpm exec jest packages/games/src/asteroids/__tests__/AsteroidPoolAndInput.test.ts \
              packages/games/src/asteroids/__tests__/AsteroidsGameplay.test.ts \
              packages/games/src/asteroids/__tests__/AsteroidsPlayerIdentityC1.test.ts --runInBand
# 3 suites failed, 13 tests failed, 29 passed (HEAD c0820c076)
```

## Cluster A — Direct `Input` component writes overwritten by HumanInputSystem (10 tests)

Failing: shooting ×2 (`AsteroidsGameplay`), redesigned hyperspace ×5 (`AsteroidsGameplay`), hyperspace lifecycle ×2 (`AsteroidPoolAndInput`), C1 identity bootstrap ×1 (`AsteroidsPlayerIdentityC1:46` bullets length 0).

**Root cause (verified):** tests drive input by writing the `Input` component directly (`addComponent(... actions: ["shoot"|"hyperspace"])` / `mutateComponent(... actions = ...)`), then `world.update(...)` on the full `AsteroidsGame` world. Since C2, `HumanInputSystem` runs in Input phase and **overwrites** the `Input` component every tick by fusing device state (`LocalHumanInput` resource keyboard/touch/gamepad + `TouchInputState`); direct component writes are discarded before `AsteroidInputSystem` reads them. Symptoms: no bullets spawned, `hyperspacePrepTime` stays 0.

**Canonical path (precedent in passing suites):** drive input via `game.setInputState({ shoot: true })` / `{ hyperspace: true }` (keyboard resource → fusion) or `TouchInputState.setButton(...)`, as done by `AsteroidInputSystem.test.ts` and `AsteroidsHumanInputContract.test.ts` (both green). Releases via `setInputState({ hyperspace: false })`.

**Not a production bug:** production correctly implements C2 (see `AsteroidsHumanInputContract` C2 suite, green). Per operating contract (verify canonical API before changing consumers), tests are updated to the canonical path; production is unchanged.

## Cluster B — Stale mutator registry path (3 tests)

Failing: `hyper_drift`, `bouncing_bullets` (boundary), bouncing pooled bullets (`AsteroidsGameplay` meta mutators).

**Root cause (verified):** tests `require("../../../utils/MutatorRegistry")`, which no longer resolves after the move. Canonical location is `@arcadekernel/gameplay-kit` (`BENEFICIAL_MUTATORS` incl. `hyper_drift`/`bouncing_bullets` at `packages/gameplay-kit/src/mutators/MutatorRegistry.ts:134,340,364`; precedent import in `SpaceInvadersGame.ts:4`).

## Fix Plan

1. Cluster A: replace direct component driving with `game.setInputState(...)` in the 10 tests (hold/release semantics preserved).
2. Cluster B: point the three `require(...)` calls at `@arcadekernel/gameplay-kit`.
3. Re-run the 3 suites + BUG-001 suites (`AsteroidsRollbackDeterminism`, `determinism-rollback`, `AsteroidsHumanInputContract`) to confirm no cross-regression.
4. No production changes expected; if a failure persists after canonical driving, stop and re-diagnose (possible production regression) rather than weakening assertions.

## Fix Applied (2026-12-15)

Test-side only, no production diff, no assertions weakened:

- **Cluster A:** the 10 tests now drive input through `game.setInputState({ shoot/hyperspace: true })` (and `{ hyperspace: false }` for releases) — the C2 canonical device path — instead of direct `Input` component writes.
- **Cluster B:** the 3 mutator `require(...)` calls now load `@arcadekernel/gameplay-kit` (canonical location post-move).

**Verified at HEAD `c0820c076`:** the 3 suites pass **42/42** (previously 13 failed / 29 passed).

**Re-verification pending:** minutes later, a concurrent session committed `b42bb119f`, which introduced unrelated TS2345 errors in `packages/games/src/shared/story/DialogueSystem.ts:65,81`; every suite importing the `AsteroidsGame` chain now fails to run (0 tests executed). BUG-006 stays OPEN until those suites re-run green on a HEAD where that unrelated breakage is fixed. Do not "fix" BUG-006 by touching the other session's in-flight `DialogueSystem` work.

## Closure Criteria

- [ ] The 3 suites pass (0 failures) on clean HEAD. — ✅ at `c0820c076` (42/42); ⏳ re-confirm once `b42bb119f` TS breakage is resolved by its owner
- [x] BUG-001 targeted suites still green. ✅ (verified with Phase C fix; re-confirm alongside the rerun above)
- [x] No assertions weakened/deleted; no production diff. ✅ test-only changes

## Related

- BUG-001 (filed during its Phase 0; A/B-verified unrelated to its fix)
- C2 human-input contract (`AsteroidsHumanInputContract.test.ts`)
- HEAD at filing: `c0820c076`
