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

**Status:** Implemented; PR validation pending.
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

- Tests authored in `HitRunSamuraiEnemy.test.ts`; execution and CI are pending.
- No snapshots or golden baselines changed.

### Deferred

- Additional impact polish beyond stagger-aware hurt/recovery is deferred.
- B shared procedural motion helpers.
- C animation composition.
- D Visual Lab integration.

### Closure

A2 is integrated. Its implementation and regression coverage are present on `master`; the remaining validation limitation is recorded above. A3 may proceed as a separate unit.
