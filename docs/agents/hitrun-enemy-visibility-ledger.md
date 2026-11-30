# Hit & Run — Enemy Visibility Ledger

Updated: 2026-11-30

## Incident

All Hit & Run enemies were invisible in gameplay (player partially masked early
on). No errors were logged. The samurai feature had shipped without executed
validation (`docs/hitandrun/SAMURAI_ENEMY_IMPLEMENTATION.md`).

## Confirmed root cause

**Double translation in the presentation layer.** The renderer backends
position the context at the entity's world position (minus camera) BEFORE
invoking a shape drawer:

- `packages/renderer-canvas/src/CanvasRenderer.ts` (`ctx.translate(x + voX, y + voY)` in the entity loop)
- `packages/renderer-skia/src/SkiaRenderer.ts` (`canvas.translate(x + voX, y + voY)` in the entity loop)

Every Hit & Run actor theme then translated AGAIN by the snapshot's absolute
world coordinates (`HitRunPresentationSession.ts` bridge
`renderGroundShadow`/`renderEntity`/`renderProjectile`, legacy
`HitRunThemeUtils.ts` helpers, `FantasyTheme`/`SumiETheme`/`TemplateTheme`
projectile paths). Actors were drawn at ≈`world + (world − camera)`. With the
belt camera following the player, enemies spawning ahead of the player landed
outside the viewport; the player's doubled position stayed partially on-screen
early in a run, masking the bug.

Executable evidence: `HitRunRenderComposition.test.ts` rendered a pooled enemy
at world (600, 400) with camera x=300 and recorded draw origins at (900, 800)
instead of (300, 400), in both themes and both backends.

### Hypotheses ruled out (with evidence)

- Shape `"sprite"` unregistered: false — both backends auto-register sprite
  drawers, and `HitRunEnemyPool.acquireEnemy` adds `Sprite` + `SpriteAnimator`.
- Queued mutations leaving `visible:false`: false — `World.mutateComponent` is
  immediate, not command-buffered.
- Interpolation off-screen: false — `getInterpolatedPosition(..., 1)` returns
  the current position; `prevX ?? currX`.
- Waves never firing: false — `HitRunSectionWaveSystem` fires on the first
  section (lastSectionIndex=-1); composition test confirms enemies enter
  `buildRenderPlan().entries`.

## Secondary defects fixed in the same pass

1. **Same-tick pool recycling hazard** (`HitRunEnemyPool.ts`):
   `deactivateEntity` queues removals (Hurtbox, Sprite, ...) during
   `world.isUpdating`; a same-tick `acquireEnemy` saw the components still
   present and skipped re-adding, so the flush stripped them afterwards
   (invincible enemy without Hurtbox; invisible samurai without Sprite).
   Fix: during `isUpdating`, queue unconditional `Hurtbox` re-add and
   unconditional Sprite/Animator removals; samurai Sprite/SpriteAnimator adds
   are queued (FIFO after any pending removal) instead of mutating in place.
2. **Silent sprite drawer failures** (`CanvasSpriteDrawer.ts`,
   `SkiaSpriteDrawer.ts`): every missing-asset/missing-component path returned
   silently, so a samurai with `SAMURAI_SPRITE_READY_RESOURCE=true` but an
   unusable image was invisible forever. Fix: after 30 consecutive failed
   frames the drawers render a visible magenta placeholder sized from
   `Render.size` and emit a throttled dev warning (once at threshold, then
   every 600 frames). Transient loading gaps (<30 frames) stay invisible.
   Failure counters are render-only state, never gameplay state.

## Duplication ratchet compliance

The first fix pass added identical local-space comments/blocks that grew
jscpd clones (+4 lines). Resolved by extracting shared structure instead of
updating the baseline:

- `drawThemedEntityWithHitFlash` now delegates to `drawThemeEntityContext`
  (single local-space context setup).
- `HitRunPresentationSession` bridge uses one `paintLocalEntityFrame` helper
  for `renderEntity` and `renderProjectile`.
- Redundant per-theme comments removed; the contract is documented once in
  `HitRunThemeUtils.ts`, `paintLocalEntityFrame`, and this ledger.

## Color-literals ratchet compliance

- The sprite-failure placeholder color lives in the sanctioned token layer:
  `SPRITE_FAILURE_PLACEHOLDER_COLOR` in `packages/core/src/theme/VisualTheme.ts`
  (exported via `theme/Theme`), consumed by both sprite drawers. No hex
  literals were added to the drawer files.
- `scripts/color-literals-baseline.json` was regenerated
  (`pnpm run colors:update-baseline`) ONLY because the duplication refactor
  shifted line numbers of three pre-existing literals in
  `HitRunPresentationSession.ts` (#000000 at 614→639, #ffffff at 641→661 and
  648→668). Total literals decreased 475→461; per-file ceilings and
  new-location detection remain fully enforced. No allowlist entries added.

## Contract (canonical)

- Shape drawers draw in LOCAL coordinates around the origin. The backend owns
  world→screen positioning (camera, letterbox, per-entity transform).
- Orientation (`facing` / mirror) is owned by the backend, which applies the
  entity `scaleX` before invoking the drawer. Themes must NOT re-apply `facing`:
  doing so cancels the mirror (`-1 * -1 = +1`) and a left-facing actor is drawn
  right-facing while gameplay still uses the left-facing transform.
- Writers of `Transform.scaleX` must set `dirty = true` when the value changes.
  The renderer reads the cached `worldScaleX`, which `HierarchySystem` only
  refreshes for dirty transforms; writing `worldScaleX` directly from gameplay
  code is forbidden.
- Presentation snapshots may carry world coordinates as metadata (depth,
  facing), but themes must not translate or scale by them.
- A sprite entity that cannot draw its image must become visibly diagnosable
  (placeholder + dev warning), never silently invisible.
- Pooled entities must own their lifecycle-critical components (Hurtbox) after
  the command-buffer flush, regardless of same-tick release/acquire ordering.

## Executable guards

| Guard | Location | Runs in |
|---|---|---|
| Renderer+drawer composition (both backends, both themes, draw-space origin) | `src/games/hitandrun/rendering/__tests__/HitRunRenderComposition.test.ts` | hitandrun Jest project |
| Theme local-space translation contract | `src/games/hitandrun/rendering/theme/__tests__/HitRunPresentationTheme.test.ts` ("draws entities in local space") | hitandrun Jest project |
| Facing mirrored exactly once (both backends, both themes) | `src/games/hitandrun/rendering/__tests__/HitRunRenderComposition.test.ts` ("facing" suite) | hitandrun Jest project |
| `scaleX` writers mark `dirty` so `worldScaleX` follows | `src/games/hitandrun/belt/__tests__/BeltFacing.test.ts` | hitandrun Jest project |
| Same-tick recycling (Hurtbox/Sprite post-flush) | `src/games/hitandrun/__tests__/HitRunEnemyPoolSameTick.test.ts` | hitandrun Jest project |
| Canvas sprite persistent-failure placeholder + reset + warn throttle | `packages/renderer-canvas/src/__tests__/CanvasSpriteDrawer.test.ts` | renderer-canvas Jest project |
| Skia sprite persistent-failure placeholder | `src/games/hitandrun/rendering/__tests__/HitRunSpriteFallbackSkia.test.ts` | hitandrun Jest project (renderer-skia has no standalone headless project) |
| End-to-end: ready-flag samurai with unusable asset is never invisible | `HitRunRenderComposition.test.ts` (last test) | hitandrun Jest project |

Commands:

```
pnpm exec jest --config src/games/hitandrun/jest.config.cjs --runInBand
pnpm exec jest --config packages/renderer-canvas/jest.config.cjs --runInBand
pnpm run check:agent-guardrails
pnpm run ci
```

## Status

- Root cause fix + guards: implemented and verified locally on 2026-11-29:
  - `pnpm exec jest --config src/games/hitandrun/jest.config.cjs --runInBand`
    → 52 suites / 201 tests passed.
  - `pnpm exec jest --config packages/renderer-canvas/jest.config.cjs --runInBand`
    → 2 suites / 15 tests passed.
  - `pnpm exec jest --config packages/core/jest.config.cjs --runInBand`
    → 142 suites / 792 tests passed (one timing-sensitive flake observed in an
    earlier run while a CI build competed for CPU; clean rerun passed).
  - `pnpm exec jest --config src/games/shared/jest.config.cjs --runInBand`
    → 96 suites / 591 tests passed.
  - `pnpm run ci` (build:core, gameplay-kit build, check:agent-guardrails,
    docs:check, typecheck:app) → passed.
  - `pnpm run sprites:validate` and `pnpm run sprites:build -- --check` → passed.
  - `pnpm run test:ci` (full Jest project suite, 24 projects) → 499/500 suites,
    2719/2720 tests passed. The single failure
    (`FlappyBirdGameplayPass.test.ts` near-miss glide recharge) is pre-existing
    on master: `git diff 8c07e3932..HEAD -- src/games/flappybird` is empty and
    the commit touches no code path used by that gameplay test. It is a
    geometry-expectation mismatch in the flappybird near-miss recharge,
    unrelated to this fix and left for a separate pass.
- Visual smoke on device/browser (both themes, both backends) still pending
  human review before declaring the integration fully validated.
- Deferred (registered debt, not part of this fix):
  - Mutable instance state in `HitRunSectionWaveSystem.lastSectionIndex` and
    `HitRunWaveSystem.telegraphedEventKeys`/`lastClearEventIndex` violates the
    no-mutable-system-state contract (rollback/replay risk).
  - `buildRenderPlan` has no viewport culling (performance only).
  - `SAMURAI_SPRITE_READY_RESOURCE=true` still only proves URI resolution, not
    decode success; the placeholder fallback now covers the gap visibly.
