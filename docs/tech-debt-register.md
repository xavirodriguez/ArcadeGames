# Technical Debt Register

Last updated: 2026-12-16 (OutRun and Hit & Run scans appended; Flappy re-prioritized same day)
Total items: 22 | Estimated total effort: 6×L + 2×XL + 4×M + 10×S

> Created by the first `/tech-debt scan`, scoped to **Flappy Bird**
> (`src/games/flappybird/**`, `src/app/flappybird/index.tsx`,
> `server/src/FlappyBirdRoom.ts`). The 2026-12-16 `/tech-debt scan outrun`
> appended **TD-012–TD-018**, scoped to OutRun (`src/games/outrun/**`,
> `src/hooks/outrun/**`, `src/app/outrun/**`, `src/hooks/useOutrunGame.ts`).
> A later 2026-12-16 `/tech-debt hitandrun` scan appended **TD-019–TD-022**,
> scoped to Hit & Run (`src/games/hitandrun/**`, `src/app/hitandrun/index.tsx`).
> Other games/packages are not yet registered. Table is sorted by priority
> score = (Impact × Frequency of encounter) / Effort. Impact: Critical=4,
> High=3, Med=2, Low=1. Frequency: 3 = hit in most work on that game,
> 2 = regularly, 1 = rarely. Effort: S=1, M=2, L=3, XL=4. Ties broken by
> Impact↓, then Effort↑. (Scan-day scores conflated Critical/High at 3;
> re-scored 2026-12-16, spot-checks confirmed no item had been fixed in
> between.)
>
> Flappy scan baseline evidence (2026-12-15): 0 `TODO`/`FIXME`/`HACK`, 6 `@deprecated`,
> 5 production cast sites, 4 files >500 lines, 16 functions >=50 lines.
> Flappy Jest suite green at scan time: 15 suites / 97 tests
> (`pnpm exec jest --config src/games/flappybird/jest.config.cjs --runInBand`).
>
> OutRun scan baseline evidence (2026-12-16): 53 prod files / 9,938 LOC,
> 0 `TODO`/`FIXME`/`HACK`/`@deprecated`, 0 skipped tests, no `Math.random`
> in prod code (sole hit is a doc comment, `TrafficSteering.ts:3`), 5 prod
> files >500 lines, 17 functions >=50 lines. OutRun Jest suite green:
> 21 suites / 190 tests. Duplication ratchet at baseline repo-wide
> (1,366 duplicated lines / 0.92%, `pnpm run check:duplication` passes).
> Checked and **not** debt: no OutRun server room and no client multiplayer
> path (no broken contract, unlike TD-001); Simulation systems hold no
> instance state.
>
> Hit & Run scan baseline evidence (2026-12-16, static scan — no Jest suite
> executed during the scan): 127 prod files / 15,687 LOC, 0
> `TODO`/`FIXME`/`HACK`, 4 `@deprecated`, 13 production cast sites (11 files),
> 6 `console.*` sites, 4 in-game files >500 lines plus `src/app/hitandrun/index.tsx`
> (826), ~22 functions >=50 lines (brace-count heuristic), 54 test files
> including composed Canvas+Skia renderer tests (`HitRunRenderComposition`,
> `HitRunFloorComposition`, `HitRunBackdropDepth`). No `Math.random`/`Date.now`
> in prod code (only comments/tests). Run
> `pnpm exec jest --config src/games/hitandrun/jest.config.cjs --runInBand`
> before starting these items.

| ID | Category | Description | Files | Effort | Impact | Priority | Added | Sprint |
|----|----------|-------------|-------|--------|--------|----------|-------|--------|
| TD-009 | Code Quality | Silent sprite-preload failures: 4× `.catch(() => {})` makes load failures invisible (entity not drawn, retried per frame); contradicts the no-silent-fallback rule in `docs/agents/OPERATING_CONTRACT.md` §2 | `rendering/FlappyBirdCanvasVisuals.ts:410,573,763`, `rendering/FlappyBirdSkiaVisuals.ts:68` | S | Med | 6.0 | 2026-12-15 | Next sprint |
| TD-012 | Performance | Unbounded scenery path caches: 4 module-level `Map`s (Canvas+Skia mountain/snow) only ever `set` — no eviction, cap, or clear. Key embeds continuous `decorBlend.toFixed(3)`, `screenW`, `horizonY` and full profile floats, so every decor-blend step/resize mints a permanent entry (long-session leak; worse than TD-008's bounded clear-all) | `src/games/outrun/rendering/OutrunCanvasVisuals.ts:327-328,364-373`, `OutrunSkiaVisuals.ts:353-354,386-395`, key at `OutrunScenery.ts:213-217` | S | Med | 6.0 | 2026-12-16 | Next sprint |
| TD-004 | Architecture | `InputBufferSystem` keeps gameplay state in a `static` Map shared across worlds: no expiry (`update()` is a no-op), empty sets/dead entities never pruned, nothing in snapshot/rollback, redundant double-consume | `systems/FlappyBirdInputSystem.ts:14-43,106-111` | S | Med | 4.0 | 2026-12-15 | Next sprint |
| TD-006 | Code Quality | Production type casts at boundaries: `"Ground" as any`, `world as any` into `createEmitter`, `canvas as unknown as SkCanvas`, 2× `(game as unknown as FlappyBirdGame)` because the session hook's return type lacks `setMultiplayerMode`/`updateFromServer` | `systems/FlappyBirdCollisionSystem.ts:86`, `systems/FlappyBirdGlideSystem.ts:66`, `rendering/FlappyBirdSkiaVisuals.ts:52`, `src/app/flappybird/index.tsx:164,170` | M | Med | 3.0 | 2026-12-15 | Next sprint if capacity |
| TD-001 | Architecture | Multiplayer room is a stub with a broken client/server contract: no simulation, `jump` handler is a no-op, birds never move, and the server allows only `jump` while the client sends `flap` with schema `["flap","glide"]` | `server/src/FlappyBirdRoom.ts`, `src/app/flappybird/index.tsx` | L | Critical | 2.67 | 2026-12-15 | Blocked: product decision |
| TD-003 | Code Quality | Canvas×Skia × Neon×OfficePaper draw-logic duplication (~2,300 lines across 4 visual files); layout/geometry re-implemented per backend, divergence risk on every visual change | `rendering/FlappyBirdCanvasVisuals.ts`, `rendering/FlappyBirdSkiaVisuals.ts`, `mods/officePaper/OfficePaperCanvasVisuals.ts`, `mods/officePaper/OfficePaperSkiaVisuals.ts` | XL | High | 2.25 | 2026-12-15 | Backlog (after TD-010) |
| TD-013 | Code Quality | Canvas×Skia × Classic/Motorcycle drawer duplication: mirrored ~20-function sets over 832+891 lines, 219 exact shared nonblank lines; `drawRoadSprite` 211 (Canvas) vs 227 (Skia) lines, motorcycle frame 97 vs 102. Backend-neutral layout is already extracted (`OutrunRenderShared`, `OutrunVisualHelpers`, `OutrunScenery`, `RoadProjection`); residual risk is geometry decisions re-implemented inside backend drawers | `src/games/outrun/rendering/OutrunCanvasVisuals.ts`, `OutrunSkiaVisuals.ts`, `mods/motorcycle/ArcadeMotorcycleDrawers.ts` | XL | High | 2.25 | 2026-12-16 | Backlog (after TD-017) |
| TD-010 | Test Debt | Seams untested: no composed renderer+drawer tests for Flappy visuals (architecture/import tests only), no screen↔server wiring test, no isolated tests for pipe-movement/announcement/render/encounter systems; room test asserts the stub initializes | `__tests__/FlappyThemeArchitecture.test.ts`, `server/src/__tests__/FlappyBirdRoom.test.ts` | L | High | 2.0 | 2026-12-15 | Next sprint (scoped slice) |
| TD-017 | Test Debt | Seams untested: no composed `CanvasRenderer`/`SkiaRenderer`+drawer tests (registration exercised only via `any` mock renderers — no real draw, local-space, or parity assertion); `useOutrunKeyboardControls`/`useOutrunGamepadControls`/`useOutrunTouchControls` have zero tests (only haptics polling is tested); `ColorScriptSystem`/`TrafficSpawnSystem`/`TrafficSystem`/`ParallaxSystem`/`OutrunAudioSystem` covered only indirectly via gameplay integration. Pure layout/palette/projection coverage is broad (21 suites/190 tests) — gaps are at composition boundaries | `src/games/outrun/__tests__/OutrunVisualMods.test.ts:192-219`, `src/hooks/outrun/useOutrunKeyboardControls.ts`, `useOutrunGamepadControls.ts`, `useOutrunTouchControls.ts` | L | High | 2.0 | 2026-12-16 | Next sprint (scoped slice; enabler for TD-013/TD-014) |
| TD-002 | Code Quality | God files/functions: 4 files >500 lines; `FlappyBirdScreen` (~354 lines) mixes boot, theme, daily, multiplayer, keyboard/touch, mutators, sub-components and styles | `rendering/FlappyBirdCanvasVisuals.ts` (884), `rendering/FlappyBirdSkiaVisuals.ts` (869), `FlappyBirdGame.ts` (676), `src/app/flappybird/index.tsx` (637) | L | Med | 2.0 | 2026-12-15 | Backlog (after TD-010) |
| TD-015 | Code Quality | Boundary `any`/casts in OutRun despite canonical types: `OutrunAudioSystem` takes `audio: any` although every method used (`playSFX`/`playLoop`/`updateLoop`/`stopLoop`) exists on core `IAudioPlayer`; `Renderer<…, any>` ×2 (one behind `eslint-disable`); `effect as never` ×2 hides an `EffectDrawer` contract mismatch — the bare-function-drawer risk in `docs/agents/OPERATING_CONTRACT.md` §7 | `src/games/outrun/systems/OutrunAudioSystem.ts:10,19`, `OutrunGame.ts:357-358`, `rendering/OutrunRendererManager.ts:18,20,34,53` | M | Med | 2.0 | 2026-12-16 | Next sprint if capacity (piggyback TD-016) |
| TD-005 | Architecture | Mutable system-instance state: `isMultiplayer` gates `update()` outside world/snapshot; `JuiceOrchestrator` lazily captures the first `World` while restart swaps worlds without recreating systems (stale-world risk to verify/fix) | `systems/FlappyBirdInputSystem.ts:53-61,136`; cf. `packages/core/src/runtime/BaseGame.ts:1018` | M | Med | 2.0 | 2026-12-15 | Next sprint if capacity |
| TD-007 | Dependency | Deprecated-but-live APIs: `@deprecated deferred?` params still passed (`deferred: true`) by a live caller; deprecated theme resolvers + compat drawer shapes kept alive only by tests | `EntityFactory.ts:27,43`, `systems/FlappyBirdGameStateSystem.ts:158`, `mods/registry.ts:27-49`, `mods/typesCompat.ts` | S | Low | 2.0 | 2026-12-15 | Next sprint (piggyback) |
| TD-008 | Performance | Gradient/shader cache clear-all thrash: both caches `.clear()` entirely above 40 entries while keys embed width/height/pulse, so resize/scenario churn evicts everything (bounded, but wasteful) | `rendering/FlappyBirdCanvasVisuals.ts:141-149`, `rendering/FlappyBirdSkiaVisuals.ts:126-132` | S | Low | 2.0 | 2026-12-15 | Next sprint (piggyback) |
| TD-014 | Code Quality | God files/functions: 5 prod files >500 lines; 17 functions ≥50 lines, largest `drawRoadSpriteSkia` (227) / `drawRoadSpriteCanvas` (211), `resolveOutrunTrafficVehicleGeometry` (172), `buildOutrunSceneryLayout` (159), `projectRoad` (135). `visualDefaults.ts` (523) is mostly data — lower concern within this item | `src/games/outrun/rendering/OutrunSkiaVisuals.ts` (891), `OutrunCanvasVisuals.ts` (832), `OutrunVisualHelpers.ts` (581), `OutrunRenderShared.ts` (578), `config/visualDefaults.ts` (523) | L | Med | 1.33 | 2026-12-16 | Backlog (after TD-017) |
| TD-011 | Documentation | Stale validation record claims no tests were ever executed (superseded: 97 passing); manual ramp/balance feel assessment remains open | `docs/agents/flappy-gameplay-pass-report.md:51,55` | S | Low | 1.0 | 2026-12-15 | Backlog |
| TD-016 | Architecture | `OutrunAudioSystem` mutable presentation state with incomplete restart reset: 7 instance fields live outside the world (Presentation phase, so not snapshot-critical), but `onRestart()` resets 6 and **not `lastPhase`** — a restart during countdown leaves `lastPhase === "countdown"` with `countdownPlayed` reset, so the countdown cue cannot replay. Also hard-coded speed constants (`12000`, `6000`) instead of config values | `src/games/outrun/systems/OutrunAudioSystem.ts:11-17,68,93,130-138` | S | Low | 1.0 | 2026-12-16 | Next sprint (piggyback TD-015) |
| TD-018 | Code Quality | Silent `catch (_e) {}` around `window.matchMedia` in haptic gating: benign intent (feature-detect fallback) but the failure is invisible; no throttled dev warning or marker, unlike the sprite-drawer persistent-failure guard | `src/hooks/outrun/useOutrunHaptics.ts:77` | S | Low | 1.0 | 2026-12-16 | Backlog (consciously accept or piggyback) |
| TD-019 | Code Quality | Silent **and latched** Sumi-e village preload failures: `canvasPreloadRequested`/`skiaPreloadRequested` are set before the preload runs and the promise is discarded with `.catch(() => {})`, so one failure is never retried for the module lifetime and emits no warning. Contrast `resolveSpriteAssetOnce.ts:38-41`, which evicts the cache entry and rethrows. Same class as TD-009 | `src/games/hitandrun/rendering/theme/sumi-e/SumiEVillageLayer.ts:90-94,115-119` | S | Med | 4.0 | 2026-12-16 | Next sprint (piggyback TD-009) |
| TD-020 | Code Quality | Production casts at ECS/Skia boundaries (13 `as never`/`as unknown as` sites in 11 files): `world.query("CombatDefense" as never)`, conditional `world.addComponent(e, comp as never)` vs command-buffer path, `context as never as SkCanvas`. Per `docs/agents/OPERATING_CONTRACT.md` §7, `as never` bypasses the component/drawer contracts behind past `B.draw is not a function` regressions | `src/games/hitandrun/combat/HitRunCombatDefenseSystem.ts:9,12`, `melee/HitRunMeleeSystem.ts:259,261`, `belt/BeltMovementSystem.ts:126`, `ai/enemyShoot.ts:160`, `rendering/HitRunHudCanvas.ts:265`, `HitRunCanvasVisuals.ts:192`, `HitRunBackdropSkia.ts:21`, `rendering/theme/neutralBackdropPainter.ts:40`, `theme/sumi-e/SumiEVillageComposition.ts:83`, `systems/HitRunCombatBootstrap.ts:40`, `belt/registerBeltPlayerBlueprint.ts:142` | M | Med | 3.0 | 2026-12-16 | Backlog |
| TD-021 | Code Quality | God files/functions: 5 prod files >500 lines; ~22 functions >=50 lines (heuristic), largest `HitRunPresentationSession.renderHud` (~197), `HitRunFeedbackSystem.processHits` (~156), `BeltCameraSystem.update` (~144), `HitRunWeaponSystem.update` (~127) | `rendering/theme/HitRunPresentationSession.ts` (800), `ai/hitRunStateMachines.ts` (698), `rendering/theme/sumi-e/SumiETheme.ts` (642), `HitAndRunGame.ts` (569), `src/app/hitandrun/index.tsx` (826) | L | Med | 2.0 | 2026-12-16 | Backlog (after TD-019) |
| TD-022 | Dependency | Deprecated-but-live migration leftovers: legacy `AnimationSystem` still registered live ("Preserve playback for any remaining legacy Animator entities while migrating"); `HitAndRunGame.ts:125` imports the deprecated `rendering/HitRunDebugMetrics.ts` shim instead of `debug/`; `@deprecated HitRunSpriteAnimatorPlaybackSystem` and `activateHitAndRunTheme` kept alive only by tests; `@deprecated HitRunScreenShake` still re-exported from `systems/index.ts:9` | `src/games/hitandrun/rendering/SamuraiAnimationSystems.ts:170,236-239`, `rendering/HitRunDebugMetrics.ts:1`, `src/games/hitandrun/HitAndRunGame.ts:125`, `mods/registry.ts:23-28`, `systems/HitRunFeedbackTypes.ts:33`, `systems/index.ts:9` | S | Low | 2.0 | 2026-12-16 | Next sprint (piggyback) |

## Why each item was accepted (origin + removal condition)

TD-001–TD-011 were **discovered by scan on 2026-12-15**, not consciously traded
off at authoring time; they are accepted into the register pending
prioritization. TD-012–TD-018 were likewise discovered by scan on
**2026-12-16** (`/tech-debt scan outrun`), and TD-019–TD-022 by
`/tech-debt hitandrun` the same day. Shared removal condition: the item
leaves the register only when its fix lands with a regression test/executable
guard per `docs/agents/OPERATING_CONTRACT.md` §2.

- **TD-001** — Accepted because single-player is the shipped path and no sprint
  has yet funded authoritative Flappy simulation. Removal: server simulates
  `FlappyBirdGame` (or the room + client multiplayer path are removed), with a
  contract test that client actions (`flap`/`glide`) survive server filtering.
- **TD-002** — Accepted because file splits without behavior change are pure
  refactoring cost. Removal: each >500-line file split along existing seams
  (drawers per shape, screen sub-components) with suite kept green.
- **TD-003** — Accepted because Canvas/Skia APIs genuinely differ; only the
  backend-neutral logic (layout, easing, geometry) should be deduplicated.
  Removal: shared pure helpers consumed by both backends; add composed-view
  tests (see TD-010) proving parity before/after.
- **TD-004** — Accepted because buffering is currently single-world and
  short-lived in practice. Removal: timestamped/TTL buffer (or world resource)
  with expiry, pruned on entity death, covered by a rollback/determinism test.
- **TD-005** — Accepted because restart currently recreates enough wiring that
  no failure has been observed. Removal: multiplayer flag moved to a world
  resource and juice orchestrator rebound per world (or recreated in
  `onRegister`), with a restart regression test.
- **TD-006** — Accepted because each cast sits at a framework boundary with no
  typed alternative today. Removal: fix the owning boundary (component
  registry, `createEmitter` generics, Skia `RenderContext` type, session-hook
  return type) and delete the cast; ratchet baseline updated only on real removal.
- **TD-007** — Accepted because removal requires migrating the one live caller
  and two test consumers. Removal: `deferred` param + caller deleted; tests use
  `resolveFlappyTheme`; `typesCompat` deleted after a zero-consumer grep.
- **TD-008** — Accepted because caches are bounded (no leak) and hit rates are
  adequate at fixed viewport sizes. Removal: bounded LRU eviction in both caches.
- **TD-009** — Accepted because preload is best-effort by design and transient
  failures self-heal on retry. Removal: throttled dev warning + failure marker
  consistent with the sprite-drawer persistent-failure guard, with a test.
- **TD-010** — Accepted because indirect coverage (gameplay-pass, sprite
  integration, architecture tests) has caught regressions so far. Removal:
  composed renderer+drawer parity tests for both backends/themes and a
  client↔server wiring(contract) test.
- **TD-011** — Accepted because the report is a historical execution record.
  Removal: append a dated addendum with current validation status; schedule
  the manual ramp-feel assessment or explicitly drop it.
- **TD-012** — Accepted because mountain/snow paths are few per decor at fixed
  viewport and the leak is slow (entries only minted on blend/resize). Removal:
  bounded eviction (LRU or clear-above-N) in all 4 caches, ideally with the key
  quantized so blend steps share entries; regression test asserting cache size
  stays bounded across many distinct keys.
- **TD-013** — Accepted because Canvas/Skia APIs genuinely differ and shared
  layout/geometry extraction is already done; only backend-drawer decisions
  remain duplicated. Removal: shared pure helpers consumed by both backends,
  proven by TD-017 composed parity tests before/after; duplication ratchet
  baseline updated only on real removal.
- **TD-014** — Accepted because OutRun's file layout mirrors the other games'
  renderer split and no change is currently blocked by it. Removal: split
  `OutrunCanvasVisuals`/`OutrunSkiaVisuals`/`OutrunVisualHelpers`/
  `OutrunRenderShared` along existing drawer seams (road, scenery, vehicles,
  HUD) and extract the >100-line functions, suite kept green.
- **TD-015** — Accepted because each cast sits at a framework boundary
  (`Renderer` generics, `EffectDrawer` registration) with no typed alternative
  today, and the audio `any` predates use of the canonical `IAudioPlayer`.
  Removal: type `OutrunAudioSystem` against `IAudioPlayer` in
  `packages/core/src/audio/IAudioPlayer.ts`; fix the `EffectDrawer` mismatch
  at the `OutrunThemeModule`/`RendererUtils` boundary instead of `as never`;
  drop the `Renderer<…, any>` + eslint-disable; add a draw-validity guard test.
- **TD-016** — Accepted because the system is Presentation-phase (audio cues
  only, no simulation/snapshot impact) and the missed-cue path needs a
  restart specifically during countdown. Removal: reset `lastPhase` in
  `onRestart()` (or derive transition state from `RaceState`), read speed
  thresholds from config, and cover restart-during-countdown with a unit test
  using a fake `IAudioPlayer` spy.
- **TD-017** — Accepted because strong pure-function coverage (21 suites/190
  tests green at scan) has caught regressions so far. Removal: composed
  Canvas+Skia renderer+drawer parity tests (local-space assertion per
  `OPERATING_CONTRACT.md` §7), hook tests for keyboard/gamepad/touch adapters,
  and isolated tests for the indirect-only systems.
- **TD-018** — Accepted because the catch is a deliberate feature-detect
  fallback (`matchMedia` throwing just means "haptics stay enabled"). Removal:
  either consciously accept with a one-line comment stating that intent, or
  add a throttled dev warning consistent with TD-009's fix.
- **TD-019** — Accepted because the procedural ink-wash backdrop is a designed
  fallback when optional village art fails. Removal: clear the request latch on
  failure (retry next frame) and add a throttled dev warning, with a regression
  test, consistent with TD-009's fix.
- **TD-020** — Accepted because each cast sits at a framework boundary
  (component registry, Skia `RenderContext`) with no typed alternative today.
  Removal: fix the owning boundary (typed component lookup, shared Skia canvas
  type) and delete the cast; ratchet baseline updated only on real removal.
- **TD-021** — Accepted because splits without behavior change are pure
  refactoring cost, and Hit & Run already has the composed-test safety net that
  Flappy's TD-002 lacks. Removal: split along existing seams (presentation
  renderers, AI state machines, themes, app screen sub-components) with the
  54-suite Hit & Run Jest project kept green.
- **TD-022** — Accepted because each shim still has one live or test consumer.
  Removal: point `HitAndRunGame` at `debug/HitRunDebugMetrics`, migrate tests to
  the canonical animator/theme resolvers, delete the shims after a
  zero-consumer grep, and drop the `HitRunScreenShake` re-export if no
  production consumer remains.

## Recommended next-sprint candidates

Prioritized 2026-12-16. Core: **TD-009** (6.0, S) + **TD-004** (4.0, S).
Piggybacks in the same neighborhoods: **TD-007** (S), **TD-008** (S).
Enabler slice: **TD-010** scoped to composed Canvas+Skia renderer/drawer
tests — prerequisite safety net before TD-002/TD-003. If capacity remains:
**TD-006** (3.0, M), then **TD-005** (M).

Explicitly excluded: **TD-001** (2.67) until the fund-authoritative-multiplayer
vs. remove-the-path product decision is made — it is decision-gated, not
effort-gated; **TD-003** (XL) until TD-010 lands; TD-002 until TD-010 lands.

**OutRun addendum (scanned/prioritized 2026-12-16):** **TD-012** (6.0, S) ties
TD-009 as top quick win — bounded-cache fix in both backends. Piggyback in the
audio file: **TD-016** (S) with **TD-015** (M) if capacity. Enabler slice:
**TD-017** scoped to composed Canvas+Skia renderer/drawer parity tests —
prerequisite before TD-013/TD-014. Excluded until TD-017 lands: **TD-013**
(XL), TD-014. TD-018 may be consciously accepted as-is (documented
feature-detect fallback) instead of fixed.

**Hit & Run addendum (scanned 2026-12-16):** **TD-019** (4.0, S) piggybacks
TD-009 as the same silent-latched-preload fix class (both backends). Piggyback:
**TD-022** (S). TD-020 (casts, M) needs the owning core/Skia boundary typed
first; TD-021 (L) is unblocked by Hit & Run's existing composed tests but
capacity-gated. See `production/sprints/sprint-002-flappy-tech-debt.md`.
