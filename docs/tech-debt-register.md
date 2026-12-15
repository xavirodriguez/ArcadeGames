# Technical Debt Register

Last updated: 2026-12-15
Total items: 11 | Estimated total effort: 3×L + 1×XL + 2×M + 5×S

> Created by the first `/tech-debt scan`, scoped to **Flappy Bird**
> (`src/games/flappybird/**`, `src/app/flappybird/index.tsx`,
> `server/src/FlappyBirdRoom.ts`). Items in other games/packages are not yet
> registered. Priority = (Impact × Frequency of encounter) / Effort, with
> Impact/Frequency scored 1–3 and Effort S=1, M=2, L=3, XL=4.
>
> Scan baseline evidence (2026-12-15): 0 `TODO`/`FIXME`/`HACK`, 6 `@deprecated`,
> 5 production cast sites, 4 files >500 lines, 16 functions >=50 lines.
> Flappy Jest suite green at scan time: 15 suites / 97 tests
> (`pnpm exec jest --config src/games/flappybird/jest.config.cjs --runInBand`).

| ID | Category | Description | Files | Effort | Impact | Priority | Added | Sprint |
|----|----------|-------------|-------|--------|--------|----------|-------|--------|
| TD-001 | Architecture | Multiplayer room is a stub with a broken client/server contract: no simulation, `jump` handler is a no-op, birds never move, and the server allows only `jump` while the client sends `flap` with schema `["flap","glide"]` | `server/src/FlappyBirdRoom.ts`, `src/app/flappybird/index.tsx` | L | Critical | 3.0 | 2026-12-15 | Backlog |
| TD-002 | Code Quality | God files/functions: 4 files >500 lines; `FlappyBirdScreen` (~354 lines) mixes boot, theme, daily, multiplayer, keyboard/touch, mutators, sub-components and styles | `rendering/FlappyBirdCanvasVisuals.ts` (884), `rendering/FlappyBirdSkiaVisuals.ts` (869), `FlappyBirdGame.ts` (676), `src/app/flappybird/index.tsx` (637) | L | Med | 2.0 | 2026-12-15 | Backlog |
| TD-003 | Code Quality | Canvas×Skia × Neon×OfficePaper draw-logic duplication (~2,300 lines across 4 visual files); layout/geometry re-implemented per backend, divergence risk on every visual change | `rendering/FlappyBirdCanvasVisuals.ts`, `rendering/FlappyBirdSkiaVisuals.ts`, `mods/officePaper/OfficePaperCanvasVisuals.ts`, `mods/officePaper/OfficePaperSkiaVisuals.ts` | XL | High | 2.25 | 2026-12-15 | Backlog |
| TD-004 | Architecture | `InputBufferSystem` keeps gameplay state in a `static` Map shared across worlds: no expiry (`update()` is a no-op), empty sets/dead entities never pruned, nothing in snapshot/rollback, redundant double-consume | `systems/FlappyBirdInputSystem.ts:14-43,106-111` | S | Med | 4.0 | 2026-12-15 | Backlog |
| TD-005 | Architecture | Mutable system-instance state: `isMultiplayer` gates `update()` outside world/snapshot; `JuiceOrchestrator` lazily captures the first `World` while restart swaps worlds without recreating systems (stale-world risk to verify/fix) | `systems/FlappyBirdInputSystem.ts:53-61,136`; cf. `packages/core/src/runtime/BaseGame.ts:1018` | M | Med | 2.0 | 2026-12-15 | Backlog |
| TD-006 | Code Quality | Production type casts at boundaries: `"Ground" as any`, `world as any` into `createEmitter`, `canvas as unknown as SkCanvas`, 2× `(game as unknown as FlappyBirdGame)` because the session hook's return type lacks `setMultiplayerMode`/`updateFromServer` | `systems/FlappyBirdCollisionSystem.ts:86`, `systems/FlappyBirdGlideSystem.ts:66`, `rendering/FlappyBirdSkiaVisuals.ts:52`, `src/app/flappybird/index.tsx:164,170` | M | Med | 3.0 | 2026-12-15 | Backlog |
| TD-007 | Dependency | Deprecated-but-live APIs: `@deprecated deferred?` params still passed (`deferred: true`) by a live caller; deprecated theme resolvers + compat drawer shapes kept alive only by tests | `EntityFactory.ts:27,43`, `systems/FlappyBirdGameStateSystem.ts:158`, `mods/registry.ts:27-49`, `mods/typesCompat.ts` | S | Low | 2.0 | 2026-12-15 | Backlog |
| TD-008 | Performance | Gradient/shader cache clear-all thrash: both caches `.clear()` entirely above 40 entries while keys embed width/height/pulse, so resize/scenario churn evicts everything (bounded, but wasteful) | `rendering/FlappyBirdCanvasVisuals.ts:141-149`, `rendering/FlappyBirdSkiaVisuals.ts:126-132` | S | Low | 2.0 | 2026-12-15 | Backlog |
| TD-009 | Code Quality | Silent sprite-preload failures: 4× `.catch(() => {})` makes load failures invisible (entity not drawn, retried per frame); contradicts the no-silent-fallback rule in `docs/agents/OPERATING_CONTRACT.md` §2 | `rendering/FlappyBirdCanvasVisuals.ts:410,573,763`, `rendering/FlappyBirdSkiaVisuals.ts:68` | S | Med | 4.0 | 2026-12-15 | Backlog |
| TD-010 | Test Debt | Seams untested: no composed renderer+drawer tests for Flappy visuals (architecture/import tests only), no screen↔server wiring test, no isolated tests for pipe-movement/announcement/render/encounter systems; room test asserts the stub initializes | `__tests__/FlappyThemeArchitecture.test.ts`, `server/src/__tests__/FlappyBirdRoom.test.ts` | L | High | 2.0 | 2026-12-15 | Backlog |
| TD-011 | Documentation | Stale validation record claims no tests were ever executed (superseded: 97 passing); manual ramp/balance feel assessment remains open | `docs/agents/flappy-gameplay-pass-report.md:51,55` | S | Low | 1.0 | 2026-12-15 | Backlog |

## Why each item was accepted (origin + removal condition)

All items were **discovered by scan on 2026-12-15**, not consciously traded off
at authoring time; they are accepted into the register pending prioritization.
Shared removal condition: the item leaves the register only when its fix lands
with a regression test/executable guard per `docs/agents/OPERATING_CONTRACT.md` §2.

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

## Recommended next-sprint candidates

Quick wins first (highest priority score, S effort): **TD-004**, **TD-009**,
then **TD-007**. TD-001 is the only Critical-impact item and needs an explicit
product decision (fund authoritative multiplayer vs. remove the path) before
it can be estimated as a sprint item.
