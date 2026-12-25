# TD-003 Breakdown Spike: Flappy Bird Canvas × Skia Duplication

> **Story:** `ST-026` (`TD-003-SPIKE`)
> **Debt ID:** `TD-003` (`docs/tech-debt-register.md`)
> **Gate:** `ST-018` (`src/games/flappybird/__tests__/FlappyRenderComposition.test.ts` — `DONE` 2026-12-18)
> **Date:** 2026-12-25
> **Status:** Complete (no production code modified)

---

## 1. Executive Summary & Measured Duplication Baseline

The `TD-003` entry in `docs/tech-debt-register.md` historically cites **~2,300 duplicated lines** across the 4 Flappy Bird visual files. Auditing the actual files and running `pnpm run check:duplication` (`jscpd`) clarifies what that figure represents:

| File | Total lines | Theme × Backend |
| --- | ---: | --- |
| `src/games/flappybird/rendering/FlappyBirdCanvasVisuals.ts` | 908 | Neon × Canvas2D |
| `src/games/flappybird/rendering/FlappyBirdSkiaVisuals.ts` | 877 | Neon × Skia |
| `src/games/flappybird/mods/officePaper/OfficePaperCanvasVisuals.ts` | 257 | Office Paper × Canvas2D |
| `src/games/flappybird/mods/officePaper/OfficePaperSkiaVisuals.ts` | 262 | Office Paper × Skia |
| **Combined total** | **2,304** | **All 4 cells** |

### Measured `jscpd` baseline (`pnpm run check:duplication`)

- **Repository baseline:** `1,499` duplicated lines (`0.92%`), `199` clones across `162,225` scanned lines (`scripts/duplication-baseline.json`).
- **Flappy Bird clones (`flappybird/`):** `15` clones (`132` clone-lines summed across pairs).
- **Clones involving the 4 visual files:** `10` clones (`~84` exact token-clone lines), split across Canvas↔Skia pairs and Neon↔OfficePaper same-backend pairs:

| Lines | File A | File B | Kind |
| ---: | --- | --- | --- |
| 11 | `OfficePaperSkiaVisuals.ts:167-177` | `FlappyBirdSkiaVisuals.ts:550-561` | Neon ↔ Office (Skia ground setup) |
| 10 | `OfficePaperCanvasVisuals.ts:177-186` | `OfficePaperSkiaVisuals.ts:171-180` | Canvas ↔ Skia (Office ground setup) |
| 10 | `OfficePaperSkiaVisuals.ts:126-135` | `FlappyBirdSkiaVisuals.ts:448-456` | Neon ↔ Office (Skia pipe rect/stroke) |
| 10 | `OfficePaperSkiaVisuals.ts:147-156` | `FlappyBirdSkiaVisuals.ts:487-495` | Neon ↔ Office (Skia pipe collar) |
| 9 | `OfficePaperCanvasVisuals.ts:116-124` | `FlappyBirdCanvasVisuals.ts:359-367` | Neon ↔ Office (Canvas near-miss text) |
| 8 | `OfficePaperCanvasVisuals.ts:131-138` | `OfficePaperSkiaVisuals.ts:110-116` | Canvas ↔ Skia (Office pipe context) |
| 8 | `OfficePaperCanvasVisuals.ts:175-182` | `FlappyBirdCanvasVisuals.ts:573-581` | Neon ↔ Office (Canvas ground setup) |
| 8 | `OfficePaperSkiaVisuals.ts:70-77` | `FlappyBirdSkiaVisuals.ts:274-281` | Neon ↔ Office (Skia bird context) |
| 7 | `OfficePaperCanvasVisuals.ts:110-116` | `FlappyBirdCanvasVisuals.ts:351-357` | Neon ↔ Office (Canvas near-miss guard) |
| 7 | `FlappyBirdCanvasVisuals.ts:85-91` | `FlappyBirdSkiaVisuals.ts:203-209` | Canvas ↔ Skia (particle loop header) |
| 6 | `FlappyBirdCanvasVisuals.ts:398-403` | `FlappyBirdSkiaVisuals.ts:419-424` | Canvas ↔ Skia (pipe draw header) |
| 6 | `FlappyBirdCanvasVisuals.ts:809-814` | `FlappyBirdSkiaVisuals.ts:777-781` | Canvas ↔ Skia (starfield loop) |

**Why `jscpd` under-reports `TD-003`:** Most duplication across Canvas2D and Skia is **semantic/structural**, not token-identical. Identical polygon coordinates, gradient stop positions, megastructure shapes (`megaIndex 0..7`), stripe spacing, grid loops, and cache-key formatting are expressed with different API calls (`ctx.fillRect` / `ctx.arc` vs `skCanvas.drawRect(Skia.XYWHRect(...))` / `paint.setShader(...)`), so `jscpd` sees distinct tokens.

---

## 2. What Is Already Extracted vs. Why Duplication Persists

### Already extracted (do not re-extract)

- `src/games/flappybird/rendering/FlappyBirdRenderUtils.ts` (479 lines): `resolveFlappyBirdDrawContext`, `resolveFlappyPipeDrawContext`, `maybeSpawnBackgroundDebris`, `resolveGlideEnergyState`, `resolveSectorEventInfo`, `resolveBackgroundWarpState`, `resolveFlappyBackgroundSetup`, `maybeSpawnLaserGateSparks`, `computeFlappyNebulaPos`, `computeWarpLines`, `resolveFlappyVfxColors`.
- `src/games/flappybird/rendering/FlappyBirdBackgroundData.ts` (154 lines): `calculateWarpFactor`, `calculateMegastructureData`, `calculateGroundHazardFlicker`, `calculateScenarioTransitionOverlay`, `SCENARIO_THEMES`.
- `src/games/flappybird/rendering/FlappyBirdMissionHUD.ts` (9 lines) & `FlappyBirdSkiaMissionHUD.ts` (9 lines): already unified via `createCanvasMissionHUD()` / `createSkiaMissionHUD()` in `src/games/shared/rendering/SharedMissionHUD.ts`.
- `src/games/flappybird/rendering/FlappyBirdSpriteAssets.ts`, `FlappyBirdParticles.ts`, `FlappyStarfieldCache.ts`, `FlappyLruCache.ts`.
- `src/games/shared/rendering/geometry.ts` (`calculateSquashAndStretch`, `calculateBirdTiltAngle`, `calculateFlappyPipeGeometry`, `calculateScreenVignetteGeometry`, `calculateStarTrailLength`), `ProceduralShapeUtils.ts` (`computeFlappyThrusterFlame`), `DrawAdapter.ts` (`IDrawAdapter`).

### Why duplication persists

1. Existing helpers stop at **entity-level context** (`width`, `capYOffset`, `angleRad`), leaving **sub-shape geometry, gradient stop tables, cache keys, and layer ordering** inside each backend file.
2. **8 megastructures (`megaIndex 0..7`)** are imperatively hand-drawn twice (~112 lines Canvas + ~114 lines Skia) instead of sharing a declarative primitive list.
3. **OfficePaper** shares zero pure geometry/palette layout helpers between `OfficePaperCanvasVisuals.ts` and `OfficePaperSkiaVisuals.ts`.
4. Minor collateral duplication: `resolveBackgroundWarpState` (`FlappyBirdRenderUtils.ts:320-332`) repeats `calculateWarpFactor` (`FlappyBirdBackgroundData.ts:21-30`), and `FlappyBirdGame.ts:37-38,378` aliases `spawnVisualParticle` twice (`spawnCanvasParticle` / `spawnSkiaParticle`).

---

## 3. Complete Duplication Inventory (Theme × Backend × Family)

| Family | Neon · Canvas (`FlappyBirdCanvasVisuals.ts`) | Neon · Skia (`FlappyBirdSkiaVisuals.ts`) | Office · Canvas (`OfficePaperCanvasVisuals.ts`) | Office · Skia (`OfficePaperSkiaVisuals.ts`) | Pure Extract Candidates | Must Stay in Backend Drawers |
| --- | --- | --- | --- | --- | --- | --- |
| **HUD (Glide bar & Sector banner)** | `:53-82`, `:896-906` | `:178-201`, `:869-875` | Reuses `drawCanvasGlideEnergyBar` (`:255`) | Reuses `drawSkiaGlideEnergyBar` (`:260`) | Glide bar border/label specs, sector banner rect (`y=10, h=22`). *(Mission HUD already shared.)* | `ctx.fillRect`/`fillText` vs `skCanvas.drawRect` |
| **Visual Particles** | `:85-131` | `:146-176`, `:203-254` | Reuses `drawCanvasVisualParticles` (`:254`) | Reuses `drawSkiaVisualParticles` (`:259`) | Normalized `spark` diamond & `shard` polygon vertices, stroke widths | `SkPath` caching (`diamondSparkPath`, `shardPolyPath`), radians vs degrees rotation |
| **Bird** | `:163-378` (`drawFlappyBird`, `drawArrowheadPath`) | `:256-413` (`getArrowheadPath`, `drawSkiaFlappyBird`) | `:20-124` (`drawPaperAirplaneDetails`, `drawOfficePaperBird`) | `:20-104` (`drawSkiaPaperAirplane`, `drawSkiaOfficePaperBird`) | `arrowhead` polygon, `paperAirplane` 3 wing/crease polygons + outline + fold, trail/flame/cockpit/near-miss layout & cache keys | `CanvasGlowCache` offscreen blur vs `SkShader` linear gradient + `SkPath` |
| **Pipe** | `:380-568` (`applyPipeGradientStops`, `drawFlappyPipe`) | `:106-123`, `:415-548` (`resolvePipeGradientColors`, `drawSkiaFlappyPipe`) | `:129-170` (`drawOfficePaperPipe`) | `:106-165` (`drawSkiaOfficePaperPipe`) | Gradient color/stop tables per variant & theme, crack polyline, rust rect, rivets, collar clip rect, beacon & laser coords | `createLinearGradient` / `CanvasGlowCache` vs `Skia.Shader.MakeLinearGradient` / `MakeTwoPointConicalGradient`, `drawImageRect` flip |
| **Ground** | `:573-644` (`drawFlappyGround`) | `:550-613` (`drawSkiaFlappyGround`) | `:175-206` (`drawOfficePaperGround`) | `:167-207` (`drawSkiaOfficePaperGround`) | Ground dimensions (`height=40`, `hazardHeight=8`, `deskTrim=3`), gradient specs, stripe offset & step math | `ctx.clip()` + parallelogram fill vs Skia `drawLine` / `drawRect` |
| **Background & Megastructures** | `:646-908` (`drawCanvasMegastructure`, `scrollingScreenBackgroundEffect`, `scrollingViewportBackgroundEffect`) | `:615-877` (`drawSkiaMegastructure`, `scrollingSkiaScreenBackgroundEffect`, `scrollingSkiaViewportBackgroundEffect`) | `:211-257` (`scrollingOfficePaper*`) | `:209-262` (`scrollingSkiaOfficePaper*`) | Declarative `MegastructurePrimitive[]` for `megaIndex 0..7`, star speed/color/trail, Office grid `20px` offsets, scanline `y += 3`, vignette spec | `arc` (rad) vs `addArc` (deg), `SkShader` vs `CanvasGradient`, single `updateVisualParticles()` call in viewport pass |

---

## 4. Parity Discrepancies & Bugs Uncovered (Out of Scope for Behavior-Preserving Slices)

> [!IMPORTANT]
> Per **AC-03**, all `TD-003` slices must be **behavior-preserving by construction**. The following pre-existing divergences between Canvas and Skia must be tracked as **separate bug/parity follow-ups**, never silently altered inside a refactor slice:

1. **`FlappyBirdSkiaVisuals.ts:256-272` (Bug):** `getArrowheadPath(size)` caches a single `cachedArrowheadPath` ignoring `size`. Calling `getArrowheadPath(size + 2)` for the danger pulse at `:400` returns the un-expanded `size` path.
2. **`FlappyBirdSkiaVisuals.ts:390` (Bug):** Cockpit outline `drawOval` passes width `size * 0.36` instead of `size * 0.7` (compare fill at `:385` and Canvas at `:316`).
3. **`FlappyBirdSkiaVisuals.ts:757` (Parity):** Nebula conical gradient uses `[neb.colorHex, neb.colorHex, colors.backgroundDark]` instead of `[colorHex, hexToRgba(colorHex, 0.4), hexToRgba(backgroundDark, 0)]` (Canvas `:795-797`).
4. **`FlappyBirdCanvasVisuals.ts:500` vs `FlappyBirdSkiaVisuals.ts:499` (Cache churn):** Beacon halo key uses `0.1` quantization in Canvas vs `.toFixed(2)` in Skia.
5. **`FlappyBirdCanvasVisuals.ts:616-642` vs `FlappyBirdSkiaVisuals.ts:597-611` (Parity):** Neon ground hazard stripes differ (clipped `12px` parallelograms with `24px` period + bottom border in Canvas vs `4px` stroked lines with `20px` period and no bottom border in Skia).
6. **Feature gaps in Skia vs Canvas:**
   - Neon Skia omits: `isDyingGlitch`, `NEAR_MISS +50`, hull centerline stroke, cockpit highlight/shadow, danger-pulse glow, `globalOpacity` on trail, pipe collar rivets/bevel/pillar panel lines, `sectorInfo.bannerText`, and `"THRUST OVERHEAT"` label.
   - OfficePaper Skia omits: `NEAR_MISS +50` (`OfficePaperCanvasVisuals.ts:112-122`) and `globalOpacity` (`OfficePaperCanvasVisuals.ts:91`).

---

## 5. Mandatory Guards & Constraints for Every Slice

1. **ST-018 Matrix (`src/games/flappybird/__tests__/FlappyRenderComposition.test.ts`):** 16 tests covering `canvas/skia × neon/office-paper`, `world − camera`, `VisualOffset` shake, bare-function rejection, and letterboxed viewport. Must pass after every slice.
2. **`FlappyThemeArchitecture.test.ts:50-69` (Static source-slicing invariant):**
   - Reads the 4 visual files as strings, slices between `export const <screenEffect>` and `export const <viewportEffect>`, and asserts `screenPass` does **not** call `updateVisualParticles()` / `draw*VisualParticles` / `draw*GlideEnergyBar`, while `viewportPass` calls `updateVisualParticles()` **exactly once**.
   - Keep these exports, their relative order, and the single `updateVisualParticles()` call intact in all 4 files.
3. **`FlappyVisualCacheBounds.test.ts`:** Preserves `getCachedCanvasGradient`, `resetFlappyCanvasGradientCache`, `getCachedSkiaShader`, and `resetFlappySkiaShaderCache` signatures and LRU cap `40`.
4. **`FlappySpritePreloadFailure.test.ts` & `FlappyBirdSpriteIntegration.test.ts`:** Preserves `reportSpriteDrawFailure` and 30-frame magenta placeholder behavior.
5. **Ratchets (`docs/TECHNICAL_DEBT_RATCHETS.md`):**
   - `scripts/duplication-baseline.json`: update only via `pnpm run duplication:update-baseline` when dup lines strictly decrease.
   - `scripts/typecast-baseline.json`: `FlappyBirdSkiaVisuals.ts` has `1` `as unknown`; never increase.
   - `scripts/color-literals-ratchet.mjs`: `OfficePaperCanvasVisuals.ts` and `OfficePaperSkiaVisuals.ts` are on `COLOR_LITERAL_ALLOWLIST`. Do not broaden directory prefixes; if OfficePaper color literals move into a shared palette helper, either move tokens into `src/theme/` or update the allowlist with an explicit justification.
6. **TD-002 / ST-027 & ST-028 Coordination:** Do not fold `FlappyBirdGame.ts` / `src/app/flappybird/index.tsx` god-file splits (`TD-002`) or multiplayer removal (`ST-028`) into `TD-003` slices. Note file overlaps only.

---

## 6. Story-Sized Slice Roadmap (Each ≤ 3 Dev-Days)

```mermaid
flowchart LR
  ST018["ST-018 (DONE)\nComposed Render Net"] --> S1["S1: Pure Helpers,\nParticles, HUD & Keys\n(1.5d · Low Risk)"]
  S1 --> S2["S2: Ground + Hazard\nNeon & OfficePaper\n(1.0d · Low Risk)"]
  S1 --> S3["S3: Pipe Specs, Variants\n& Beacons\n(2.0d · Med Risk)"]
  S1 --> S4["S4: Bird Geometry\nNeon + Paper Plane\n(2.0d · Med Risk)"]
  S1 --> S5["S5: Megastructures 0..7\nDeclarative Primitives\n(1.5d · Low-Med Risk)"]
  S5 --> S6["S6: Background Layers\nStars, Grid, Vignette\n(1.5d · Med Risk)"]
```

| Slice | Scope | Files Touched | Shared Backend-Neutral Contract | Est. | Regression Dependency | Expected Ratchet / Metric Delta |
| --- | --- | --- | --- | ---: | --- | --- |
| **S1** *(Ready for `/story-readiness`)* | Particles (`spark`/`shard`), Glide/Sector HUD specs, `calculateWarpFactor` dedup, `spawnVisualParticle` alias cleanup, cache-key helpers | **New:** `FlappyVisualGeometry.ts` + unit test; **Mod:** `FlappyBirdCanvasVisuals.ts`, `FlappyBirdSkiaVisuals.ts`, `FlappyBirdRenderUtils.ts`, `FlappyBirdGame.ts` | `PARTICLE_SPARK_POLYGON`, `PARTICLE_SHARD_POLYGON`, `resolveGlideBarRects()`, `buildFlappyCacheKey()` | **1.5 d** | `ST-018` + `FlappyBirdRenderUtils.test.ts` + new unit test | Removes `7L` exact clone in particle loop + `calculateWarpFactor` dup; `0` color-literal / typecast impact |
| **S2** | Ground (Neon + OfficePaper) | `FlappyVisualGeometry.ts`, 4 visual files | `FLAPPY_GROUND_DIMENSIONS`, `computeGroundStripeOffsets()`, `resolveNeonGroundHazardSpec()`, `resolveOfficeGroundSpec()` | **1.0 d** | `ST-018` (4-cell placement + shake) + unit test | Removes `~29L` exact clones across 4 `draw*Ground` functions |
| **S3** | Pipe (Neon + OfficePaper) | **New:** `FlappyPipeLayout.ts` + unit test; **Mod:** 4 visual files | `resolvePipeGradientStops()`, `resolvePipeVisualPlan(pipeCtx, theme)` (crack, rust, rivets, collar clip, beacon, laser) | **2.0 d** | `ST-018` + `FlappySpritePreloadFailure.test.ts` + unit test | Removes `~35L` exact clones across pipe drawers + large structural reduction |
| **S4** | Bird (Neon interceptor + Office paper plane) | **New:** `FlappyBirdGeometry.ts` + unit test; **Mod:** 4 visual files | `getArrowheadVertices(size)`, `getPaperAirplanePolygons(size)`, `resolveBirdTrailLayout()`, `resolveNearMissOverlay()` | **2.0 d** | `ST-018` + `FlappyBirdOfficeTheme.test.ts` + unit test | Removes `~25L` exact clones across bird drawers; isolates `getArrowheadPath` for separate bugfix |
| **S5** | Megastructures (`megaIndex 0..7`, Neon) | **New:** `FlappyMegastructurePrimitives.ts` + unit test; **Mod:** `FlappyBirdCanvasVisuals.ts`, `FlappyBirdSkiaVisuals.ts` | `buildMegastructurePrimitives(data): MegastructurePrimitive[]` (`rect` \| `circle` \| `arc` \| `polygon`) + beacon coord | **1.5 d** | `ST-018` + `FlappyThemeArchitecture.test.ts` + unit test | Eliminates ~220 structural lines (112 Canvas + 114 Skia → 1 data builder + ~25L interpreter per backend) |
| **S6** | Background layers (stars, warp, Office grid, scanlines, vignette) | **New:** `FlappyBackgroundPlan.ts` + unit test; **Mod:** 4 visual files | `computeStarDrawSpecs()`, `computeOfficeGridLines()`, `resolveVignetteSpec()`, `resolveScanlineYs()` | **1.5 d** | `ST-018` + `FlappyThemeArchitecture.test.ts` + `FlappyStarfieldCache.test.ts` | Removes `~6L` exact star-loop clone + major structural reduction in screen/viewport effects |

**Total estimated effort:** `9.5 dev-days` across 6 independently shippable slices (max `2.0 dev-days`).

---

## 7. Slice 1 Draft Spec (Ready for `/story-readiness`)

> Also mirrored in `production/stories/DRAFT-td-003-slice-1-primitives-and-hud.md` (unnumbered draft pending `/story-readiness` & sprint slot allocation).

### Goal
Extract the lowest-risk, pure geometry/layout/key primitives shared between `FlappyBirdCanvasVisuals.ts` and `FlappyBirdSkiaVisuals.ts` without changing any visual output, cache eviction behavior, or `FlappyThemeArchitecture` invariants.

### Scope
1. Create `src/games/flappybird/rendering/FlappyVisualGeometry.ts`:
   - `FLAPPY_SPARK_VERTICES` (normalized unit diamond `[[0.8, 0], [0, -0.2], [-0.8, 0], [0, 0.2]]`, scaled by `size` in Canvas and matching Skia `scale` factor) and `FLAPPY_SHARD_VERTICES`.
   - `resolveSectorBannerRect(width: number)` (`{ x: 0, y: 10, width, height: 22 }`).
   - `buildFlappyCacheKey(prefix: string, ...parts: Array<string | number | boolean>)` for deterministic gradient/shader cache keys.
2. Deduplicate `resolveBackgroundWarpState` (`FlappyBirdRenderUtils.ts:320-332`) to call `calculateWarpFactor(world)` from `FlappyBirdBackgroundData.ts:21-30`.
3. Clean up `FlappyBirdGame.ts:37-38,378` so it imports `spawnVisualParticle` directly from `./rendering/FlappyBirdParticles` instead of aliasing the same function twice via Canvas/Skia visuals.
4. Add `src/games/flappybird/rendering/__tests__/FlappyVisualGeometry.test.ts` covering vertex arrays, banner rect, and cache key formatting.

### Acceptance Criteria (Draft)
- **AC-01:** `FlappyVisualGeometry.ts` exports pure, zero-DOM/zero-Skia geometry & key helpers; both Canvas and Skia particle/HUD paths consume them.
- **AC-02:** `resolveBackgroundWarpState` reuses `calculateWarpFactor(world)` with identical output.
- **AC-03:** `FlappyBirdGame.ts` imports `spawnVisualParticle` directly from `FlappyBirdParticles.ts` without changing particle spawn behavior.
- **AC-04:** `ST-018` (`FlappyRenderComposition.test.ts`), `FlappyThemeArchitecture.test.ts`, `FlappyVisualCacheBounds.test.ts`, full Flappy Jest suite, `pnpm run check:duplication` (strictly `<=` baseline), and `pnpm run check:agent-guardrails` all pass.
- **AC-05:** Zero visual change; `scripts/typecast-baseline.json` and `scripts/color-literals-baseline.json` do not increase.
