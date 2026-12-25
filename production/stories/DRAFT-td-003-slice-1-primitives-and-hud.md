# DRAFT (TD-003-S1): Extract Flappy Bird pure visual primitives, HUD layout, and warp/particle dedup

> **Epic:** EP-002 (Dual Renderer) — Flappy Bird debt (`TD-003` Slice 1 of 6)
> **Status:** DRAFT (Pending `/story-readiness` & ID assignment)
> **Type:** refactor (Logic / Pure Rendering Helpers)
> **Priority:** P3
> **Estimate:** 1.5 days
> **Assignee:** gameplay-programmer
> **Reviewer:** lead-programmer
> **Created:** 2026-12-25

---

## Traceability

| Field | Value |
|-------|-------|
| **Debt ID** | `TD-003` (`docs/tech-debt-register.md`) — Slice 1 |
| **Spike spec** | `docs/specs/td-003-duplication-breakdown.md` § 6 & § 7 |
| **Gate** | `ST-018` (`src/games/flappybird/__tests__/FlappyRenderComposition.test.ts` — DONE) |
| **Guards** | `FlappyThemeArchitecture.test.ts`, `FlappyVisualCacheBounds.test.ts`, `pnpm run check:duplication` |

---

## Scope & Files Touched

1. **New:** `src/games/flappybird/rendering/FlappyVisualGeometry.ts`
   - Pure backend-neutral particle polygon vertices (`FLAPPY_SPARK_VERTICES`, `FLAPPY_SHARD_VERTICES`).
   - Pure sector banner geometry (`resolveSectorBannerRect(width)`).
   - Deterministic cache-key builder (`buildFlappyCacheKey(prefix, ...parts)`).
2. **New:** `src/games/flappybird/rendering/__tests__/FlappyVisualGeometry.test.ts`
   - Unit tests for vertex tuples, banner rect dimensions, and cache-key formatting.
3. **Modify:** `src/games/flappybird/rendering/FlappyBirdCanvasVisuals.ts` & `src/games/flappybird/rendering/FlappyBirdSkiaVisuals.ts`
   - Consume `FlappyVisualGeometry.ts` for `spark`/`shard` particle geometry, sector banner rect, and cache keys (preserving `getCachedCanvasGradient` / `getCachedSkiaShader` signatures and `FlappyThemeArchitecture.test.ts` export order).
4. **Modify:** `src/games/flappybird/rendering/FlappyBirdRenderUtils.ts`
   - Replace inline warp calculation in `resolveBackgroundWarpState` (`:320-332`) with `calculateWarpFactor(world)` from `FlappyBirdBackgroundData.ts`.
5. **Modify:** `src/games/flappybird/FlappyBirdGame.ts`
   - Import `spawnVisualParticle` directly from `./rendering/FlappyBirdParticles` instead of aliasing `spawnCanvasParticle` / `spawnSkiaParticle` from the two backend visual files.

## Acceptance Criteria

| AC | Criterion (binary) | Verification |
|----|--------------------|--------------|
| AC-01 | `FlappyVisualGeometry.ts` has zero DOM/Canvas/Skia imports and is consumed by both `FlappyBirdCanvasVisuals.ts` and `FlappyBirdSkiaVisuals.ts` | Static import check + Jest |
| AC-02 | `resolveBackgroundWarpState` delegates warp factor computation to `calculateWarpFactor(world)` with identical numeric output | `FlappyBirdRenderUtils.test.ts` |
| AC-03 | `FlappyBirdGame.ts` imports `spawnVisualParticle` from `./rendering/FlappyBirdParticles` (no backend visual imports for particle spawning) | `FlappyBird.test.ts` + grep |
| AC-04 | `FlappyRenderComposition.test.ts` (ST-018 4-cell matrix), `FlappyThemeArchitecture.test.ts`, `FlappyVisualCacheBounds.test.ts`, and full Flappy Jest suite pass | `pnpm exec jest --config src/games/flappybird/jest.config.cjs --runInBand` |
| AC-05 | `pnpm run check:duplication` (`<=` baseline), `pnpm run check:ratchet`, `pnpm run check:color-literals`, and `pnpm run check:agent-guardrails` pass | CI guardrail commands |

## Out of Scope

- Ground, Pipe, Bird, Megastructure, and Background layer extractions (Slices S2–S6).
- Fixing pre-existing Skia/Canvas visual parity bugs cataloged in `docs/specs/td-003-duplication-breakdown.md` § 4.
- Removing Flappy multiplayer (`ST-028`) or splitting god files (`TD-002` / `ST-027`).
