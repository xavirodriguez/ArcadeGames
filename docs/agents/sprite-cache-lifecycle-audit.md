> **Current implementation note — 22 December 2026, PR #1314 branch.** The T0/T2 findings below describe the historical state before T1/T2/T3 implementation and are not the live contract. The current contract is: 76 shared registry sheets (58 existing generated + 18 migrated manual), generated from the existing pipeline; Canvas/Skia drawers are cache-only; all audited consumers preload at initialization; Sea Dragon/Ghost Galleon use the shared Skia loader; registry replacement/reset invalidates backend caches. See `src/games/shared/sprites/README.md` for current usage and `docs/SPRITE_SYSTEM_AGENT_GUIDE.md` for source-manifest instructions. Native Skia parity and approved Asteroids gameplay art remain unverified/blocked.

# Sprite cache lifecycle audit — T0 baseline and T2 consolidation

**Repository:** `xavirodriguez/ArcadeGames`  
**Base:** `master` at `3e4b7460dd499d120254c5e2e3788628f906514e` (2026-12-22)  
**Work branch:** `chore/sprite-cache-characterization-t0`  
**Scope:** preserve the T0 baseline findings and record the T2 loader consolidation. T2 changes internal cache ownership while retaining the existing SpriteDrawer entry points.

## Executive result

At the T0 baseline, Canvas and Skia already had independent decoded-image caches, pending-promise maps and failure sets; numeric Expo module resolution was shared. T2 has now consolidated the six backend maps into two typed loader instances, preserving independent decoded images and pending work while adding explicit generation-safe invalidation.

T0 adds two executable characterization tests to `SpriteDrawer.test.ts`. It does not claim that Skia decoding, cache disposal or stale-completion races are fully covered; those remain explicit T2 work.

## 1. Runtime inventory

### 1.1 Registry and image loading are separate owners

- `SpriteRegistry` owns the sheet definitions in a module-level `Map<string, SpriteSheetDef>`.
- `SpriteRegistry.init()` registers `SPRITE_SHEET_CATALOG` once. `register(def)` replaces the definition stored under the same id.
- `SpriteDrawer` owns decoded image resources and load bookkeeping. It looks up the current definition by id when a preload starts.
- `AssetLoaderAdapter.loadSpriteSheetWithAssetLoader()` is a separate bridge: it awaits the ECS `AssetLoader`, then registers a copy of the definition with the resolved URI.

**Important boundary:** registry registration/reset does not call into `SpriteDrawer` to invalidate an image, pending request or failure entry. `resetForTest()` clears only registry definitions and registry warning state. The decoded caches are module-local to `SpriteDrawer`.

### 1.2 Cache structures in `SpriteDrawer.ts`

| Structure | Key/value | Ownership |
|---|---|---|
| `canvasImageCache` | sheet id → `HTMLImageElement \| HTMLCanvasElement` | Canvas decoded image |
| `canvasPendingLoads` | sheet id → `Promise<void>` | Canvas in-flight request |
| `canvasFailedLoads` | sheet id | Canvas failure marker |
| `skiaImageCache` | sheet id → `SkImage` | Skia decoded image |
| `skiaPendingLoads` | sheet id → `Promise<void>` | Skia in-flight request |
| `skiaFailedLoads` | sheet id | Skia failure marker |
| `expoAssetResolutionCache` | numeric Metro module id → `Promise<Asset>` | Shared Expo resolution/download |
| `spriteDrawFailureCounts` | backend + sheet id → frame count | Diagnostic placeholder threshold |

The six requested cache structures exist today. The shared Expo-resolution promise cache and diagnostic counter are additional state and must not accidentally be folded into a backend-specific decoded-image cache.

### 1.3 Derived load-state contract

Both `getCanvasSpriteLoadState()` and `getSkiaSpriteLoadState()` derive a state in this precedence order:

1. `unregistered`: the registry does not contain the sheet id.
2. `ready`: the backend image cache contains a decoded image.
3. `loading`: that backend has a pending promise.
4. `failed`: that backend's failure set contains the id.
5. `not-loaded`: registered but no backend request/image/failure exists.

The state is not stored separately. Canvas and Skia can therefore report different states for the same sheet id.

### 1.4 Source resolution and decoding

- A string source is used directly as a URI.
- A numeric source uses `resolveExpoAsset()`; the resulting asset/download promise is shared by module id.
- An object source uses `uri` / `localUri`.
- Canvas prefers `Asset.uri` then `Asset.localUri`; Skia prefers `Asset.localUri` then `Asset.uri`.
- Each backend decodes the URI into its own platform image type. No decoded image object crosses the Canvas/Skia boundary.
- Canvas resolves without changing state when the global `Image` constructor is unavailable.
- Skia resolves without changing state when the Skia runtime is unavailable.

That last pair means a resolved preload promise does **not** always mean the sheet reached `ready`. Callers that need readiness must check the corresponding load state or image getter.

## 2. Observed lifecycle behavior at the T0 baseline (before T2)

| Operation | Current behavior |
|---|---|
| Preload an unregistered id | Resolves as a no-op; state remains `unregistered`. |
| Preload an already-ready id | Resolves as a no-op. |
| Preload an id already marked failed | Resolves as a no-op; the failure remains recorded. |
| Start a second preload while the same backend is pending | Reuses the same underlying in-flight decode for that id/backend. The exported `async` preload function may return distinct promise wrappers, so callers must assert one decode attempt rather than promise-reference identity. |
| Successful Canvas/Skia decode | Stores the decoded image and removes the pending entry in `finally`. |
| Failed Canvas/Skia decode | Marks only that backend failed and removes its pending entry in `finally`. The caller's preload promise rejects. |
| Retry a registered id | Clears the selected backend's failure marker, starts/joins its preload, and awaits selected backends. Unknown ids throw. |
| Retry while a request is still pending | Joins the existing request; it does not cancel or create a second decode. |
| `preloadAllSpriteSheets()` | Starts selected backend requests but catches each failure; the aggregate promise does not report individual failures. |
| `drawSpriteCanvas/Skia()` cache miss | Returns `false` without I/O; the caller must keep its procedural fallback visible. |
| `setSkiaImage(id, image)` | Writes the Skia cache and clears the Skia failure marker. It does not cancel or invalidate an existing pending decode. Passing `null` deletes the image but does not change pending/failure state. |

### Characterization tests added in T0

- Concurrent Canvas requests for one sheet expose `loading`, share one image attempt, and both receive the controlled rejection. The initial assertion incorrectly compared wrapper-promise identity; the test was corrected to assert the single underlying attempt.
- A Canvas failure does not mark the same sheet as failed in Skia. This test runs with Skia unavailable; it verifies state isolation and the unavailable-runtime no-op, **not** native Skia decoding.

Existing tests also cover Canvas retry after failure, retry rejection for unknown ids, and the non-throwing behavior of `preloadAllSpriteSheets()`.

## 3. Integration map

| Integration | Current responsibility / implication |
|---|---|
| `SpriteAssetProviders.ts` | Adapts the shared caches to presentation painters. It deduplicates ids at the provider boundary, rejects unregistered ids before loading, then checks the backend state after preload and reports failures. |
| `CanvasVisualSceneRenderer.ts` / `SkiaVisualSceneRenderer.ts` | Consume the shared drawer and per-backend load state for resolved visual scenes. Preload is delegated to the shared drawer rather than creating scene-owned image caches. |
| Flappy Bird Canvas/Skia drawers | Read shared backend images and load states; retain renderer-specific fallback behavior. |
| Vertical Shmup, Flappy Bird and Tower Defense boot paths | Call `SpriteRegistry.init()` and use `preloadAllSpriteSheets()` for selected assets/backends. Their startup code must not treat a settled aggregate preload as proof that every sheet is ready. |
| Space Invaders Sea Dragon / Ghost Galleon | Use the shared `preloadSpriteSheetSkia()` loader through NauticalTheme initialization; no separate Expo/Skia decoder remains. Procedural fallbacks remain active until the cache is ready. |
| ECS `AssetLoaderAdapter` | Loads through the ECS asset provider before updating `SpriteRegistry`; it does not populate the shared Canvas/Skia decoded caches itself. |

The former Space Invaders module-level Skia promises were removed in T3. NauticalTheme starts both backend preloads during drawer registration; its aggregate preload intentionally absorbs individual sheet failures, so drawers must retain their procedural fallbacks.

## 4. Gaps and race conditions identified at T0 (addressed in T2 below)

### P0 — Cache identity is only the sheet id

The decoded caches and pending maps use `sheetId` as the complete identity. Re-registering a definition under the same id does not invalidate a previously decoded image or an in-flight request. A late completion can therefore populate the cache for a definition that is no longer current. `SpriteRegistry.resetForTest()` also cannot guarantee a clean loader lifecycle.

**Decision needed:** define replacement semantics. Either registry changes are immutable after runtime initialization, or the registry/loader must expose a coordinated invalidation/version boundary.

### P0 — External Skia image writes do not arbitrate with pending shared loads

`setSkiaImage()` writes the cache immediately but leaves `skiaPendingLoads` intact. A previously started shared Skia decode can complete later and overwrite the externally supplied image. The current module exposes no generation token, cancellation or last-writer policy.

**Decision needed:** establish one owner for each Skia sheet load or add a generation/ownership rule so stale work cannot overwrite a newer image.

### P1 — Draw functions still initiate I/O

On a cache miss, both `drawSpriteCanvas()` and `drawSpriteSkia()` return `false` without starting I/O. Flappy Bird, Echo Runner, Hit & Run, Tower Defense, Space Invaders, Vertical Shmup and visual-scene consumers start preloads at their owning initialization boundary. Their procedural fallbacks remain responsible for the first frame and load failures.

### P1 — Multiple preload policies coexist

- `preloadAllSpriteSheets()` intentionally absorbs per-sheet failures.
- `PresentationSpriteAssetProvider.preload()` checks state after all preload promises settle and throws when a backend failed.
- Game-local Space Invaders helpers use a sticky module-level promise and swallow failures.
- ECS `AssetLoader` integration has its own readiness path.

T2 must preserve explicit error reporting for callers that require it; do not make a generic loader silently swallow errors just because one convenience API currently does.

### P1 — Skia lifecycle is not exercised by the main drawer test

`SpriteDrawer.test.ts` mocks `Skia: null`, so it cannot cover successful Skia decoding, Skia rejection, Canvas/Skia simultaneous progress, or the `setSkiaImage()` race. The presentation-provider tests mock the drawer functions and test adapter behavior, not the underlying Skia cache implementation.

T2 should add a focused Skia loader test with a typed fake runtime and independent deferred decode promises. Avoid loading the real native module in the Canvas-only test environment.

### P1 — Cache cleanup / resource ownership is unspecified

There is no public clear/dispose API for decoded images, no link from registry replacement to cache invalidation, and no documented owner for releasing Skia resources when scenes or game instances are destroyed. T2 should define the minimum safe cleanup contract before adding eviction/LRU complexity.

## 5. T2 design constraints (implemented in section 6)

The next implementation should preserve these verified behaviors:

1. Separate decoded image state for Canvas and Skia.
2. Shared resolution/download for numeric Expo module ids, unless an evidence-based reason requires separate ownership.
3. One in-flight decode per sheet id and backend.
4. Explicit states with a documented transition table; a resolved no-op must not be confused with `ready`.
5. Retry that clears only the selected backend's failure state and does not invalidate another backend's valid image.
6. A deterministic arbitration rule for `setSkiaImage`, definition replacement, retry and stale async completions.
7. An explicit error policy: low-level preload rejects; convenience bulk preload may absorb errors only if it exposes resulting state to the caller.
8. No decoded platform image crosses backend boundaries.
9. Existing exported functions and current consumers remain compatible during migration.
10. Draw-path loading is retained until T3 has migrated and verified every dependent consumer.

## 6. T2 implementation

### Shared loader

- Added `SpriteAssetLoader<TImage>` with decoder injection; Canvas and Skia each use a separate instance.
- The loader owns image, pending, failure and generation state per asset id. It returns the same in-flight promise from the loader instance, ignores stale completions after `setImage()` / `invalidate()`, and only a matching request token may clear its pending entry.
- `retry()` joins a pending request, retains a ready image, or retries a failed/not-loaded key.
- `setImage(id, image|null)` starts a new generation and detaches older pending work; it does not dispose platform images because ownership/disposal semantics are not yet defined.
- `SpriteRegistry.subscribe()` notifies cache owners when a registered definition is replaced or the test registry is reset. SpriteDrawer invalidates both backend loader instances on those events.
- Existing exports (`preloadSpriteSheetCanvas/Skia`, `retrySpriteSheetLoad`, image getters, state getters, `setSkiaImage`) remain available. Draw-path lazy loading was removed in T3.

### Added T2 regression coverage

- Generic loader state transitions, true same-promise deduplication at the loader boundary, failure/retry recovery, stale completion after external image replacement, stale completion not deleting a newer pending request, and explicit invalidation.
- Skia decode success/failure/retry through a typed fake runtime and independent Canvas/Skia state.
- Registry replacement/reset notification and Canvas decoded-cache invalidation.

### Remaining T2 boundaries

- Added `SpriteDrawerSkiaLoader.test.ts` with a typed fake Skia runtime to exercise successful image decoding, decode rejection, backend-scoped retry, and independence from Canvas load state. Native device/GPU behavior is still not exercised by this headless suite.
- No explicit native resource disposal/eviction is added. Dropping cache references is not treated as permission to call backend-specific disposal on externally supplied images.
- Space Invaders Sea Dragon/Ghost Galleon now use the shared Skia loader and keep procedural fallbacks.
- T3 is implemented: draw functions are cache-only; renderer/game/theme/scene lifecycle code owns preloading. Native device/GPU behavior is still not exercised by Jest.

## 7. T0 verification status

- [x] Read root `AGENTS.md` and `docs/agents/OPERATING_CONTRACT.md`.
- [x] Inspect current registry, loader, tests, provider adapter, ECS adapter and representative callers.
- [x] Create a dedicated branch from the current `master` head.
- [x] Add regression characterization for concurrent Canvas deduplication and backend state isolation.
- [x] Run `pnpm run sprites:validate` in CI (passed on the initial T0 commit).
- [x] Run `pnpm run check:agent-guardrails` in CI (passed on the initial T0 commit).
- [ ] Run `pnpm exec jest --runInBand src/games/shared/sprites/SpriteDrawer.test.ts` after the assertion/setup correction.
- [ ] Re-run the complete CI workflow after the correction.

**Initial CI result (commit `8f255de6`):** the two newly added tests failed because the test compared promise wrapper identity and the second describe block did not install its fake `Image` constructor. Those test-harness defects are corrected in the follow-up commit; they do not establish a loader regression. The main CI job also reported an existing worker heap exhaustion in `@arcadekernel/games#build` (`ERR_WORKER_OUT_OF_MEMORY`), Jest workers terminated with `SIGTERM`, and an application typecheck process exhausted its 4 GiB heap. These are separate resource failures; no unrelated thresholds or test settings were changed.

The GitHub file-editing connection can create commits and PRs but cannot execute repository shell commands. CI results must be used for executable verification; no local test/build result is claimed by this audit.

## 8. Verification status after T2

- [x] Corrected the initial T0 characterization harness after the first CI run identified promise-wrapper identity and missing fake-image setup mistakes.
- [ ] Re-run targeted sprite tests and complete CI for the T0/T2 commits.
- [ ] Verify native Skia decode/retry through a typed fake runtime in a focused loader integration suite.
- [ ] Verify package/application typechecks and all existing Canvas/Skia consumers.

No T2 code is marked verified until CI provides the results. The GitHub file-editing connection cannot execute local pnpm commands.

## 9. Remaining sequence after T1–T3

1. **T4 gameplay art:** integrate Asteroids ship, asteroid-size variants, UFO art and explosion only after approved assets and measured frame metadata exist. No UI asset is substituted for gameplay art.
2. **Native visual verification:** exercise Canvas and native Skia on device/emulator; Jest mocks do not establish native parity.
3. **CI baseline:** the PR resolves the sprite-specific lint, color-ratchet and loader-timing failures observed on the prior master baseline. MP-04 server reconnection assertions remain a separate pre-existing CI failure and are not changed by this sprite PR.


## T3 — Draw-path I/O removed

The shared Canvas and Skia drawers now only read their backend-specific cache. A cache miss returns `false`; it does not start a preload or network/file operation. The caller retains responsibility for its procedural fallback.

Explicit preload ownership is established at these lifecycle boundaries:

| Consumer | Required sheets | Backend / lifecycle |
|---|---|---|
| Flappy Bird | `FLAPPY_SPRITE_IDS` | Active renderer during `initializeRenderer()` |
| Echo Runner temporary protagonist | `oni_red` | Active renderer during `initializeRenderer()` |
| Hit & Run / Lancero | `lancero` | Active renderer during `registerHitRunRenderers()` |
| Tower Defense | `tower_basic_art`, `tower_sniper_art` | Both backend caches during `onRegisterSystems()` |
| Space Invaders Nautical theme | `sea_dragon`, `ghost_galleon` | Both backend caches during theme drawer registration |
| Vertical Shmup | `SHMUP_SPRITE_IDS` | Active renderer during renderer initialization |
| Composed visual scenes | IDs resolved from the scene | Backend-specific scene preload API before rendering |

Sea Dragon and Ghost Galleon now use the shared Skia loader rather than maintaining independent Expo/Skia decoders. Both keep a procedural fallback while their images are unavailable. The loader still retains independent Canvas/Skia states, retry behavior, and generation-based invalidation.

Regression tests assert that drawing a registered-but-unloaded sheet does not trigger a Canvas or Skia preload. Native Skia parity still requires validation in a native runtime; Jest's mocked Skia decoder is not native validation.
