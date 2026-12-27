# F0 — Contract Consolidation Audit Report

**Repository:** `xavirodriguez/ArcadeGames`  
**Current SHA:** `148893bec6429397b59c0e5114ad969144422fe0`  
**Current Branch:** `fix/geo-suelo`  
**Status:** Working tree clean, read-only audit. No source files modified.

---

## 1. Executive Summary

This audit establishes the baseline facts and specifications for consolidating the **GameplayFreeze**, **Temporal**, **ECS generic**, and **InputFrame** contracts across `@arcadekernel/core`, `@arcadekernel/network`, `@arcadekernel/gameplay-kit`, the Expo application (`src/`), and the Colyseus authoritative server (`server/`).

### Core Discoveries
1. **GameplayFreeze Authority Fragmentation:** Multiple systems bypass the priority/cooldown matrix of `HitStopSystem` by directly writing `world.setResource("GameplayFreeze", ...)` (`SpaceInvadersCollisionSystem:125, 151`) or invoking `enterGameplayFreeze` (`HitRunFeedbackSystem:89`, `ShmupJuiceHelpers:32`). `exitGameplayFreeze` has zero production callers. Furthermore, `SpaceInvadersGame` and `GeometryWarsGame` fail to register `HitStopSystem` in headless server rooms (it was registered only in client scene scenes).
2. **Temporal Discrepancy & Tick Leakage:** `World.update(deltaTime)` unconditionally increments `this._tick++` at the entry point (`World.ts:772`), causing `World.tick` to advance continuously during `GameplayFreeze`, during `TimeScale=0`, and during `BaseGame.pause()` (which sets `IsPaused: true` but intentionally leaves `GameLoop` running for presentation). Conversely, `GameLoop.pause()` halts `tick()` entirely.
3. **ECS Generic Invariance & `as never` Ratchet Bypass:** `World.addSystem(system: System<TComponents, TEvents>)` requires exact invariance over `TComponents` and `TEvents` because `Schedule.getSystems()` returns `System<TComponents, TEvents>[]`. Subtyped games (`PongGame`, `ArkanoidGame`, `SpaceInvadersGame`) could not register shared systems (`HitStopSystem`, `MovementSystem`, `LootSystem`) without casts. Developers introduced `as never` because `scripts/typecast-ratchet.ts` tracked `as any` and `as unknown` but omitted `as never`.
4. **InputFrame Schema Duplication & Orphan Validator:** `BaseInputFrameSchema` in `server/src/BaseRoom.ts:19-25` duplicates `InputFrameSchema` from `packages/core/src/network/NetTypes.ts:8-19` with divergent length constraints. `InputValidator` (`packages/core/src/network/InputValidator.ts`) is completely orphaned (0 callers outside its unit test), while `BaseRoom.ts` performs redundant manual sanitization loops and linear searches over raw arrays instead of utilizing `InputRingBuffer`.

---

## 2. Workstream 1 — GameplayFreeze Ownership

### 2.1 Inventory of Reads and Writes

| File & Line | Operation | Caller / Context | Classification |
|---|---|---|---|
| `packages/core/src/runtime/GameplayFreezeMixin.ts:10` | `world.setResource("GameplayFreeze", { remaining })` | `enterGameplayFreeze` | General freeze helper |
| `packages/core/src/runtime/GameplayFreezeMixin.ts:20` | `world.deleteResource("GameplayFreeze")` | `exitGameplayFreeze` | General freeze helper |
| `packages/core/src/runtime/BaseGame.ts:628` | delegates to `enterGameplayFreeze` | `BaseGame.enterGameplayFreeze` | Engine facade |
| `packages/core/src/runtime/BaseGame.ts:635` | delegates to `exitGameplayFreeze` | `BaseGame.exitGameplayFreeze` | Engine facade (0 production callers) |
| `packages/core/src/ecs/Schedule.ts:174` | `world.getResource("GameplayFreeze")` | `Schedule.update` tick latch | Scheduler tick latch |
| `packages/core/src/ecs/Schedule.ts:183` | `freeze.remaining = Math.max(0, freeze.remaining - deltaTime)` | `Schedule.update` clock decrement | Authoritative clock mutation |
| `packages/core/src/ecs/Schedule.ts:236` | `world.deleteResource("GameplayFreeze")` | `Schedule.update` latch expiry | Authoritative cleanup |
| `src/games/shared/rendering/HitStopSystem.ts:106` | `freeze.remaining = durationSeconds` | `requestHitStop` (higher priority override) | Priority overwrite |
| `src/games/shared/rendering/HitStopSystem.ts:122` | `world.setResource("GameplayFreeze", { remaining, source: "juice" })` | `requestHitStop` (fresh hit-stop) | Canonical hit-stop write |
| `src/games/space-invaders/systems/SpaceInvadersCollisionSystem.ts:125` | `world.setResource("GameplayFreeze", { remaining: 0.05 })` | `onBossCombatHit` | Rogue direct hit-stop write |
| `src/games/space-invaders/systems/SpaceInvadersCollisionSystem.ts:151` | `world.setResource("GameplayFreeze", { remaining: 0.03 })` | `onInvaderCombatHit` | Rogue direct hit-stop write |
| `src/games/hitandrun/systems/HitRunFeedbackSystem.ts:89` | `enterGameplayFreeze(world, next)` | `applyHitStop` | Rogue helper hit-stop write |
| `src/games/vertical-shmup/juice/ShmupJuiceHelpers.ts:32` | `enterGameplayFreeze(world, seconds)` | Shadowed `requestHitStop` helper | Rogue helper hit-stop write |

### 2.2 Callers of `requestHitStop` vs Shadowed Helpers
- **Canonical `requestHitStop` (`src/games/shared/rendering/HitStopSystem.ts:74`):**
  - `src/games/shared/rendering/JuiceOrchestrator.ts:247`: Spawns catalog effects with `hitStopMs`.
  - Driven by:
    - `AsteroidsGame` (via `AsteroidCollisionSystem.ts:56, 308, 376`)
    - `PongGame` (via `PongCollisionSystem.ts:88`)
    - `ArkanoidGame` (via `ArkanoidCollisionSystem.ts:81, 154`)
    - `GeometryWarsGame` (via `GeometryWarsGameStateSystem.ts:71, 147`, `KineticAccumulatorSystem.ts:171`)
    - `SpaceInvadersGame` (via `SpaceInvadersCollisionSystem.ts:132, 244, 490`)
- **Shadowed `requestHitStop` (`src/games/vertical-shmup/juice/ShmupJuiceHelpers.ts:19`):**
  - Directly sets `enterGameplayFreeze(world, seconds)` without priority, cooldown, or `source: "juice"`.
  - Callers: `ShmupBombSystem.ts:97`, `ShmupCollisionSystem.ts:55, 105, 110, 178`.

### 2.3 Bootstrap Registration Paths & Headless Divergence
- **Asteroids:** `AsteroidsGame.ts:200` calls `registerSharedJuiceSystems(this.world, { kineticFlow: !this.isHeadless })`. Registered in Simulation phase in both web/mobile and headless server (`AsteroidsRoom.ts`).
- **Pong:** `PongGame.ts:236` registers `HitStopSystem` in Simulation phase in both web/mobile and headless server (`PongRoom.ts`).
- **Arkanoid:** `ArkanoidGame.ts:287` registers `HitStopSystem` in Simulation phase (single player).
- **Space Invaders Divergence:** `HitStopSystem` is registered in `SpaceInvadersGameScene.ts:180` (client scene), but is **NOT** registered in `SpaceInvadersGame.ts`! In headless `SpaceInvadersRoom.ts`, `SpaceInvadersGame` is booted without the scene. Consequently, any catalog event triggering `requestHitStop` prints a console warning and is dropped, while the direct writes at lines 125 and 151 set raw `GameplayFreeze` without policy management.
- **Geometry Wars Divergence:** Registered in `GeometryWarsGameScene.ts:83` (client scene), but **NOT** in `GeometryWarsGame.ts`. Headless `GeometryWarsRoom.ts` drops catalog hit-stops.

### 2.4 Minimum API Boundary
To establish one authoritative writer without conflating general freezes (cutscenes/dialogue) with Juice hit-stop:
1. **Clock Ownership:** `Schedule.ts` remains the exclusive decrementer and deleter of `GameplayFreeze.remaining`.
2. **Channel Ownership:**
   - `GameplayFreeze.source = "juice"` is reserved exclusively for `HitStopSystem` / `requestHitStop`.
   - General freezes (`enterGameplayFreeze`) must specify `{ source: "general", remaining?: number }` and must not overwrite an active Juice hit-stop unless priority is explicitly evaluated.
   - `requestHitStop` must never be shadowed or bypassed by gameplay systems.

---

## 3. Workstream 2 — Temporal Contract

### 3.1 Trace of Execution Path
```mermaid
flowchart TD
    GL["GameLoop.tick(now)"] --> PAUSE_CHECK{"isPaused?"}
    PAUSE_CHECK -- Yes --> RET["Return (no update)"]
    PAUSE_CHECK -- No --> ACC["accumulator += min(dt, maxDelta)"]
    ACC --> LOOP{"accumulator >= step (1/60s)?"}
    LOOP -- Yes --> SUB["updateSubscribers(step)"]
    SUB --> BG_UPD["BaseGame.update(step)"]
    BG_UPD --> W_UPD["World.update(deltaTime)"]
    W_UPD --> TICK_INC["World._tick++ (Unconditional)"]
    TICK_INC --> SCH_UPD["Schedule.update(world, deltaTime)"]
    SCH_UPD --> LATCH["Latch GameplayFreeze & IsPaused & TimeScale"]
    LATCH --> PHASES["Phase Iteration: Input -> Simulation -> Transform -> Collision -> GameRules -> Presentation"]
    PHASES --> EXPIRY["Expire latched GameplayFreeze if remaining <= 0"]
    EXPIRY --> FLUSH["World.flush()"]
    LOOP -- No --> RENDER["renderSubscribers(alpha)"]
```

### 3.2 Exact Advancement of `World.tick`
| Condition | `GameLoop.isRunning` | `BaseGame.isPaused` | `World.update` Called? | `World.tick` Advances? | Gameplay Systems Run? | Presentation Runs? |
|---|---|---|---|---|---|---|
| **Normal Play** | True | False | Yes | **Yes** (every 1/60s) | Yes | Yes |
| **GameplayFreeze** | True | False | Yes | **Yes** (every 1/60s) | **No** (Skipped) | **Yes** |
| **TimeScale = 0** | True | False | Yes | **Yes** (every 1/60s) | **No** (Skipped) | **Yes** |
| **BaseGame.pause()** | True | **True** (`IsPaused: true`) | Yes | **Yes** (every 1/60s) | **No** (Skipped) | **Yes** |
| **GameLoop.pause()** | True | (internal loop pause) | **No** | **No** (Frozen) | **No** | **No** |

**Crucial Finding:** In `BaseGame.ts:374-378`, the game loop subscription checks:
```typescript
this.loop.subscribeUpdate((dt) => {
  if (this.lifecycleState === GameLifecycleState.RUNNING || this.lifecycleState === GameLifecycleState.PAUSED) {
    this.update(dt);
  }
});
```
`BaseGame.pause()` deliberately keeps `GameLoop` running so that Presentation systems can update UI/animations while paused. However, because `World.update()` unconditionally increments `this._tick++` at `World.ts:772`, **simulation ticks advance while the game is paused**. In multiplayer or replay resimulation, this creates state desynchronization between paused wall-clock ticks and authoritative simulation frames.

### 3.3 State Partitioning: Snapshots vs Runtime Loop
- **Belongs Exclusively in Snapshots (Rollback & Replay):**
  - `World.tick` (authoritative frame counter).
  - Component storages (SoA / AoS).
  - Active entity bitsets, free entity pools, generations.
  - `gameplayRandom.getSeed()` / state.
  - Snapshot-registered resources:
    - `GameplayFreeze` (`{ remaining?: number, source?: string }`)
    - `JuiceHitStopPolicy` (`{ priority: number, cooldownRemaining: number, active: boolean }`)
- **Belongs Exclusively to the Runtime Loop (Never Serialized):**
  - `GameLoop` accumulator, frameHandle, watchdog timers, subscribers.
  - `renderRandom` (visual noise / particles).
  - Transient viewports, camera matrices, canvas handles.
  - `IsPaused` (runtime UI pause state).
  - `isUpdating`, `isReSimulating` (transient execution context flags).

---

## 4. Workstream 3 — ECS Generic Contract

### 4.1 Root Cause of Incompatibility
1. **Variance Conflict on `World<TComponents, TEvents>`:**
   - `World` contains both methods consuming `TComponents` (`addComponent`, `mutateComponent`) and producing `TComponents` (`getComponent`).
   - `World` contains `Schedule<TComponents, TEvents>`, which exposes `getSystems(): System<TComponents, TEvents>[]`.
   - Under TypeScript's strict type checking, this renders `World<TComponents>` **strictly invariant**.
2. **Rigid Parameterization in `World.addSystem`:**
   - `packages/core/src/ecs/World.ts:748`:
     ```typescript
     addSystem(system: System<TComponents, TEvents>, config: SystemConfig = {}): void
     ```
   - It demands that `system` must be parameterized with the exact `TComponents` of the World.
   - Shared systems (`HitStopSystem`, `MovementSystem`, `LootSystem`, `PowerUpSystem`, `KineticFlowSystem`) are defined using `CoreComponentRegistry`.
   - When a concrete game extends `BaseGame` with its own `PongComponentRegistry`, TypeScript rejects `System<CoreComponentRegistry>` because `System<CoreComponentRegistry>` is not assignable to `System<PongComponentRegistry>`.
3. **Ratchet Linter Circumvention:**
   - `scripts/typecast-ratchet.ts:56-60` inspects AST nodes for `SyntaxKind.AsExpression` and counts occurrences where the target type is `any` or `unknown`.
   - It **does not check `as never`**.
   - Developers unable to pass `HitStopSystem` or `KineticFlowSystem` bypassed the ratchet by writing `new HitStopSystem() as never` (`PongGame.ts:236`, `registerSharedJuiceSystems.ts:41`).

### 4.2 Minimal Type-Safe Proposed Solution
We verified using `tsc --strict` on reproduction test cases that modifying `World.addSystem` to be generic over the system's component/event requirements—while verifying that the World's components satisfy them—resolves the issue with **zero casts**:

```typescript
// packages/core/src/ecs/World.ts
public addSystem<
  SComponents extends ComponentRegistry = TComponents,
  SEvents extends EventRegistry = TEvents
>(
  system: System<SComponents, SEvents> & (
    [TComponents] extends [SComponents]
      ? [TEvents] extends [SEvents]
        ? unknown
        : { __eventMismatch: "World events do not satisfy system event requirements" }
      : { __componentMismatch: "World components do not satisfy system component requirements" }
  ),
  config: SystemConfig = {}
): void {
  this.defaultSchedule.addSystem(system as unknown as System<TComponents, TEvents>, config, this);
}
```
In conjunction, shared systems should accept generic type parameters defaulting to their minimum required shape:
```typescript
export class HitStopSystem<
  TComponents extends CoreComponentRegistry = CoreComponentRegistry,
  TEvents extends EventRegistry = EventRegistry
> extends System<TComponents, TEvents>
```
This guarantees compile-time rejection if a game attempts to add a system requiring components the game does not define, while allowing shared systems to be registered cleanly.

---

## 5. Workstream 4 — InputFrame Contract

### 5.1 Duplicated Schemas and Divergences

```
packages/core/src/network/NetTypes.ts (InputFrameSchema)
  ├── protocolVersion: z.number().optional()
  ├── tick: z.number().int().nonnegative()
  ├── timestamp: z.number().optional()
  ├── actions: z.array(z.string())
  └── axes: z.record(z.string(), z.number())

server/src/BaseRoom.ts (BaseInputFrameSchema) [DUPLICATE]
  ├── protocolVersion: z.number().optional()
  ├── tick: z.number().int().nonnegative()
  ├── timestamp: z.number().optional()
  ├── actions: z.array(z.string().max(32)).max(16)   <-- Added .max() constraints
  └── axes: z.record(z.string().max(32), z.number()) <-- Added .max() constraints

packages/network/src/NetTypes.ts (interface InputFrame) [INCONSISTENT]
  ├── protocolVersion: number  <-- Required, NOT optional!
  ├── tick: number
  ├── timestamp: number        <-- Required, NOT optional!
  ├── actions: string[]
  └── axes: Record<string, number>

packages/core/src/input/InputFrame.ts (interface CompactInputFrame) [BITMASK]
  ├── t: number
  ├── b: number                <-- 32-bit integer bitmask
  └── a?: [number, number]     <-- Analog axes tuple
```

### 5.2 Missing Runtime Validation & Orphan Modules
1. **Orphan `InputValidator` (`packages/core/src/network/InputValidator.ts`):** Contains static methods `validateFrame` and `sanitizeFrame` checking tick progression, `maxTickDelta=10`, NaN/Infinity checks, and axis clamping. Grep confirms it has **0 production callers**; it is only exercised in `packages/core/tests/InputValidator.test.ts`.
2. **Ad-Hoc Redundant Sanitization in `server/src/BaseRoom.ts:151-196`:** Instead of leveraging `InputValidator`, `BaseRoom.ts` parses `BaseInputFrameSchema`, performs an unchecked cast `as unknown as InputFrame`, and then manually runs for-loops to sanitize axes, clamp bounds, filter allowed actions, and check timestamps.
3. **Linear Buffer Lookups:** `BaseRoom.ts:197-200` checks duplicate ticks using `buffer.some(f => f.tick === sanitizedFrame.tick)` on an unindexed JavaScript array. `packages/network` provides `InputRingBuffer` with O(1) bitwise mask lookups (`tick & mask`), but `BaseRoom.ts` never imports or uses it.
4. **`CanonicalInput` Overhead:** `canonicalToInputFrame` and `inputFrameToCanonical` in `CanonicalInput.ts:121, 145` perform array allocations and `.sort()` calls on every tick.

---

## 6. Existing Test Coverage & Missing High-Value Tests

### 6.1 Existing Test Coverage
- `packages/core/tests/GameplayFreeze.test.ts`: Verifies `GameplayFreeze` latching, phase skipping, `TimeScale=0` behavior, and unregister rejection.
- `src/games/shared/rendering/__tests__/HitStopSystem.lifecycle.test.ts`: Verifies priority matrix (LOW, NORMAL, HIGH, CRITICAL), 50ms cooldown, external freeze isolation, and snapshot restoration.
- `src/games/shared/rendering/__tests__/HitStopSystem.registration.test.ts`: Verifies rejection warning when `HitStopSystem` is missing.
- `src/games/asteroids/__tests__/AsteroidsGame.hitStop.test.ts`: Verifies hit-stop triggering in `AsteroidsGame` (including headless mode).
- `packages/core/tests/SnapshotResources.test.ts`: Verifies delta snapshotting and restoration of `GameplayFreeze`.

### 6.2 Missing High-Value Tests (To Add in Future PRs)
1. **Headless Room Hit-Stop Parity Test:** Test that instantiating `SpaceInvadersRoom` and `GeometryWarsRoom` in headless mode registers `HitStopSystem` and successfully executes catalog hit-stops instead of emitting console warnings.
2. **Pause Tick Invariance Test:** Test verifying whether `World.tick` advances during `BaseGame.pause()`, asserting that simulation tick progression halts or remains deterministic.
3. **Type-Safe `addSystem` Registration Test:** Compile-time and unit tests verifying that `World.addSystem` accepts `HitStopSystem`, `MovementSystem`, `LootSystem` without `as never` or `as unknown as`, and rejects incompatible systems with `@ts-expect-error`.
4. **End-to-End Server Input Validation Test:** Test running `BaseRoom.handleInputMessage` with malformed ticks, NaN axes, and extreme leaps, asserting rejection via canonical `InputValidator`.
5. **Rogue Hit-Stop Call Sites Elimination Test:** Linter or static test asserting zero direct writes to `world.setResource("GameplayFreeze")` outside `HitStopSystem.ts` and `GameplayFreezeMixin.ts`.

---

## 7. Proposed Minimal API Changes & PR Plan

```mermaid
graph TD
    PR1["PR1: ECS Generic Contract<br/>(Refactor World.addSystem & eliminate 'as never')"]
    PR2["PR2: Temporal Contract Alignment<br/>(World.tick gating during pause/freeze)"]
    PR3["PR3: Authoritative GameplayFreeze API<br/>(Migrate Space Invaders & Hit&Run to requestHitStop)"]
    PR4["PR4: Headless Bootstrap Parity<br/>(Register HitStopSystem in SpaceInvadersGame & GeometryWarsGame)"]
    PR5["PR5: InputFrame Schema Consolidation<br/>(Unify core & server zod schemas)"]
    PR6["PR6: Network Buffer & Validator Integration<br/>(Connect InputValidator & InputRingBuffer to BaseRoom)"]

    PR1 --> PR2
    PR1 --> PR3
    PR3 --> PR4
    PR2 --> PR6
    PR5 --> PR6
```

### PR Specifications

| PR | Scope | Changes |
|---|---|---|
| **PR1** | ECS Generic Contract | Update `World.addSystem` signature with component satisfaction constraint. Parameterize `HitStopSystem`, `KineticFlowSystem`, etc. Remove all `as never` and `as unknown as` on `addSystem`. Update `scripts/typecast-ratchet.ts` to ban `as never`. |
| **PR2** | Temporal Contract | Gate `World._tick++` so it does not advance simulation frames when frozen or paused. Reconcile `BaseGame.pause()` with `Schedule.update`. |
| **PR3** | GameplayFreeze Authority | Replace direct `setResource("GameplayFreeze")` in `SpaceInvadersCollisionSystem.ts:125, 151` with canonical catalog events / `requestHitStop`. Remove shadowed helper in `ShmupJuiceHelpers.ts:19` and route to canonical `requestHitStop`. Deprecate uncalled `exitGameplayFreeze`. |
| **PR4** | Headless Bootstrap Parity | Move `HitStopSystem` registration from `SpaceInvadersGameScene.ts` and `GeometryWarsGameScene.ts` into `SpaceInvadersGame.onRegisterSystems()` and `GeometryWarsGame.onRegisterSystems()`. Verify server rooms run hit-stop identically. |
| **PR5** | InputFrame Schema Consolidation | Consolidate `BaseInputFrameSchema` into `InputFrameSchema` in `@arcadekernel/core`. Align `packages/network` `InputFrame` interface to match optional protocol/timestamp fields. |
| **PR6** | Network Buffer & Validator Integration | Wire `InputValidator` into `server/src/BaseRoom.ts:handleInputMessage`. Replace linear `inputBuffers` array with `InputRingBuffer`. |

---

## 8. Risks and Unresolved Architectural Decisions

1. **`World.tick` in Presentation vs Simulation:** If `World.update()` is called during pause to let presentation systems run, but `World._tick++` is suppressed, systems relying on `world.tick` for presentation animations (e.g. oscillating shaders, blinking text) will observe a frozen tick. **Decision Needed:** Should `world.tick` strictly represent simulation ticks, and a separate `presentationFrame` or `renderAlpha` drive presentation?
2. **`TimeScale` vs `GameplayFreeze`:** `TimeScale` was documented as a superset intended to replace `GameplayFreeze` and `IsPaused`, but `TimeScale` is not a registered snapshot resource and is implemented as an unvalidated class instance. We recommend keeping `GameplayFreeze` as the single authoritative rollback freeze mechanism.
3. **Space Invaders Boss Hit Profile:** `SpaceInvadersCollisionSystem:132` currently triggers `ufo:destroyed` on boss hit. A dedicated semantic event `boss:hit` (which already exists in `JUICE_CATALOG.arkanoid`) should be added to `space-invaders` catalog.
