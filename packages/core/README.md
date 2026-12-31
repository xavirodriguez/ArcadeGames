# @arcadekernel/core

The platform-agnostic Entity-Component-System (ECS) engine at the heart of **ArcadeKernel**. The recommended `@arcadekernel/core/simulation` entrypoint has zero external runtime dependencies; the compatibility entrypoint `@arcadekernel/core` also exposes optional configuration, rendering, and network integrations.

## Installation

```bash
pnpm add @arcadekernel/core
```

## Package entrypoints

| Entrypoint | Purpose | Runtime dependencies |
| --- | --- | --- |
| `@arcadekernel/core/simulation` | Recommended pure simulation entrypoint: ECS (`World`, `Schedule`, `Query`, `WorldCommandBuffer`), AoS/SoA snapshots & 64-bit canonical hashing, `SeededRandom`, `DeterministicSimulationBase`, `GameLoop`, `LoopCoordinator`, `DeterministicReplayRecorder`/`Player`, `GhostRecorder`, `DivergenceDetector`, pure trail primitives, and 2D geometry primitives. | None (no Zod, `msgpackr`, Node built-ins, Expo, RN, Skia, or Colyseus) |
| `@arcadekernel/core/platform` | Dependency-light platform contracts and Web adapters: `VersionedStore`, `InMemoryKeyValueStorage`, `createWebStorageAdapter`, `AppLifecycleAdapter`, `HapticsAdapter`, `AudioCueController`, `ContinuousAudioLoopController`, `ManifestAudioController`, `ClipboardAdapter`, `DeepLinkSeedAdapter`, `InputEdgeTracker`, and `CampaignFlow`. | None |
| `@arcadekernel/core/multiplayer` | `msgpackr`-backed replication & delta systems (`ReplicationStateTracker`, `ClientAckTracker`, `NetworkDeltaSystem`, `NetworkBudgetManager`, `BinaryCompression`, `InterestManagerSystem`). | Optional `msgpackr` peer |
| `@arcadekernel/core` | Full compatibility barrel including all ECS systems, physics/vehicle helpers, rendering contracts, audio contracts, `BaseGame`, `ArcadeKernel`, `TestHarness`, config schemas, and StoryGraph. | Optional `zod` and `msgpackr` peers |
| `@arcadekernel/core/internal` | Explicit internal subpath for sibling ArcadeKernel packages (`createBuilderInstance`). | Internal |

## What lives here

- **ECS primitives**: `Entity`, `Component`, `World`, `Query`, `System`, `Schedule`, `WorldCommandBuffer`, `BlueprintRegistry`, `StateSyncHelpers`.
- **Snapshots & rollback**: `WorldSnapshot`, `SnapshotSerializer` / `SnapshotSerializerSoA`, `SnapshotRestore` / `SnapshotRestoreSoA`, `SnapshotHash`, `CanonicalHasher64`.
- **Physics & vehicles**: `PhysicsIntegrateSystem`, `PhysicsSolveSystem`, `CollisionSystem2D`, `BroadPhase`, SAT collision helpers, `PhysicsQuery`, `stepArcadeVehicle`, `VehicleSteeringSystem`, and pure 2D geometry primitives.
- **Gameplay systems**: `JuiceSystem`, `TTLSystem`, `ParticleSystem`, `TrailSystem`, `MutatorSystem`, `StateMachineSystem`, `SpatialPartitioningSystem`, `HierarchySystem`, `ScreenShakeSystem`.
- **Rendering contracts** (not implementations): `Renderer`, `RenderCommandBuffer`, `Camera2D`, `RenderSnapshot`, `buildTrailRibbonGeometry`.
- **Input & replays**: `CanonicalInput`, `InputActionBuffer`, `TouchInputState`, `CompactInputFrame`, `resolveTwinStickInput`, `DeterministicReplayRecorder`/`Player`, `GhostRecorder`, `DivergenceDetector`.
- **Network contracts**: `NetworkTransport`, `NetworkManager`, `LocalPredictionSystem`, `RemoteInterpolationSystem`, `RollbackSimulation`, `InputValidator`.
- **Runtime**: `BaseGame`, `IGame`, `Simulation`, `ArcadeKernel`, `CampaignFlow`, `GamePresentationShell`, `TestHarness`.
- **Utils**: `RandomService` / `SeededRandom`, `ObjectPool`, `ComponentSetPool`, `PrefabPool`, `ProjectilePool`, UTF-8 / Base64URL encoding.

## Optional peer dependencies

| Peer | Needed when using |
| --- | --- |
| `zod` (`^4.1.4`) | `BaseConfigSchema` and `ContentLoader` on the root entrypoint |
| `msgpackr` (`^1.11.12`) | `@arcadekernel/core/multiplayer` or MessagePack-backed replication systems |

These peers are marked optional so consumers of `@arcadekernel/core/simulation` and `@arcadekernel/core/platform` do not need to install them.

## Design constraints

`@arcadekernel/core` cannot import React Native, Expo, Skia, Colyseus, or game/app modules (`src/games`, `src/app`). This is enforced by `scripts/check-core-boundaries.sh` and `check:simulation-boundary` in CI.

All gameplay-affecting randomness must go through `world.gameplayRandom` (never `Math.random()`) to preserve determinism for replays and rollback netcode. Visual-only variation belongs to `world.renderRandom`; `Schedule` automatically locks `world.gameplayRandom` during `SystemPhase.Presentation`.

## Scripts

```bash
pnpm --filter=@arcadekernel/core build                     # tsup build (esm+cjs+dts)
pnpm --filter=@arcadekernel/core test                      # jest
pnpm --filter=@arcadekernel/core typecheck                 # tsc --noEmit
pnpm --filter=@arcadekernel/core check:simulation-boundary # verify zero external deps in /simulation
```

## Tests

- `src/__tests__/` — unit tests for ECS internals, lifecycle, pooling, snapshots, audio, and contracts.
- `tests/` — integration tests for cross-system ECS behavior and determinism invariants.
