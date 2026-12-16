# TD-010A Evidence — Composed renderer+drawer tests (Flappy, both backends × both themes)

**Date:** 2026-12-16
**Story:** `production/stories/TD-010A-flappy-composed-renderer-tests.md`
**Register item:** TD-010 (slice)

## Deliverables

- `src/games/flappybird/__tests__/FlappyRenderComposition.test.ts` (new, 5 tests)
- `src/games/flappybird/jest.skiaStub.cjs` (new; Node has no native Skia)
- `src/games/flappybird/jest.config.cjs` (moduleNameMapper: renderer-canvas, renderer-skia, skia stub)

## Coverage

| AC | How verified |
|----|--------------|
| AC-01 | Real `CanvasRenderer`/`SkiaRenderer` + real `neonThemeModule`/`officePaperThemeModule` drawers (bird, pipe, ground) |
| AC-02 | `describe.each` over neon + office-paper × Canvas + Skia |
| AC-03 | Matrix tracker asserts origin = world − camera, and doubled origin absent |
| AC-04 | Negative check test: a deliberately double-translating drawer produces the doubled origin |
| AC-05 | Full Flappy Jest project green; no production code changed |

## Commands and results

| Command | Result |
|---------|--------|
| `pnpm exec jest --config src/games/flappybird/jest.config.cjs --runInBand __tests__/FlappyRenderComposition.test.ts` | PASS — 5/5 |
| `pnpm exec jest --config src/games/flappybird/jest.config.cjs --runInBand` | PASS — 16 suites / 102 tests |
| `pnpm run check:ratchet` | PASS (after removing test casts) |
| `pnpm run check:agent-guardrails` | FAIL at `color-literals` — pre-existing committed literal `packages/games/src/asteroids/systems/AsteroidInputSystem.ts:232` (`#00f0ff`), file unmodified by this work; count 460 = baseline 460 |
| `pnpm run typecheck:app` | FAIL — 315 pre-existing errors (e.g. `src/games/vertical-shmup/presentation/*`), none in `flappybird` |

## Notes

- ESM Jest does not hoist `jest.mock`, so Skia is stubbed via `moduleNameMapper` (the repo's HitRun precedent).
- The neon bird trail renders into an offscreen glow canvas; a fake `document` supplies a full 2D context (same pattern as `FlappyBirdSpriteIntegration.test.ts`).
