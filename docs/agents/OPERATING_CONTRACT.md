# Agent operating contract

This document defines the mandatory workflow for AI coding agents and human contributors working in ArcadeGames. It complements the architecture reference in `AGENTS.md`; it does not replace it.

## 1. Establish the real contract before editing

1. Read the root `AGENTS.md`, this document, and any nearer `AGENTS.md` files that apply to the files being changed.
2. Inspect the implementation, public exports, types, callers, tests, and relevant entries in `docs/agents/`. Do not infer an API from a single error message, a stale issue, or a previous agent's summary.
3. Identify the owner of the contract. For shared APIs, inspect both producers and consumers, including serialization/deserialization, adapters, runtime boundaries, and both Canvas and Skia implementations where applicable.
4. Record assumptions explicitly. If the runtime value contradicts its TypeScript type, trace the boundary that introduced the mismatch; do not change the canonical type merely to silence the exception.

### Important example: Input.actions

The canonical declaration in `packages/core/src/input/CanonicalInput.ts` is a sorted, readonly array of `CanonicalActionName`, not a `Set`. `hasInputAction` using `.some()` matches that contract. An error such as `actions.some is not a function` means a runtime value violated the declared shape; it is not evidence that the canonical API should be migrated to `Set`. Trace the producer, test fixture, cast, and conversion boundary first. Update the types ledger and all consumers only when a deliberate contract change is justified.

## 2. Fix causes, not symptoms

For every defect:
1. Reproduce it with the smallest relevant test or check.
2. State the root cause and the boundary where the invalid state entered.
3. Add or strengthen a regression test before or alongside the fix.
4. Fix the owning abstraction instead of adding game-specific workarounds.
5. Do not hide failures with broad `catch` blocks, silent `null` fallbacks, permissive casts, skipped tests, or global Jest transforms.
6. If a temporary exception is unavoidable, document its scope, reason, owner, and removal condition.

A recurring failure class must produce an executable guard: a type check, unit/integration test, architecture rule, asset validator, or required CI check. Documentation alone is not sufficient.

## 3. Respect architectural boundaries

- Keep `packages/core` platform-agnostic. Do not pull React Native, Expo, Skia, game-specific code, or transport implementations into Core.
- Keep gameplay simulation independent from rendering/theme implementation details. Cross the boundary through typed data, events, or presentation contracts.
- Keep Canvas and Skia backends independently loadable. Canvas tests must not import Skia accidentally; do not make tests pass by indiscriminately transforming all of `node_modules`.
- Keep asset declaration, path validation, resource resolution, and resource loading as distinct lifecycle stages. Explain null asset references rather than muting them.
- Preserve deterministic simulation: seeded gameplay randomness, fixed timestep, and no mutable gameplay state hidden in system instance fields.

## 4. Change shared contracts deliberately

When changing an exported type, input shape, event, component, asset schema, theme role, renderer contract, or lifecycle API:
- Search for all producers and consumers before editing.
- Inspect serialization, hydration, network, prediction/rollback, and test fixtures as relevant.
- Update canonical declarations, adapters, tests, docs, and `docs/agents/types-ledger.md` where applicable.
- Add tests for valid, empty, missing, and malformed boundary values where those states are part of the contract.
- Avoid competing representations unless an explicit adapter and migration plan exist.

## 5. Required verification

Run targeted tests while iterating, then run the relevant full checks before declaring work complete:

| Command | Purpose |
| --- | --- |
| `pnpm run check:agent-guardrails` | Shared contract, boundary, ratchet, pattern, and story guards |
| `pnpm run ci` | Build, repository guardrails, API docs check, and application typecheck |
| `pnpm run test:ci` | Complete Jest project suite |
| `pnpm run test:games:ci` | Game unit and regression suites |
| `pnpm run sprites:validate` | Sprite catalog paths and metadata |
| `pnpm run sprites:build -- --check` | Generated sprite artifacts are up to date |
| `pnpm run check:ci-ownership` | Regression tests for CI/Sentinel validation ownership, so duplicate PR work is not reintroduced. |

### CI validation ownership

| Validation | Pull request owner | Scheduled/manual ownership |
| --- | --- | --- |
| Sprite artifacts, catalog/metadata validation and root-owned sprite lint | CI via `sprites:ci` (without Jest) | CI retains the same artifact/lint step; Sentinel does not duplicate it |
| Jest tests under `src/games/**` | CI via `test:games:ci` | Sentinel does not rerun the game suite |
| Core, Gameplay Kit and other workspace package tests | CI via `turbo run test` | Sentinel also runs the complete Core Jest suite |
| Workspace builds, including Core and Network | CI via `turbo run build` | Sentinel also builds Core and Network |
| Core/network boundaries, ratchets, duplication and StoryGraph lint | CI via `check:agent-guardrails` | Sentinel repeats these checks |
| Determinism scope and structural-mutation AST rules | ECS Sentinel | ECS Sentinel |
| Runtime Core structural-mutation guard tests | Core Jest suite in CI | Sentinel repeats the Core Jest suite |

`sprites:ci` must not run Jest tests already owned by the Core or game suites. It retains generated-artifact checks, sprite catalog validation and ESLint for root-owned source files that are outside workspace-package lint jobs. The Core-owned lint paths remain the responsibility of the Core workspace package.

ECS Sentinel skips the complete Core Jest suite and Core/Network build on pull requests because CI already owns both. Its AST determinism linter and structural-mutation rules remain active on every PR. Scheduled and manual runs retain the full Sentinel validations, including the Core tests and Core/Network build.

GitHub Actions must run repository guardrails, tests, and typechecks on pull requests. If the local environment prevents a command from running, report the exact command and reason. Never describe an unexecuted check as passing. Do not suppress a failing test or narrow coverage solely to obtain a green run.

## 6. Definition of done

A change is complete only when:
- The root cause and affected contract are described.
- A regression test or executable guard prevents the same failure class from returning.
- Existing callers and relevant platforms/backends have been checked.
- Required checks have actually run, with pass/fail status reported.
- Relevant ledgers and agent-facing instructions are updated.
- The pull request explains the cause, prevention mechanism, and remaining limitations.

## 7. Regression patterns to remember

These are observed failure classes from the 2026-11-03 logs. They are evidence for where to investigate, not permission to assume the same cause in a future incident.

| Failure pattern | What agents must verify | Prevention expected |
| --- | --- | --- |
| `actions.some is not a function` | `CanonicalInputState.actions` is a readonly array. Trace the runtime producer/fixture; do not assume Set. | Contract check, typed boundary, regression test for the producer/conversion path. |
| React Native Flow or Skia ESM parse error in headless Jest | Trace the import chain; do not let Canvas-only tests load Skia or unrelated native APIs. | Isolated backend/platform modules and focused Jest tests. |
| Syntax errors in test sources | Fix the first parser error and retain the tests. | Full Jest projects run in CI. |
| `JuiceOrchestrator is not defined` during game registration | Verify the canonical export/import and lifecycle wiring. | Application typecheck plus game initialization/SmokeTest. |
| SpriteRegistry `imageSource === null` | Distinguish Jest's asset resolution from actual runtime asset loading. | Sprite metadata/path validation plus resource-resolution tests; never silence nulls. |
| Juice hit-stop requested on a world without `HitStopSystem` | The policy resource may be created lazily and `GameplayFreeze` written with nobody to expire it, stranding `active`/cooldown forever. Verify registration with `world.schedule.getSystems()` (`isHitStopSystemRegistered`) before mutating any state. | `requestHitStop` rejects with a diagnostic before creating state; `HitStopSystem.registration.test.ts` and `HitStopSystem.lifecycle.test.ts` guard ownership, priorities, cooldown, pause and restore. |
| Missing Theme color roles | Decide which roles are required/optional and verify fallback behavior. | Theme contract tests; do not add arbitrary aliases just to remove warnings. |
| Local `Transform` mutation leaves `worldX/worldY` stale | Verify every writer that changes local transform fields marks `dirty = true` before the `Transform` phase; `HierarchySystem` refreshes cached world coordinates only for dirty transforms. Respawns performed after the Transform phase must synchronize the root player's cache in the same tick. | `FroggerLifecycle.test.ts` covers discrete jumps, log carry, and respawn; `galaxian-gameplay-regression.test.ts` covers player movement, respawn and both projectile types. Run `pnpm exec jest --runInBand src/games/frogger/__tests__/FroggerLifecycle.test.ts` and `pnpm exec jest --runInBand src/games/galaxian/__tests__/galaxian-gameplay-regression.test.ts`. |
| Galaxian can advance a level without starting the next wave | Wait for deferred enemy removals; require a valid formation/configuration for spawning; a failed spawn must retain the same transition instead of incrementing level again. Reset dive scheduling when the next formation is created. | `galaxian-gameplay-regression.test.ts` clears every first-wave enemy, verifies the 1.5s transition, checks the second-wave dive lifecycle, and covers stale counters/missing formation. Run `pnpm exec jest --runInBand src/games/galaxian/__tests__/galaxian-gameplay-regression.test.ts`. |
| Galaxian difficulty plateaus must be explicit and deterministic | Apply the wave speed multiplier to dive path speed as well as concurrent dives, cap the path speed multiplier, floor the dive interval in milliseconds, and select formation layout variants by level without consuming gameplay RNG. `wave:completed` reports the level that was completed. | `galaxian-gameplay-regression.test.ts` tests speed/interval/concurrency bounds, the three deterministic formation layouts, second-wave path speed, and completed-level event semantics. Run `pnpm exec jest --runInBand src/games/galaxian/__tests__/galaxian-gameplay-regression.test.ts`. |
| Hit & Run enemies invisible without errors (double translation) | Shape drawers must draw in LOCAL coordinates: both backends pre-translate to the entity's world position (minus camera) before `customDrawer.draw`. A theme/drawer that translates again by absolute snapshot coordinates draws actors at ≈`world + (world − camera)`, off-screen in belt-scroll. Verify with a composed renderer+drawer test, not a painter-only mock. | `HitRunRenderComposition.test.ts` (both backends, both themes) and `HitRunPresentationTheme.test.ts` local-space test. See `docs/agents/hitrun-enemy-visibility-ledger.md`. Run `pnpm exec jest --config src/games/hitandrun/jest.config.cjs --runInBand`. |
| Pooled entity loses components after same-tick release→acquire | `deactivateEntity` queues removals during `isUpdating`; immediate acquire mutations happen BEFORE the flush. `hasComponent` guards see stale presence and skip re-adds, so the flush strips Hurtbox/Sprite. Queue unconditional re-adds/removals through the command buffer so FIFO order guarantees post-flush state. | `HitRunEnemyPoolSameTick.test.ts` covers Hurtbox retention, samurai→other→samurai Sprite retention, and pending-add removal. Run `pnpm exec jest --config src/games/hitandrun/jest.config.cjs --runInBand __tests__/HitRunEnemyPoolSameTick.test.ts`. |
| Expo web server exhausts heap during full Playwright regression | Treat the Expo web server process separately from browser workers. A single server handling a long sequence of route and diagnostic specs can grow to the configured 4 GiB heap limit; subsequent `ERR_CONNECTION_REFUSED` failures are consequences of that process exit, not independent route failures. Do not treat a larger heap cap as the fix. | Keep `tmp-*.spec.ts` diagnostics out of normal discovery but runnable through `pnpm run test:e2e:diagnostics`. Run functional E2E groups in separate GitHub Actions jobs so each group gets a fresh Expo server; investigate per-group failures rather than hiding route coverage. |
| Sprite entity silently invisible when asset unusable | `CanvasSpriteDrawer`/`SkiaSpriteDrawer` early-returns must not hide permanent failures: after 30 consecutive failed frames they draw a magenta placeholder and emit a throttled dev warning. Ready flags that only prove URI resolution do not guarantee decode success. | `CanvasSpriteDrawer.test.ts` persistent-failure suite, `HitRunSpriteFallbackSkia.test.ts`, and the end-to-end samurai test in `HitRunRenderComposition.test.ts`. Run `pnpm exec jest --config packages/renderer-canvas/jest.config.cjs --runInBand`. |
| Hit & Run floor misaligned with actors (screen-space world geometry) | World-anchored geometry (walkable floor, debug gizmos) drawn by a background effect uses screen coordinates while entities draw under the camera transform; camera scroll/zoom/`VisualOffset` (screen shake) then moves actors but not the floor. World geometry must go through `registerWorldEffect`, which shares the exact camera transform before entities. Verify with a composed renderer+drawer test asserting feet/band alignment under scroll AND shake, not a painter-only mock. Also: a presentation system registered by two paths (e.g. `ScreenShakeSystem` in both `registerHitRunFeedback` and `registerPresentationSystems`) decays timers twice and overwrites `VisualOffset`. | `HitRunFloorComposition.test.ts` (both backends, both themes), `CanvasRendererWorldEffects.test.ts`, `HitRunDebugOverlay.test.ts` alignment suite, `HitRunScreenShakeRegistration.test.ts`. See `docs/agents/hitrun-walkable-depth-ledger.md`. Run `pnpm exec jest --config src/games/hitandrun/jest.config.cjs --runInBand`. |
| Renderer drawer registered as a bare function (`B.draw is not a function`) | `registerShape`/`register*Effect` are typed, but `as never` can pass a truthy function with no `.draw`. Validate `typeof drawer?.draw === "function"` at registration and draw time; shape drawers must read visual state from the entity's `Render` component instead of receiving a data object. | `CanvasRendererDrawerContract.test.ts`, `VerticalShmupRendering.test.ts` (asserts every registered drawer has `draw`), `ShmupParticleDrawer.test.ts`. Run `pnpm exec jest --config packages/renderer-canvas/jest.config.cjs --runInBand` and `pnpm exec jest --config src/games/vertical-shmup/jest.config.cjs --runInBand`. |
| `[HitRunPresentationSession] World has no active presentation session` in render phase | `BaseGame.restart()` disposes the old world's presentation session and swaps `this.world` without changing the `game` reference. Passing `world={game.getWorld()}` to `CanvasRenderer` leaves `subscribeRenderFrames` rendering the destroyed old world for 1+ frames, and `drawHitRunWalkableFloor`/`Skia` called `getHitRunTheme(world)` without checking `hasActiveHitRunPresentationSession(world)`. Pass a memoized `() => game.getWorld()` getter, guard `GameLoop.tick()` if stopped mid-tick, and guard floor/backdrop drawers on active non-disposed session. | `HitRunBackdropDepth.test.ts` (missing/disposed session on floor & backdrop), `HitRunFloorComposition.test.ts` (Canvas & Skia), `HitAndRunThemeArchitecture.test.ts` (includes `HitRunWalkableFloor.ts`), `HitAndRun.test.ts` (restart/destroy render test), and `packages/core/tests/loop.test.ts` (mid-tick stop). Run `pnpm exec jest --config src/games/hitandrun/jest.config.cjs --runInBand` and `pnpm exec jest --config packages/core/jest.config.cjs --runInBand`. |
| Headless server (`asteroides-server`) crashes parsing `.png` sprite assets (`SyntaxError: Invalid or unexpected token`) | Headless games imported by `/server` must not eagerly import presentation themes or `SpriteRegistry` at module load time (e.g. `SpaceInvadersGame` importing `./mods` pulled in `NauticalTheme` → `SpriteRegistry` → generated `.atlas.png` requires, breaking both `server` Jest and real Node startup via `tsx`). Keep gameplay mod resolution (`mods/gameplayRegistry.ts`) isolated from presentation themes, keep `server/jest.config.cjs` free of a `.png` stub so leaks fail CI immediately, and have `SpritePipeline.ts` guard only binary PNG `SyntaxError` (re-throwing `MODULE_NOT_FOUND`). | `server/src/__tests__/ServerHeadlessBoundary.test.ts`, `src/games/space-invaders/__tests__/SpaceInvadersThemeArchitecture.test.ts`, and `src/games/shared/sprites/__tests__/SpritePipeline.test.ts`. Run `pnpm --filter asteroides-server test`, `pnpm --filter asteroides-server exec tsx -e "import('./src/SpaceInvadersRoom.ts')"`, and `pnpm run sprites:ci`. |
| Duplication ratchet fails on generated sprite sheets (`*.generated.ts` scanned by `jscpd`) | `.jscpd.json` must exclude both `**/generated/**` and `**/*.generated.ts` as documented in `docs/TECHNICAL_DEBT_RATCHETS.md`; omitting them causes `jscpd` to flag identical generated sprite metadata blocks as copy-paste regressions. | `validateJscpdConfig` in `scripts/docs-check-metrics.mjs` + `scripts/docs-check.test.mjs` (invoked by `scripts/docs-check.mjs`), plus the generated-path leak guard in `scripts/duplication-ratchet.ts`. Run `pnpm run docs:check` and `pnpm run check:duplication`. |
| Pooled projectile throws during `World.update()`, fails `TTLSystem` reclaim, or retains stale `grazed` state | Pool `extraComponents` hooks run during `World.update()` on deferred entities: never call `world.addComponent` directly (route via `world.commands.addComponent` when `world.isUpdating`) and never rely on `world.mutateComponent` for deferred pooled components (mutate `data.<key>` directly after `ProjectilePoolConfig.reset()` unfreezes `"bullet"`, `"boundary"`, and `"collider"`). Keep `Reclaimable.poolId` in sync with `world.setResource(...)` via shared constants, and roll back `PrefabPool.acquire()` commands/entities if an initializer throws. | `PrefabPoolExceptionSafety.test.ts`, `AsteroidsGameplay.test.ts` (`bouncing_bullets` during `world.update()`), and `VerticalShmupProjectileTagging.test.ts` (pool resource contract, TTL recycling, and deferred frozen graze reuse). Run `pnpm exec jest --config packages/core/jest.config.cjs --runInBand`, `pnpm exec jest --config src/games/asteroids/jest.config.cjs --runInBand`, and `pnpm exec jest --config src/games/vertical-shmup/jest.config.cjs --runInBand`. |

For every recurrence, add the confirmed root cause, exact regression test/guard, and CI command here. Do not record speculative explanations as facts.


| React Native Web deprecates `textShadow*` style props | The legacy `textShadowColor`, `textShadowOffset`, and `textShadowRadius` keys in a web-loaded `StyleSheet` trigger runtime warnings. Use `neonTextGlow()`: it returns CSS `textShadow` on web and native properties on native platforms. | `src/theme/effects.test.ts`, `src/games/vertical-shmup/__tests__/VerticalShmupThemeArchitecture.test.ts`, and `e2e/frogger-baseline.spec.ts`. |
| Expo Router reports a non-screen module as a route without a default export | Every module under `src/app` is part of route discovery; keep constants and helper modules outside that tree and import them from the screen. | `VerticalShmupThemeArchitecture.test.ts` asserts the Shmup theme-options module stays outside `src/app`. |

## 8. Naming and project identity

Follow [the project identity and naming contract](../PROJECT_IDENTITY_AND_NAMING.md) for product branding, package scopes, game IDs, scripts and Expo identifiers. Do not rename existing game directories or app/native identifiers as a cosmetic cleanup: trace routes, manifests, imports, persisted/deep-link surfaces and deployment configuration, then provide an explicit migration plan. Use one canonical script per operation and keep compatibility aliases only when a real consumer requires them.

## 9. Keep policy maintainable

`AGENTS.md` and this document are the source of truth. Tool-specific instruction files must remain short pointers; do not copy architecture rules into independently maintained documents.
| Shared `InputValidator.validActions` static set leaks between concurrent rooms | Validation state must be per room: construct an `InputValidator` with that room's `ReadonlySet<string>` of allowed actions; never expose static mutable action state or static validation entry points. `BaseRoom.getInputValidator()` builds lazily from `allowedActions` because subclasses assign it after `await super.onCreate(options)`. | `packages/core/tests/InputValidator.test.ts` (independent concurrent validators, empty set), `server/src/__tests__/BaseRoomInputValidator.test.ts` (late assignment and room isolation), and static guard `scripts/check-input-contract.ts` (+ `.test.ts`) via `pnpm run check:agent-guardrails`. |
| Configuration reaches games unvalidated through `ConfigService.load` | `ConfigSchema<T>` is a structural contract requiring `parse(input: unknown): T`. `ConfigService.load` must call `schema.parse` and wrap failures as `Error('Configuration validation failed for game "<gameId>"', { cause })`; never restore `schema: unknown`, duck-typed `safeParse`, or a raw pass-through fallback. When changing schema contracts, audit both `configHelper` trees and every `ConfigService.load` caller. | `packages/core/tests/ConfigService.test.ts` (non-parseable schema throws with cause via negative `@ts-expect-error` type assertion, structural schema, defaults, Zod transformations and output type), `packages/core/tests/GameConfigSchemas.test.ts`, `packages/core/tests/utilsAndNetwork.test.ts`; `pnpm run typecheck:core`, `pnpm --filter asteroides-server exec tsc --noEmit`, and `pnpm run typecheck:app` (callers). |
| `IAudioPlayer` typed every method's second parameter as `unknown`, so playback options and asset sources were indistinguishable; `ExpoAudioPlayer.playSFX` lazy-loaded via `this.loadSFX(id, options)`, passing playback options where a source is expected | Keep asset **sources** and **playback options** as separate contracts: `loadSFX(id, source: AudioAssetSource)` / `playBGM(id, source?: AudioAssetSource)` receive `string \| number \| { uri? \| path? \| source? }`; `playSFX(id, options?: AudioPlayOptions)` receives `AudioPlayOptions`; `playLoop`/`updateLoop` receive `LoopPlayOptions = Pick<AudioPlayOptions, "volume" \| "playbackRate">`. Types live in `packages/core/src/audio/AudioTypes.ts` and are re-exported through `AudioEventMap.ts` (barrel unchanged). Never reintroduce `unknown` options on `IAudioPlayer`, pass playback options as a source, or add `as unknown as` / option-shape casts in backends. Web resolves string URLs only and explicitly falls back to `id`/manifest path for non-string native sources; Expo normalizes via `toExpoAudioSource` and lazy-loads with `this.loadSFX(id, id)`. | `packages/core/src/audio/__tests__/AudioContracts.test.ts` (both implementations satisfy `IAudioPlayer`, source/option shapes, `@ts-expect-error` negative assertions), `packages/react-native/src/audio/__tests__/ExpoAudioPlayer.test.ts` (lazy-load regression: `loadSFX` spy receives the asset id as source, never the playback-options object), `WebAudioPlayer.test.ts`, `SoundBank.test.ts`, `useGame.test.ts`; `pnpm run typecheck:core`, `pnpm --filter @tiny-aster/react-native typecheck`, `pnpm --filter asteroides-server exec tsc --noEmit`, and `pnpm run check:agent-guardrails`. See `docs/specs/adr-008-audio-source-vs-playback-contracts.md`. |
