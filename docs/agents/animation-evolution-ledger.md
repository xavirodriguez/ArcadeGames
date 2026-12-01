# Animation Evolution Ledger

## Working agreement

- One functional unit per PR, based on the latest `master`.
- Verify implementation before relying on documentation.
- Record only checks actually executed; do not infer CI success.
- Keep gameplay, sprite playback, presentation, Juice, VFX and rendering ownership separate.
- Do not introduce ECS components or shared animation infrastructure without demonstrated need.

## PR-A1 — Animation Clip Lifecycle

**Status:** Integrated.
**PR:** https://github.com/xavirodriguez/ArcadeGames/pull/1229.
**Merge commit:** `81cdd91fe6ca473774734c32fd2321ccf445d146`.
**Scope:** Hit & Run Samurai enemy only.

### Evidence and change

- The Samurai selector previously treated `frameIndex >= frames.length - 1` as completion for `hurt` and `attack`.
- `SpriteAnimatorComponent.finished` is the canonical non-looping completion signal.
- The final frame remains active until its full `frameDuration` elapses.
- Samurai clip retention now checks `finished`; shared playback, atlas definitions and animation timing remain unchanged.
- The selector preserves the full `hurt` clip after hitstun expires and the full `attack` clip through `Recovery`.

### Validation

- The targeted `HitRunSamuraiEnemy.test.ts` suite passed in GitHub Actions for A1.
- The broader CI run had unrelated Flappy Bird and Playwright memory failures. Both were reproduced on the pre-A1 base; they were not attributed to this change.
- No snapshots or baselines were modified by A1.

## PR-A2 — Samurai Locomotion Quality

**Status:** Integrated.
**Branch:** `feat/a2-samurai-locomotion-quality`.
**PR:** https://github.com/xavirodriguez/ArcadeGames/pull/1231.
**Merge commit:** `d3411951778b55c6ae7b92c7b15028f2aee4bdf3`.
**Base:** `master` at `81cdd91fe6ca473774734c32fd2321ccf445d146`.
**Scope:** Hit & Run Samurai enemy only.

### Evidence

- `hr_walk` Patrol drives horizontal movement through `Velocity.vx`; patrol direction is represented by its sign.
- The Samurai selector already chooses `walk` from movement velocity, but did not synchronize the visual facing with horizontal travel.
- Existing combat helpers use `Transform.scaleX = 1` for right and `-1` for left, and mark the transform dirty after a change.
- Samurai attack preparation/attack states already establish their own facing. A2 must not allow combat or hit-reaction velocity to override it.

### Change

- Only during the Samurai's `hr_walk` `Patrol` state, synchronize `Transform.scaleX` with the sign of horizontal velocity.
- Change the transform only when facing actually changes; mark it dirty.
- Preserve the last facing while idle.
- Do not change facing during `attack`, `hurt`, `death` or `Recovery`, even if residual velocity remains.
- Preserve the current walk clip/frame when the selector runs repeatedly; do not restart playback.
- Leave patrol speed, AI state transitions, clip frame data and 10 FPS walk timing unchanged.

### Regression coverage

- Walking left and right updates facing to match travel.
- Idle retains the last facing.
- Re-evaluating walk does not reset its frame index.
- Attack selection keeps combat-owned facing even when velocity points the other way.

### Validation

- Local test execution: not run; changes were authored through GitHub repository operations.
- PR #1231 was merged on 2026-11-30. The available commit status exposes a successful Vercel deployment; no GitHub Actions workflow run or targeted Jest result is available through the repository status endpoint, so test success is not asserted.
- No snapshots, golden baselines, gameplay movement, hitboxes, Juice or VFX changed.


## PR-A3 — Samurai Impact and Recovery Quality

**Status:** Integrated.
**PR:** https://github.com/xavirodriguez/ArcadeGames/pull/1243.
**Merge commit:** `cea7526b7d3ed73988f69d13dcdd01cc736b9b5c`.
**Scope:** Hit & Run Samurai enemy only.

### Evidence and change

- The Samurai animation selector previously treated only positive `HitReaction.hitstunRemaining` as an active hurt state.
- The gameplay reaction contract also exposes `staggerRemaining`; heavy impacts can therefore keep the enemy combat-locked after hitstun reaches zero.
- The selector now keeps the `hurt` clip active while either hitstun or stagger remains positive.
- After both locks expire, the existing `SpriteAnimator.finished` lifecycle still retains the complete final hurt frame before returning to locomotion.
- No damage, hitstun/stagger durations, knockback, AI transitions, sprite assets, VFX or shared ECS components changed.

### Regression coverage

- A stagger-only reaction selects `hurt`.
- Hurt remains selected while stagger outlives hitstun.
- Once both locks expire, the complete hurt clip plays through its final-frame duration before returning to idle.

### Validation

- Regression coverage added in `HitRunSamuraiEnemy.test.ts` for stagger-only reactions, stagger outliving hitstun, and full hurt-clip completion. PR #1243 is merged; its merge is not a claim that every repository-wide check passed.
- No snapshots or golden baselines changed.

### Deferred

- Additional impact polish beyond stagger-aware hurt/recovery is deferred.
- B4 — Game Feel integration (next, after CI corrections are merged).
- D — Visual Lab integration.

### Closure

A2 is integrated. Its implementation and regression coverage are present on `master`; the remaining validation limitation is recorded above. A3 may proceed as a separate unit.


## B2 — Animation Composition

**Status:** Integrated; CI follow-up open.
**PR:** https://github.com/xavirodriguez/ArcadeGames/pull/1245.
**Merge commit:** `7a5d2c84d09be70dae1b68fa75636a25b7e943f4`.
**Branch:** `quality/b2-animation-composition`.
**Scope:** Shared visual channel ownership and the demonstrated scale-writer conflict.

### Evidence

- `BeltDepthScaleSystem` writes perspective baseline values to `VisualOffset.scaleX/scaleY`.
- `JuiceSystem` previously wrote Juice scale animations to those same properties, so squash/stretch could overwrite the depth baseline for the presentation frame.
- Canvas and Skia both read `VisualOffset.scaleX/scaleY` and multiply those values by the entity transform scale.
- `VisualOffsetComponent` previously omitted the scale fields from its type, leading to unsafe casts in the renderer and a pre-existing `as any` in the depth-scale system.

### Change

- Formalize `VisualOffset.scaleX/scaleY` as base visual scale and add optional `juiceScaleX/juiceScaleY` multipliers to the existing component (no new ECS component).
- Route Juice `scaleX/scaleY` animations to the multiplier fields, defaulting each multiplier to 1.
- Compose base and Juice scales multiplicatively in both Canvas and Skia.
- Remove the depth-scale system's `as any` and its mutable-component cast now that the channel is typed.
- Add `ANIMATION_COMPOSITION.md` documenting channel ownership, clip priority, and deterministic constraints.
- Add core regression coverage in `JuiceScaleComposition.test.ts`.

### Validation

- First CI attempt (`46536123411`) exposed a generic-registry typing error in both renderers; the issue was corrected with a checked `VisualOffset` type guard rather than an unchecked cast. The same run completed all game regressions: 324 suites, 1,804 tests and 4 snapshots passed. E2E run `46536124178` completed successfully across all 8 jobs; Documentation CI and ECS Core Sentinel also succeeded.
- The merged PR's CI run failed in the two new `JuiceScaleComposition` tests because their fixture did not materialize deferred ECS component writes; the full game regression job passed (324 suites, 1,804 tests, 4 snapshots). E2E (8/8), Documentation CI and ECS Core Sentinel passed.
- Follow-up PR #1247 fixes the fixture by flushing the initial component writes and pre-creating the Juice component before calling `Juice.add`. No local `pnpm run ci` or Jest execution is claimed.
- No gameplay, physics, hitboxes, locomotion, clip timing, hit-stop or screen-shake behavior is intentionally changed.
- No new ECS component, animation runtime, renderer pass, or per-frame helper allocation is introduced.


## B3 — Shared Procedural Motion Helpers

**Status:** Integrated; CI follow-up open.
**PR:** https://github.com/xavirodriguez/ArcadeGames/pull/1246.
**Merge commit:** `237f3d96b1fd2f558b785125b8fc3af40ca12e3e`.
**Scope:** Pure normalized scalar easing shared by Out Run and Vertical Shmup.

### Evidence and change

- Out Run fog intensity and Vertical Shmup enemy hover-entry easing independently implemented the same clamped cubic smoothstep polynomial.
- Extracted the operation to `src/games/shared/motion/easing.ts` as `smoothstep01`.
- Both production consumers now use the shared pure, deterministic, allocation-free helper.
- Out Run retains its public `smoothstep` export as an alias, preserving existing consumers.

### Regression coverage

- Endpoints 0 and 1, midpoint 0.5, clamping outside [0, 1], and NaN propagation are covered by `src/games/shared/motion/__tests__/easing.test.ts`.

### Validation

- Merged PR E2E passed all 8 jobs; API documentation build passed.
- The game regression suite passed: 325 suites, 1,807 tests and 4 snapshots.
- The full CI job remained failed because the shared Core test job included the two B2 fixture failures. The helper's own test passed.
- The initial pre-merge CI also identified typecast-ratchet regressions in the Samurai test fixture and Out Run's RaceState singleton access. PR #1247 removes the six test `as never` assertions using a local typed registry and removes the `as any` by relying on registry inference. No baseline is changed.
- No local `pnpm run ci` or Jest execution is claimed.

### Non-goals

- No easing catalogue, tween framework, ECS component, animation runtime, scheduler phase, renderer dependency or gameplay timing change.
