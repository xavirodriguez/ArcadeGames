# Animation Evolution Ledger

## Working agreement

- One functional unit per PR, based on the latest `master`.
- Verify implementation before relying on documentation.
- Record only checks actually executed; do not infer CI success.
- Keep gameplay, sprite playback, presentation, Juice, VFX and rendering ownership separate.

## PR-A1 — Animation Clip Lifecycle

**Status:** Draft PR #1229 open; GitHub Actions checks running.  
**PR:** https://github.com/xavirodriguez/ArcadeGames/pull/1229.  
**Base:** `master` at `148893bec6429397b59c0e5114ad969144422fe0`.  
**Scope:** Hit & Run Samurai enemy only.

### Evidence

- `SamuraiAnimationSystems.ts` previously treated `frameIndex >= frames.length - 1` as completion for `hurt` and `attack`.
- `SpriteAnimatorComponent.finished` is the canonical non-looping completion signal.
- `stepSpriteAnimator` enters the last frame with `finished === false` and only sets `finished === true` after that frame's `frameDuration` has elapsed.
- `Schedule.ts` sorts systems by descending priority (`b.priority - a.priority`). For the Samurai, frame-rect sync (43) runs before SpriteAnimator playback (42), the legacy AnimationSystem (41), and state selection (40). The selector therefore observes the updated `finished` flag in the same presentation update.

### Change

- Samurai clip retention now checks `finished`, not whether the current frame is the final frame.
- The existing shared playback system, atlas definitions and animation timing remain unchanged.
- Sumi-e player selection is intentionally untouched; this PR is scoped to the Samurai enemy pilot.
- Regression tests cover the full final-frame duration for `hurt`, and attack retention through `Recovery`.
- The existing completed-hurt test now represents completion with `finished: true`, rather than synthesizing completion from `frameIndex`.

### Validation

- Local test execution: **not run** (the execution environment cannot resolve `github.com`, so the repository could not be cloned).
- Targeted Jest suite: pending GitHub Actions.
- Full CI: pending GitHub Actions.
- No baselines or snapshots changed.

### Pending

- Review the targeted Jest result and CI checks on the PR before marking A1 validated.
- Do not begin A2 until this PR is merged.
