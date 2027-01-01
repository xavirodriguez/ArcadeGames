# Mandatory agent workflow

This repository uses `AGENTS.md` as its canonical architecture and agent-instructions entry point. Before editing code, every coding agent must read [the operating contract](docs/agents/OPERATING_CONTRACT.md), inspect the actual implementation and tests, and consult relevant [agent ledgers](docs/agents/). When adding or changing player-facing game text, localization, or presentation boundaries, agents must also follow [ADR-026: App-owned localization](docs/architecture/ADR-026-app-owned-localization.md).

**Non-negotiable rules:**
- Verify the canonical type/API before changing consumers. A runtime exception is evidence of a value mismatch, not proof that the declared contract should change.
- Trace shared-contract changes through producers, consumers, serialization, tests, and both renderer backends where applicable.
- Fix root causes and add regression tests or executable guards. Do not hide failures with casts, silent fallbacks, skipped tests, broad mocks, or indiscriminate Jest transforms.
- Run `pnpm run check:agent-guardrails`, `pnpm run ci`, and the relevant Jest suite before declaring work complete. Report commands that could not run; never claim unexecuted checks passed.
- Every recurring failure must leave behind a regression test, static rule, validator, or required CI check.
- Keep localization app-owned: simulation packages and game-domain modules must not import locale dictionaries, I18nService, or useTranslation; follow ADR-026 and run `pnpm run check:i18n-contract`.

Tool-specific instruction files are pointers only. Keep this file and `docs/agents/OPERATING_CONTRACT.md` as the single source of truth.

---

## 1. Project Overview

### Project identity and naming

The human-facing product and engine brand is **ArcadeKernel**; use `ArcadeKernel` for established code identifiers. `ArcadeGames` is the GitHub repository name. The root Expo app and private root workspace package retain the legacy identifier `asteroides`; its Expo slug, scheme and native IDs are compatibility-sensitive and must not be renamed as cleanup. Follow [the project identity and naming contract](docs/PROJECT_IDENTITY_AND_NAMING.md) before changing package names, game IDs, routes or app identifiers.

### ArcadeKernel Monorepo Package List

The repository is structured as a `pnpm`/`Turborepo` monorepo containing a root Expo/React Native application whose private workspace name is the legacy identifier `asteroides`, a Colyseus server (`/server`), and eleven specialized packages inside `packages/`. Each package enforces isolated responsibilities and architectural boundaries via custom linters.

| Package                     | npm Package Name               | Responsibility                                                                                                                                                                                                                                                                                                           |
| --------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/core`             | `@arcadekernel/core`             | Platform-agnostic ECS engine: `World`, `Schedule`, fixed-timestep `GameLoop`, physics, snapshots/rollback, shared systems (TTL, Juice, Particles), audio contracts (`IAudioPlayer`), and assets. Zero dependencies on React Native, Expo, Colyseus, or Skia.                                                             |
| `packages/gameplay-kit`     | `@arcadekernel/gameplay-kit`     | Reusable arcade gameplay systems: combat/damage (`CombatSystem`), loot (`LootSystem`), power-ups (`PowerUpSystem`/`PowerUpEffectRegistry`), enemy waves (`SpawnDirectorSystem`), enemy blueprints, mutators/modifiers, and AI behaviors. Depends on `@arcadekernel/core` with no knowledge of specific platforms or games. |
| `packages/games`            | `@arcadekernel/games`            | Game simulation modules extracted from `src/games/` per [ADR-015](docs/architecture/ADR-015-games-simulation-package.md) (simulation-only; presentation stays in the app).                                                                                                                                             |
| `packages/network`          | `@arcadekernel/network`          | Pure networking logic: client-side prediction (`RemoteInputPredictor`, `PredictionBuffer`), remote interpolation, rollback buffers (`InputRingBuffer`), and binary snapshot compression (`InputSerializer`). Depends exclusively on `@arcadekernel/core`.                                                                  |
| `packages/network-colyseus` | `@arcadekernel/network-colyseus` | Client-side Colyseus transport adapters connecting `@arcadekernel/network` and `@arcadekernel/core` to the Colyseus protocol.                                                                                                                                                                                                |
| `packages/renderer-2d`      | `@arcadekernel/renderer-2d`      | Backend-agnostic immediate 2D surface contract (`IRenderSurface2D`), shared procedural helpers, and headless `VisualFXController` depending exclusively on `@arcadekernel/core`.                                                                                                                                         |
| `packages/renderer-canvas`  | `@arcadekernel/renderer-canvas`  | Web renderer implementation utilizing `CanvasRenderingContext2D` (`CanvasRenderer`, `CanvasShapeDrawers`, `CanvasSpriteDrawer`, `Canvas2DSurface`).                                                                                                                                                                     |
| `packages/renderer-skia`    | `@arcadekernel/renderer-skia`    | Native mobile GPU-accelerated renderer implementation using `@shopify/react-native-skia` (`SkiaRenderer`, `SkiaShapeDrawers`, `SkiaSpriteDrawer`).                                                                                                                                                                       |
| `packages/react`            | `@arcadekernel/react`            | Pure Web/DOM React hooks (`useArcadeGame`), unified DOM input controller, and unstyled HUD/touch UI primitives.                                                                                                                                                                                                             |
| `packages/react-native`     | `@arcadekernel/react-native`     | React Native hooks and providers bridging the React lifecycle with the ECS `World` (e.g., `useGame.ts`).                                                                                                                                                                                                                   |
| `packages/arcade-sound-kit` | `@arcadekernel/arcade-sound-kit` | Pure DSP procedural sound generator rendering deterministic WAV files from declarative recipes (`tone`, `noise`, `whoosh`, etc.). No dependency on Web Audio or Tone.js; includes the `ask-generate` CLI.                                                                                                                |
| `root` (`asteroides`)       | —                              | Private Expo/React Native application workspace assembling all packages; `asteroides` is a legacy workspace identifier, not the product brand.                                                                                                                                                                                                                                                              |
| `server`                    | —                              | Headless Colyseus Node.js server importing `@arcadekernel/core`, `@arcadekernel/network`, and `@arcadekernel/gameplay-kit` for authoritative simulation. Importing UI or React code is forbidden.                                                                                                                              |

---

## 2. Determinism Principles & Technical Glossary

### Understanding Determinism

**Determinism** guarantees that executing the simulation twice with the same initial seed and input sequence yields an exact bit-for-bit identical state across all devices and times. This is essential for:

- **Rollback Netcode**: The client predicts local inputs immediately. When receiving server updates, the client rewinds to a past tick and re-simulates with corrected inputs. Without determinism, re-simulating would diverge and break state synchronization.
- **Replays**: Matches are saved purely as the seed and input stream, replayed step-by-step to perfectly reconstruct the match.

#### Pillars of Determinism

1. **Fixed Timestep**: The simulation strictly advances in increments of `1/60` seconds regardless of real-time frame rates, preventing variance between fast and slow devices.
2. **Isolated Randomness (`world.gameplayRandom`)**: All deterministic gameplay factors (enemy spawns, damage rolls, loot drops) must use a seed-driven pseudo-random generator (`world.gameplayRandom`), never `Math.random()`. Visual-only effects (particles, screen shake) use `world.renderRandom`.

---

### Technical Glossary

#### Core ECS Architecture

The engine uses a high-performance Entity Component System (ECS) designed for determinism and serializable state.

| Term                   | Definition                                                                                              | Key Source File / Class                       |
| ---------------------- | ------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| **ECS**                | Entity Component System. An architectural pattern favoring composition over class inheritance.          | `packages/core/src/ecs/World.ts`              |
| **World**              | The central container managing entities, component storages, resources, and systems.                    | `packages/core/src/ecs/World.ts`              |
| **Component**          | Plain data structure attached to an entity. Must be fully serializable.                                 | `packages/core/src/ecs/Component.ts`          |
| **System**             | Stateful or stateless logic processing entities containing specific query components.                   | `packages/core/src/ecs/System.ts`             |
| **Schedule**           | Manages system execution sequence ordered into logical phases.                                          | `packages/core/src/ecs/Schedule.ts`           |
| **SystemPhase**        | Execution ordering enum (`Input`, `Simulation`, `Transform`, `Collision`, `GameRules`, `Presentation`). | `packages/core/src/ecs/System.ts`             |
| **WorldCommandBuffer** | Defers structural mutations (add/remove entities) to be applied safely at tick completion.              | `packages/core/src/ecs/WorldCommandBuffer.ts` |
| **ComponentCloner**    | Utility for deep-copying component states for snapshot generation.                                      | `packages/core/src/ecs/ComponentCloner.ts`    |
| **Blueprint**          | Template definition used to instantiate pre-configured entity graphs.                                   | `packages/core/src/ecs/BlueprintRegistry.ts`  |

#### Game Loop & Runtime

- **GameLoop**: Ticker driving fixed-timestep updates (`packages/core/src/loop/GameLoop.ts`).
- **FrameScheduler**: Orchestrates simulation timing with platform render frames (`packages/core/src/loop/FrameScheduler.ts`).
- **BaseGame**: Abstract base class implementing `IGame` and `Simulation` contracts (`packages/core/src/runtime/BaseGame.ts`).
- **ArcadeKernel**: State machine handling transitions across high-level game states (`packages/core/src/runtime/ArcadeKernel.ts`). _(Verify exact state names against source before relying on them — do not assume specific enum literals without checking the file directly.)_
- **GameLifecycleState**: Enum representing runtime statuses. _(Same caveat: confirm exact literal values in source rather than assuming.)_
- **GameplayFreeze**: System freeze mechanism typically used for hit-stop visual feedback (`packages/core/src/runtime/GameplayFreezeMixin.ts`).

#### Networking & Physics

- **InputFrame / CompactInputFrame**: Raw dictionary or bitmask-compressed input payloads (`packages/core/src/input/InputFrame.ts`).
- **InputRingBuffer**: Circular buffer enabling O(1) tick state lookups for rollback resimulation (`packages/network/src/InputRingBuffer.ts`).
- **PredictionBuffer**: Stores historic snapshots for state reconciliation (`packages/network/src/PredictionBuffer.ts`).
- **FNV-1a Hash**: Fast non-cryptographic hashing algorithm for snapshot verification, implemented in `packages/core/src/snapshots/SnapshotHash.ts` (`hashSoA`) and consumed by `packages/core/src/runtime/BaseGame.ts` for state verification.
- **BroadPhase / NarrowPhase**: Sweep & Prune candidate filtering followed by SAT (Separating Axis Theorem) collision calculation (`packages/core/src/physics/collision/`).
- **TTL (Time To Live)**: Component scheduling entity destruction after a timed duration (`packages/core/src/ecs/CoreComponents.ts`).

#### Narrative, Meta-Game & Optimization

- **StoryRuntime / StoryGraph / StoryNode**: Data-driven story engine managing dialogue graphs, conditions, and choices (`packages/core/src/story/`).
- **Mutator**: Session modifiers or persistent player upgrades (`src/utils/MutatorRegistry.ts`).
- **ObjectPool / PrefabPool**: GC-friendly instance recycling system (`packages/core/src/ecs/CoreComponents.ts`).
- **WorldSnapshot (AoS vs SoA)**: Array of Structures (standard JavaScript objects) versus Structure of Arrays (binary packed array format optimized for network transmission).

---

## 3. Architecture & Code Style Guidelines

### Composition Over Inheritance

Traditional deep inheritance trees (`GameObject` → `Ship` → `PlayerShip`) create tight coupling, bloated base classes, and "diamond inheritance" problems. ArcadeKernel solves this by completely separating **Data** (`Components`) from **Logic** (`Systems`). Games are assembled by composing systems rather than extending gameplay classes.

#### Two-Tier Structural Hierarchy

1. **`BaseGame`** (`packages/core/src/runtime/BaseGame.ts`): The root abstract class that all games extend **once**. It contains zero game-specific logic; instead, it manages lifecycle handlers (`init`, `start`, `pause`, `destroy`), the `World`, `EventBus`, `SceneManager`, audio, and state verification hashes.
2. **Concrete Games** (`AsteroidsGame`, `PongGame`, `SpaceInvadersGame`, etc.): Extend `BaseGame` and compose their mechanics by registering `System` instances inside the `onRegisterSystems()` hook:

```
BaseGame (Inherited once)
   └── AsteroidsGame extends BaseGame
          └── onRegisterSystems() { world.addSystem(new X(), {...}); ... }  ← Composition
```

#### Registering Systems

Systems are decoupled units of behavior. Systems **must not** store mutable gameplay state as instance properties, as this violates snapshot rewindability and breaks rollback netcode.

Systems are added via `world.addSystem(instance, { phase, priority, group })`. The `phase` controls runtime ordering while `priority` sorts execution within the phase.

```typescript
// Example inside AsteroidsGame.onRegisterSystems()
this.world.addSystem(new AsteroidInputSystem(this.config), {
  phase: SystemPhase.Simulation,
});
this.world.addSystem(new MovementSystem(), { phase: SystemPhase.Simulation });
this.world.addSystem(new CollisionSystem2D(), { phase: SystemPhase.Collision });
this.world.addSystem(new AsteroidCollisionSystem(), {
  phase: SystemPhase.GameRules,
});
```

#### Shared Category Base Classes

For shared mechanics within specific genres (e.g., platformers), an intermediate helper class like `PlatformerArcadeGame` can extend `BaseGame` to share common setup code (`registerCommonPlatformerSystems`). Child games call `await super.onRegisterSystems()` before registering unique systems. This keeps inheritance strictly scoped to setup utilities rather than deep gameplay behavior.

---

## 4. Testing & Extension Guidelines

### Adding a New Game to the Monorepo

To create a new game without breaking core invariants, follow this process:

1. **Extend BaseGame:** Define explicit type boundaries.
   Create `MyGame extends BaseGame<TState, TBlueprints, TComponents, TEvents, TInput>` (or extend `PlatformerArcadeGame` if building a platformer).

2. **Implement System Setup:** Override `onRegisterSystems()`.
   Set shared configuration, register entity blueprints via `this.blueprints.register(...)`, and attach systems via `world.addSystem(...)`.

3. **Reuse Generic Core Systems:** Leverage pre-built primitives first.
   Incorporate existing core systems (`MovementSystem`, `CollisionSystem2D`, `TTLSystem`, `ComboSystem`, `JuiceSystem`) before writing game-specific systems from scratch.

4. **Write Custom Systems Correctly:** Maintain pure functional behavior.
   Ensure new custom systems extend `System<TComponents, TEvents>` and only mutate component data inside `update(world, deltaTime)`. Do not write state to system fields.

5. **Assign Proper Execution Phases:** Respect execution boundaries.
   Map systems to their corresponding execution order:

- `Input`: Controller/input ingestion
- `Simulation`: Physics calculations and movement
- `Transform`: Spatial hierarchy updates
- `Collision`: Detection and contact resolution
- `GameRules`: High-level logic and game-over evaluation
- `Presentation`: Particle effects and rendering instructions

### Code Quality & Duplication Checking

- **Code Duplication Check (jscpd):** Run `pnpm run check:duplication` to check code duplication and enforce ratchet threshold limits locally.

---

## 5. Security Considerations

- **Headless Server Simulation**: Client instances must not be trusted. All state updates, collisions, damage, and scoring are validated on the headless Colyseus server (`/server`).
- **Inputs & Desynchronization**: The client sends compressed inputs (`CompactInputFrame`) rather than authoritative entity positions. The server applies inputs to its isolated simulation state to prevent client-side manipulation.
- **Pure State Separation**: Code inside `/server` is strictly isolated from platform UI packages (`@arcadekernel/react-native`, `@arcadekernel/renderer-skia`). Importing UI dependencies into the server runtime is forbidden by linter rules.

---

## 6. Touch Controls Module (`src/components/controls/`) & Input Pattern

### Module Overview

The Touch Controls module provides high-performance, platform-decoupled touch input components built with `react-native-gesture-handler` and `react-native-reanimated`.

| Component / Utility | Location | Key Usage / Responsibility |
| --- | --- | --- |
| **`TouchInputState`** | `packages/core/src/input/TouchInputState.ts` | Mutable state container tracking normalized axes (`moveX`, `moveY`, `aimX`, `aimY`), named buttons (`buttons`), paddle/pointer positions, and discrete event queues (`taps`, `flings`, `laneShifts`). |
| **`TouchVirtualJoystick`** | `src/components/controls/TouchVirtualJoystick.tsx` | Directional joystick supporting floating/anchored modes, deadzone filtering (`applyDeadzone2D`), and direction-change haptic feedback. Writes directly to `touchState.moveX`/`moveY` or `aimX`/`aimY`. |
| **`TouchActionButton`** | `src/components/controls/TouchActionButton.tsx` | Low-latency tap button target (min 48px). Triggers haptics and sets `touchState.buttons[buttonName]` on press begin/finalize. |
| **`TouchHoldButton`** | `src/components/controls/TouchHoldButton.tsx` | Continuous press/hold button target for gas, thrust, or charging mechanics. Sets `touchState.buttons[buttonName]`. |
| **`TouchDragZone`** | `src/components/controls/TouchDragZone.tsx` | Spatial drag area mapping touch coordinates to `touchState.paddle` or `touchState.pointer`. Supports gesture isolation parameters (`activeOffsetX`, `failOffsetY`). |
| **`TouchTapZone`** | `src/components/controls/TouchTapZone.tsx` | Discrete gesture area pushing taps or long-press events to `touchState.pushTap(...)`. |
| **`useGestureHandlerRootViewCheck`** | `src/components/controls/useGestureHandlerRootViewCheck.ts` | Development environment (`__DEV__`) non-blocking safety hook logging a warning if a control component is mounted without an ancestor `GestureHandlerRootView`. |

### Zero `setState` Re-render Architecture

To prevent React component re-renders during high-frequency touch interactions (60–120Hz), touch controls **never call React `setState`**. Instead:

1. **Direct Mutable Writes**: Gesture event callbacks invoke `touchState.setMoveAxis(...)`, `touchState.setButton(...)`, or `touchState.setPaddle(...)` directly on a shared `TouchInputState` instance.
2. **ECS Resource Registration**: The screen attaches `touchState` as a world resource: `game.getWorld().setResource("TouchInputState", touchState)`.
3. **System Polling**: Game input systems (`PongInputSystem`, `FlappyBirdInputSystem`, `AsteroidInputSystem`, `ArkanoidInputSystem`, `SpaceInvadersInputSystem`, `ShmupInputSystem`, `RacingInputSystem`, `PlatformerInputSystem`) sample `TouchInputState` during frame updates alongside standard `InputSystem` (keyboard/gamepad) state.
4. **Coexistence**: Keyboard, gamepad, and touch controls operate simultaneously without conflicts or state fragmentation.

---

## 7. Memory (Mnemoverse) — Reglas de uso obligatorio

El sistema de memoria persistente (mnemoverse-local) almacena hechos duraderos, decisiones de arquitectura y lecciones aprendidas sobre ArcadeGames/ArcadeKernel. Actualmente contiene **200+ recuerdos** en el dominio `local` cubriendo: proyecto, arquitectura ECS, determinismo, Schedule/Game Loop, flujo Input→Frame, Physics Subsystem, Rendering Pipeline, Shared Utility Systems, React Native Client Application, Localización/Tema/UI Kit, Procedural VFX & Juice Orchestrator, Hit-Stop/Screen Shake/Game Feel, Theming (Themes/Concept Packs/Visual Mods), Design Patterns, Audio (Engine Playback & Arcade Sound Kit), y Runtime Shell (ArcadeKernel/Scenes/Game Definitions).

### Flujo obligatorio por ejecución

#### 1. Antes de cada ejecución (`memory_read`)

Antes de escribir código o tomar una decisión, ejecuta `memory_read` en el dominio `local` consultando el área del proyecto afectada. Recupera y aplica las lecciones aprendidas y decisiones previas.

```typescript
// Ejemplo: recuperar contexto antes de modificar sistemas de física
const context = await tools["mnemoverse-local"].memory_read({
  query: 'physics BroadPhase NarrowPhase SAT CollisionSystem2D',
  domain: 'local',
  limit: 5
});
// Aplicar lo recuperado antes de escribir código
```

#### 2. Durante la ejecución (`memory_write`)

Cuando expreses una preferencia duradera, tomes una decisión, o aprendas un hecho duradero sobre el proyecto, guárdalo con `memory_write` como una única declaración autocontenida. No necesitas pedir permiso primero. Cada hecho debe ser una sola declaración autocontenida.

```typescript
// Ejemplo: guardar una lección aprendida
await tools["mnemoverse-local"].memory_write({
  content: 'LECCIÓN: Al modificar CollisionSystem2D, asegúrate de actualizar tanto BroadPhase sweepAndPrune como NarrowPhase SAT para polígonos convexos. Registra PhysicsSolveSystem en la fase Collision si se requiere resolución física.',
  domain: 'local'
});
```

#### 3. Después de actuar sobre recuerdos (`memory_feedback`)

Después de usar un recuerdo recuperado, califícalo con `memory_feedback` como útil o no útil. Esto reordena los recuerdos futuros. Para recuerdos de una sala compartida, pasa la dirección de la sala como `domain`; un miembro de solo lectura no puede calificarlos.

```typescript
// Ejemplo: calificar un recuerdo como útil
await tools["mnemoverse-local"].memory_feedback({
  memory_id: '046b0782-cfa4-4140-9bcd-8c3bd7152292',
  helpful: true
});
```

### Qué guardar en memoria

Guarda con `memory_write` antes de continuar con el resto de la tarea:

- **Decisiones de arquitectura** tomadas (ej. qué sistema registrar, en qué fase, con qué prioridad)
- **Lecciones aprendidas** (errores evitados, soluciones encontradas, bugs corregidos)
- **Hechos duraderos** sobre el proyecto (nuevos componentes, sistemas, configuraciones, convenciones)
- **Advertencias** para el próximo agente (qué no hacer, qué revisar antes de cambiar)

### Qué NO guardar en memoria

Nunca almacenes contraseñas, claves API, datos de pago, códigos MFA, IDs gubernamentales ni registros de salud.

### Cómo corregir un recuerdo

Si necesitas corregir un hecho previo, escribe un recuerdo nuevo con `memory_write` (no edites el antiguo). El sistema prioriza los recuerdos más recientes.
