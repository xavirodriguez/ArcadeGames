# Technical Debt Register

Last updated: 2026-12-18 (Sprint 002 rebaseline — see note below; other games' items unchanged)
Total items: 18 | Estimated total effort: 5×L + 2×XL + 3×M + 8×S

> Created by the first `/tech-debt scan`, scoped to **Flappy Bird**
> (`src/games/flappybird/**`, `src/app/flappybird/index.tsx`,
> `server/src/FlappyBirdRoom.ts`). The 2026-12-16 `/tech-debt scan outrun`
> appended **TD-012–TD-018**, scoped to OutRun (`src/games/outrun/**`,
> `src/hooks/outrun/**`, `src/app/outrun/**`, `src/hooks/useOutrunGame.ts`).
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

| ID     | Category      | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Files                                                                                                                                                                                    | Effort | Impact   | Priority | Added      | Sprint                                                |
| ------ | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | -------- | -------- | ---------- | ----------------------------------------------------- |
| TD-009 | Code Quality  | Silent sprite-preload failures: 4× `.catch(() => {})` makes load failures invisible (entity not drawn, retried per frame); contradicts the no-silent-fallback rule in `docs/agents/OPERATING_CONTRACT.md` §2                                                                                                                                                                                                                                                                                                                                                                    | `rendering/FlappyBirdCanvasVisuals.ts:410,573,763`, `rendering/FlappyBirdSkiaVisuals.ts:68`                                                                                              | S      | Med      | 6.0      | 2026-12-15 | Next sprint                                           |
| TD-012 | Performance   | Unbounded scenery path caches: 4 module-level `Map`s (Canvas+Skia mountain/snow) only ever `set` — no eviction, cap, or clear. Key embeds continuous `decorBlend.toFixed(3)`, `screenW`, `horizonY` and full profile floats, so every decor-blend step/resize mints a permanent entry (long-session leak; worse than TD-008's bounded clear-all)                                                                                                                                                                                                                                | `src/games/outrun/rendering/OutrunCanvasVisuals.ts:327-328,364-373`, `OutrunSkiaVisuals.ts:353-354,386-395`, key at `OutrunScenery.ts:213-217`                                           | S      | Med      | 6.0      | 2026-12-16 | Next sprint                                           |
| TD-004 | Architecture  | `InputBufferSystem` keeps gameplay state in a `static` Map shared across worlds: no expiry (`update()` is a no-op), empty sets/dead entities never pruned, nothing in snapshot/rollback, redundant double-consume                                                                                                                                                                                                                                                                                                                                                               | `systems/FlappyBirdInputSystem.ts:14-43,106-111`                                                                                                                                         | S      | Med      | 4.0      | 2026-12-15 | Next sprint                                           |
| TD-006 | Code Quality  | Production type casts at boundaries: `"Ground" as any`, `world as any` into `createEmitter`, `canvas as unknown as SkCanvas`, 2× `(game as unknown as FlappyBirdGame)` because the session hook's return type lacks `setMultiplayerMode`/`updateFromServer`                                                                                                                                                                                                                                                                                                                     | `systems/FlappyBirdCollisionSystem.ts:86`, `systems/FlappyBirdGlideSystem.ts:66`, `rendering/FlappyBirdSkiaVisuals.ts:52`, `src/app/flappybird/index.tsx:164,170`                        | M      | Med      | 3.0      | 2026-12-15 | Next sprint if capacity                               |
| TD-001 | Architecture  | Multiplayer room is a stub with a broken client/server contract: no simulation, `jump` handler is a no-op, birds never move, and the server allows only `jump` while the client sends `flap` with schema `["flap","glide"]` (decision paper authored 2026-12-24: `docs/specs/flappy-multiplayer-decision.md`, awaiting sign-off)                                                                                                                                                                                                                                                           | `server/src/FlappyBirdRoom.ts`, `src/app/flappybird/index.tsx`, `docs/specs/flappy-multiplayer-decision.md`                                                                              | L      | Critical | 2.67     | 2026-12-15 | Awaiting sign-off (`ST-025`)                          |
| TD-003 | Code Quality  | Canvas×Skia × Neon×OfficePaper draw-logic duplication (~2,300 lines across 4 visual files); layout/geometry re-implemented per backend, divergence risk on every visual change                                                                                                                                                                                                                                                                                                                                                                                                  | `rendering/FlappyBirdCanvasVisuals.ts`, `rendering/FlappyBirdSkiaVisuals.ts`, `mods/officePaper/OfficePaperCanvasVisuals.ts`, `mods/officePaper/OfficePaperSkiaVisuals.ts`               | XL     | High     | 2.25     | 2026-12-15 | Backlog (after TD-010)                                |
| TD-013 | Code Quality  | Canvas×Skia × Classic/Motorcycle drawer duplication: mirrored ~20-function sets over 832+891 lines, 219 exact shared nonblank lines; `drawRoadSprite` 211 (Canvas) vs 227 (Skia) lines, motorcycle frame 97 vs 102. Backend-neutral layout is already extracted (`OutrunRenderShared`, `OutrunVisualHelpers`, `OutrunScenery`, `RoadProjection`); residual risk is geometry decisions re-implemented inside backend drawers                                                                                                                                                     | `src/games/outrun/rendering/OutrunCanvasVisuals.ts`, `OutrunSkiaVisuals.ts`, `mods/motorcycle/ArcadeMotorcycleDrawers.ts`                                                                | XL     | High     | 2.25     | 2026-12-16 | Backlog (after TD-017)                                |
| TD-010 | Test Debt     | Seams untested: no composed renderer+drawer tests for Flappy visuals (architecture/import tests only), no screen↔server wiring test, no isolated tests for pipe-movement/announcement/render/encounter systems; room test asserts the stub initializes                                                                                                                                                                                                                                                                                                                          | `__tests__/FlappyThemeArchitecture.test.ts`, `server/src/__tests__/FlappyBirdRoom.test.ts`                                                                                               | L      | High     | 2.0      | 2026-12-15 | Next sprint (scoped slice)                            |
| TD-017 | Test Debt     | Seams untested: no composed `CanvasRenderer`/`SkiaRenderer`+drawer tests (registration exercised only via `any` mock renderers — no real draw, local-space, or parity assertion); `useOutrunKeyboardControls`/`useOutrunGamepadControls`/`useOutrunTouchControls` have zero tests (only haptics polling is tested); `ColorScriptSystem`/`TrafficSpawnSystem`/`TrafficSystem`/`ParallaxSystem`/`OutrunAudioSystem` covered only indirectly via gameplay integration. Pure layout/palette/projection coverage is broad (21 suites/190 tests) — gaps are at composition boundaries | `src/games/outrun/__tests__/OutrunVisualMods.test.ts:192-219`, `src/hooks/outrun/useOutrunKeyboardControls.ts`, `useOutrunGamepadControls.ts`, `useOutrunTouchControls.ts`               | L      | High     | 2.0      | 2026-12-16 | Next sprint (scoped slice; enabler for TD-013/TD-014) |
| TD-002 | Code Quality  | God files/functions: 4 files >500 lines; `FlappyBirdScreen` (~354 lines) mixes boot, theme, daily, multiplayer, keyboard/touch, mutators, sub-components and styles                                                                                                                                                                                                                                                                                                                                                                                                             | `rendering/FlappyBirdCanvasVisuals.ts` (884), `rendering/FlappyBirdSkiaVisuals.ts` (869), `FlappyBirdGame.ts` (676), `src/app/flappybird/index.tsx` (637)                                | L      | Med      | 2.0      | 2026-12-15 | Backlog (after TD-010)                                |
| TD-015 | Code Quality  | Boundary `any`/casts in OutRun despite canonical types: `OutrunAudioSystem` takes `audio: any` although every method used (`playSFX`/`playLoop`/`updateLoop`/`stopLoop`) exists on core `IAudioPlayer`; `Renderer<…, any>` ×2 (one behind `eslint-disable`); `effect as never` ×2 hides an `EffectDrawer` contract mismatch — the bare-function-drawer risk in `docs/agents/OPERATING_CONTRACT.md` §7                                                                                                                                                                           | `src/games/outrun/systems/OutrunAudioSystem.ts:10,19`, `OutrunGame.ts:357-358`, `rendering/OutrunRendererManager.ts:18,20,34,53`                                                         | M      | Med      | 2.0      | 2026-12-16 | Next sprint if capacity (piggyback TD-016)            |
| TD-005 | Architecture  | Mutable system-instance state: `isMultiplayer` gates `update()` outside world/snapshot; `JuiceOrchestrator` lazily captures the first `World` while restart swaps worlds without recreating systems (stale-world risk to verify/fix)                                                                                                                                                                                                                                                                                                                                            | `systems/FlappyBirdInputSystem.ts:53-61,136`; cf. `packages/core/src/runtime/BaseGame.ts:1018`                                                                                           | M      | Med      | 2.0      | 2026-12-15 | Next sprint if capacity                               |
| TD-007 | Dependency    | Deprecated-but-live APIs: `@deprecated deferred?` params still passed (`deferred: true`) by a live caller; deprecated theme resolvers + compat drawer shapes kept alive only by tests                                                                                                                                                                                                                                                                                                                                                                                           | `EntityFactory.ts:27,43`, `systems/FlappyBirdGameStateSystem.ts:158`, `mods/registry.ts:27-49`, `mods/typesCompat.ts`                                                                    | S      | Low      | 2.0      | 2026-12-15 | Next sprint (piggyback)                               |
| TD-008 | Performance   | Gradient/shader cache clear-all thrash: both caches `.clear()` entirely above 40 entries while keys embed width/height/pulse, so resize/scenario churn evicts everything (bounded, but wasteful)                                                                                                                                                                                                                                                                                                                                                                                | `rendering/FlappyBirdCanvasVisuals.ts:141-149`, `rendering/FlappyBirdSkiaVisuals.ts:126-132`                                                                                             | S      | Low      | 2.0      | 2026-12-15 | Next sprint (piggyback)                               |
| TD-014 | Code Quality  | God files/functions: 5 prod files >500 lines; 17 functions ≥50 lines, largest `drawRoadSpriteSkia` (227) / `drawRoadSpriteCanvas` (211), `resolveOutrunTrafficVehicleGeometry` (172), `buildOutrunSceneryLayout` (159), `projectRoad` (135). `visualDefaults.ts` (523) is mostly data — lower concern within this item                                                                                                                                                                                                                                                          | `src/games/outrun/rendering/OutrunSkiaVisuals.ts` (891), `OutrunCanvasVisuals.ts` (832), `OutrunVisualHelpers.ts` (581), `OutrunRenderShared.ts` (578), `config/visualDefaults.ts` (523) | L      | Med      | 1.33     | 2026-12-16 | Backlog (after TD-017)                                |
| TD-011 | Documentation | Stale validation record claims no tests were ever executed (superseded: 97 passing); manual ramp/balance feel assessment remains open                                                                                                                                                                                                                                                                                                                                                                                                                                           | `docs/agents/flappy-gameplay-pass-report.md:51,55`                                                                                                                                       | S      | Low      | 1.0      | 2026-12-15 | Backlog                                               |
| TD-016 | Architecture  | `OutrunAudioSystem` mutable presentation state with incomplete restart reset: 7 instance fields live outside the world (Presentation phase, so not snapshot-critical), but `onRestart()` resets 6 and **not `lastPhase`** — a restart during countdown leaves `lastPhase === "countdown"` with `countdownPlayed` reset, so the countdown cue cannot replay. Also hard-coded speed constants (`12000`, `6000`) instead of config values                                                                                                                                          | `src/games/outrun/systems/OutrunAudioSystem.ts:11-17,68,93,130-138`                                                                                                                      | S      | Low      | 1.0      | 2026-12-16 | Next sprint (piggyback TD-015)                        |
| TD-018 | Code Quality  | Silent `catch (_e) {}` around `window.matchMedia` in haptic gating: benign intent (feature-detect fallback) but the failure is invisible; no throttled dev warning or marker, unlike the sprite-drawer persistent-failure guard                                                                                                                                                                                                                                                                                                                                                 | `src/hooks/outrun/useOutrunHaptics.ts:77`                                                                                                                                                | S      | Low      | 1.0      | 2026-12-16 | Backlog (consciously accept or piggyback)             |

## Why each item was accepted (origin + removal condition)

TD-001–TD-011 were **discovered by scan on 2026-12-15**, not consciously traded
off at authoring time; they are accepted into the register pending
prioritization. TD-012–TD-018 were likewise discovered by scan on
**2026-12-16** (`/tech-debt scan outrun`). Shared removal condition: the item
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

---

## Phase 1 contract consolidation — Wave 2 backlog (decided 2026-12-17)

Wave 1 (P0 only, per user decision) is tracked as **ADR-006** (InputValidator
per-room scoping) and **ADR-007** (ConfigService structural schema). The
following items were audited against `fix/lint00` @ `593f147`, decided, and
explicitly deferred to Wave 2. They are decided directions, not open questions:

| Item                                                                                          | Decision recorded                                                                                                                                                                                         | Notes                                                                                                                                                                    |
| --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `RenderCommand` fallback union (`RenderTypes.ts:94`)                                          | **Option A: closed union**, delete `{ type: string; data: … }` fallback (YAGNI; add `custom:*` only when a real consumer exists)                                                                          | Restore discriminated-union value; exhaustiveness test for both renderer backends                                                                                        |
| `createBuilderInstance` internal export                                                       | **Explicit internal subpath** for monorepo consumption; keep public barrel clean — **Resuelto** (ADR-011)                                                                                                 | 3 consumers in `packages/gameplay-kit/src/arcade/builders/ArcadeEntityBuilder.ts` via `@tiny-aster/core/internal`; do NOT rename to `_createBuilderInstance`             |
| `MultiGameTestCampaign` / `TestTransport`                                                     | **Direct breaking move** to `@tiny-aster/core/testing` subpath, no deprecation window (no external consumers)                                                                                             | Requires new `src/testing/index.ts`, tsup entry, `./testing` export, dts, test-import updates; `MultiGameTestCampaign` is `@public`-tagged fixture                       |
| `IAudioPlayer` contract                                                                       | Separate `AudioAssetSource` (load) vs `AudioPlayOptions` (play); no indiscriminate `AudioPlayOptions`                                                                                                     | `WebAudioPlayer` + `ExpoAudioPlayer` must satisfy the same contract without casts                                                                                        |
| Asset source unification                                                                      | Shared `AssetSource` type across `AssetDescriptorSchema`, `IAssetProvider`, `WebAssetProvider`, RN adapters, `AssetLoader`, **and `StoryPackageLoader.load` (line 102, same `string \| unknown` defect)** | Final shape follows actual Expo/web/imported-asset usage                                                                                                                 |
| Barrel cleanup                                                                                | **Resuelto** (ADR-011: `index.ts` solo exports públicos explícitos; internos vía `@tiny-aster/core/internal`; `stripInternal` para `InternalWorldAccess`; guard `scripts/check-core-barrel.ts`)           | Incluía `ComponentCloner`, `./ecs/storage`, `EntityBounds` en `BroadPhaseScratch.boundsPool`, `bindWindowResizeListener`, `InternalWorldAccess`/`getSerializationView()` |
| Registry immutability                                                                         | Per-registry strategy: `as const`/`satisfies`/freeze for `EASING_FUNCTIONS` + deep-frozen `DEFAULT_AUDIO_PRESETS`; freeze container only for `TransitionRegistry`                                         | Never freeze `Map`/`Set` expecting runtime protection                                                                                                                    |
| `readonly` on core classes                                                                    | Three policies: execution state mutable; stable service/collection refs `readonly`; config data `Readonly` + runtime protection                                                                           | Never `readonly` on `isUpdating`, `isReSimulating`, `isProcessing`, `state`, `isRunning`, `isPaused`                                                                     |
| Open string unions (`SystemConfig.phase?: SystemPhase \| string`, `TransitionOptions.easing`) | `string & {}` acceptable for extensibility; true restriction needs explicit registry                                                                                                                      | P3, piggyback only                                                                                                                                                       |

Full verification notes: memory `project:arcadegames` entry of 2026-12-17
("Verificación de la auditoría de Fase 1").

**Barrel cleanup (ADR-011, 2026-12-17): resuelto.** El barrel público de
`@tiny-aster/core` ya solo exporta API intencionada, los internos compartidos
van por `@tiny-aster/core/internal` y `scripts/check-core-barrel.ts` lo guarda
en `check:agent-guardrails`. Queda como deuda P3 separada la limpieza de los
release tags `ae-missing-release-tag` que API Extractor sigue reportando para
otros símbolos (no afecta a los símbolos de este cierre).

---

## Sprint 002 rebaseline (2026-12-18)

Audited against `master` (`9da61747`, CI/E2E green) before starting Sprint 002.
Plan: `production/sprints/sprint-002-flappy-tech-debt.md`. QA plan:
`production/qa/qa-plan-sprint-002-flappy-tech-debt-2026-12-16.md` (updated 2026-12-18).

- **Closed 2026-12-16 (already in *Resolved items* below):** TD-006, TD-007, TD-009
  — removed from Sprint 002 outstanding work (3.5 dev-days freed, kept unallocated;
  buffer maintained).
- **TD-004 — CLOSED 2026-12-18 (ST-020):** verification complete. Commit `4c8ac47d`
  replaced the legacy `static Map` / double-consume with a per-entity component
  buffer (`FlappyInput.flapBufferRemaining`, decremented per tick, zeroed on
  consume, cleared on bird death) reading multiplayer mode from the
  `FlappyBirdMultiplayerMode` world resource. Regression evidence:
  `src/games/flappybird/__tests__/FlappyInputBufferLifecycle.test.ts` (7 tests
  passing) — TTL expiry incl. boundary, single consume, death clears buffer, no
  residual state / cross-world isolation, snapshot→restore→repeat determinism,
  empty-buffer no-op. No production code change required (AC-07).
- **TD-005 — scope narrowed (ST-023; scope confirmed by user 2026-12-18):** the multiplayer-flag
  world-resource half already landed in `4c8ac47d`. Remaining work is only the
  per-world `JuiceOrchestrator` rebind (`FlappyBirdInputSystem.ts:96`,
  `this.juice ??= new JuiceOrchestrator(world)`) + restart regression test.
- **SO-002 — code landed in `4c8ac47d`:** `PlaySFX` listener guard
  (`BaseGame.ts:467`), `ScreenShakeSystem.runsWhileFrozen = true` and the
  `ContactDamageUtils.ts:140` resim guard; remaining work is regression tests (ST-021).
- **TD-012 (OutRun) explicitly excluded from Sprint 002** — context switch; stays
  in this register unchanged.
- **Stories created:** ST-018 (TD-010-slice), ST-019 (TD-008), ST-020 (TD-004
  verification), ST-021 (SO-002), ST-022 (SO-001), ST-023 (TD-005 narrowed),
  ST-024 (TD-011), ST-025 (TD-001-DEC), ST-026 (TD-003-SPIKE), ST-027 (TD-002-SPIKE).

---

## Resolved items (2026-12-16, Sprint 002)

| ID | Resolution | Evidence | Commit |
|----|-----------|----------|--------|
| TD-006 | Removed 4 production boundary casts by fixing owning contracts | `Ground` added to `FlappyBirdComponentRegistry`; `createEmitter` typed via inference (no cast); Skia path already uses typed `asSkCanvas`; session-hook return type narrows to `FlappyBirdGame` after `if (game)` guard, eliminating both `(game as unknown as FlappyBirdGame)` | `4c3de50ac refactor(flappy): remove production boundary casts` |
| TD-007 | Removed deprecated compatibility APIs | `deferred` params + `_deferred` args deleted from `EntityFactory` and `FlappyBirdGameStateSystem` caller; `resolveFlappyCanvasVisuals`/`resolveFlappySkiaVisuals` deleted, consumers migrated to `resolveFlappyTheme`; `typesCompat.ts` deleted; zero `@deprecated` in production; zero references to old resolvers/types | `e593e0c47 refactor(flappy): remove deprecated compatibility APIs` |
| TD-009 | Surfaced silent sprite-preload failures | Replaced 4 silent `.catch(() => {})` in `FlappyBirdCanvasVisuals.ts` (pipe, ground, nebula) and `FlappyBirdSkiaVisuals.ts` (stretched sprite) with `reportSpriteDrawFailure` + `get*SpriteLoadState`. Dev warning on first failure; magenta placeholder after 30 frames (regression guard #106). Fallback procedural rendering preserved. | `a39dd5d4b refactor(flappy): TD-009 — surface silent sprite-preload failures` |
| TD-004 | Input-buffer lifecycle verified (per-entity component buffer) | Per-entity `FlappyInput.flapBufferRemaining` (decremented per tick, zeroed on consume, cleared on bird death); multiplayer mode from `FlappyBirdMultiplayerMode` world resource; snapshot-covered. Regression: `FlappyInputBufferLifecycle.test.ts` (7 tests) — TTL expiry incl. boundary, single consume, death clears, no cross-world residual, snapshot→restore→repeat determinism, empty-buffer no-op. No production change (AC-07). | `4c8ac47d` (impl) + ST-020 test |

Validation at resolution time:
- TypeScript: no errors in `src/games/flappybird/**` or `src/app/flappybird/index.tsx`
- Flappy Bird Jest (TD-006/TD-007): 15 suites / 97 tests passing
  (`pnpm exec jest --config src/games/flappybird/jest.config.cjs --runInBand`)
- Flappy Bird Jest (TD-009): blocked by preexisting syntax error in
  `packages/core/src/audio/AudioEventMap.ts:113` (missing comma before a
  `//` comment between object properties). This error is unrelated to TD-009
  and exists in the commit base `5c0771e`. Typecheck passes for all TD-009
  modified files.
- Typecast ratchet: passed, casts reduced vs baseline
- Duplication ratchet: passed, no increase vs baseline
- `check:agent-guardrails`: color-literals check failed on preexisting
  `packages/games/src/asteroids/systems/AsteroidInputSystem.ts:232` (unrelated
  file, not touched by TD-006/TD-007/TD-009); duplication and other guards passed

## Resolved items (2026-12-18, Sprint 002)

- **TD-008** — `src/games/flappybird/rendering/FlappyLruCache.ts` + `FlappyBirdCanvasVisuals.ts` + `FlappyBirdSkiaVisuals.ts`: replaced clear-all `Map` caches with a bounded LRU (`BoundedLruCache`, cap 40) that refreshes recency on `get` and evicts only the LRU entry; preserved Canvas context-identity full clear. Evidence: `src/games/flappybird/__tests__/FlappyVisualCacheBounds.test.ts` (17 suites / 113 tests) + ST-019.
- **TD-010 (slice)** — `src/games/flappybird/__tests__/FlappyRenderComposition.test.ts`: composed real `CanvasRenderer`/`SkiaRenderer` with real Flappy drawers from `resolveFlappyTheme` for both themes; asserts local draw-space origin `world − camera` ±1px, negative double-translation, camera shake relative placement, bare-function drawer rejection, letterboxed viewport. Evidence: 18 suites / 129 tests + ST-018. (Full TD-010 remainder unchanged.)

## Resolved items (2026-12-24, Sprint 002)

- **TD-005 (narrowed scope)** — `src/games/flappybird/systems/FlappyBirdInputSystem.ts`: replaced instance-bound `private juice` with `WeakMap<World, JuiceOrchestrator>` (`getJuice(world)`), preventing stale `World` references across `BaseGame.restart()` or system reuse while keeping `FlappyBirdMultiplayerMode` world-resource reads intact. Evidence: `src/games/flappybird/__tests__/FlappyRestartWorld.test.ts` (8/8 tests; Flappy Jest 21 suites / 149 tests) + `production/qa/evidence/ST-023/evidence.md` (`ST-023`).
- **TD-011** — `docs/agents/flappy-gameplay-pass-report.md`: appended dated validation-status addendum recording Flappy Jest (21 suites / 149 tests), `check:agent-guardrails`, `docs:check`, and `ci` status while keeping manual ramp/balance/legibility items explicitly open. Evidence: `production/qa/evidence/ST-024/evidence.md` (`ST-024`).
