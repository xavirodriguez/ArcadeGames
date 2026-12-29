
The platform-agnostic Entity-Component-System (ECS) engine at the heart of ArcadeKernel. The recommended `@arcadekernel/core/simulation` entrypoint has zero external runtime dependencies; the compatibility entrypoint `@arcadekernel/core` also exposes optional config and network integrations.

## What lives here

- **ECS primitives**: `Entity`, `Component`, `World`, `Query`, `System`, `Schedule`, `WorldCommandBuffer`, `BlueprintRegistry`.
- **Snapshots & rollback**: `WorldSnapshot`, `SnapshotSerializer`/`SnapshotSerializerSoA`, `SnapshotRestoreSoA` — used for netcode reconciliation and replay.
- **Physics**: movement, friction, boundary, collision detection/resolution, shapes, and a physics query API (`physics/`).
- **Gameplay systems**: `JuiceSystem`, `TTLSystem`, `ParticleSystem`, `TrailSystem`, `MutatorSystem`, `StateMachineSystem`, `SpatialPartitioningSystem`, among others (`systems/`).
- **Rendering contracts** (not implementations): `Renderer`, `RenderCommandBuffer`, `Camera2D`, `RenderSnapshot` — implemented by `@arcadekernel/renderer-canvas` / `@arcadekernel/renderer-skia`.
- **Network contracts**: `NetworkTransport`, `NetworkManager`, `LocalPredictionSystem`, `RemoteInterpolationSystem` — implemented by `@arcadekernel/network-colyseus`.
- **Runtime**: `BaseGame` / `IGame`, the lifecycle abstraction every game in `src/games/*` extends.
- **Utils**: `RandomService` (seeded, deterministic RNG), `ObjectPool`, `ComponentSetPool`, `PrefabPool`, `ProjectilePool`.

## Package entrypoints

- **`@arcadekernel/core/simulation`** is the recommended entrypoint for independent games and browser simulations. It exposes ECS, snapshots, deterministic RNG, EventBus, GameLoop, `CompactInputFrame`, `Simulation`, pure trail primitives (`TrailComponent`, `createTrailComponent`, `resetTrailComponent`) and deterministic replays (`DeterministicReplayRecorder`, `DeterministicReplayPlayer`, `DivergenceDetector`) without loading Zod, msgpackr, Node built-ins, Expo, React Native, Skia or Colyseus.
- **`@arcadekernel/core`** preserves the broader compatibility API, including optional configuration validation and network serialization integrations.

The compatibility entrypoint declares two optional peer dependencies:

| Peer | Needed when using |
|---|---|
| `zod` (`^4.1.4`) | `BaseConfigSchema` and `ContentLoader` |
| `msgpackr` (`^1.11.12`) | MessagePack-backed multiplayer/replication systems |

These peers are marked optional so a consumer of `@arcadekernel/core/simulation` does not need to install them. Consumers using the compatibility entrypoint and the corresponding integrations must provide the relevant peer package.

## Design constraints

This package is not allowed to import React Native, Expo, Skia, Colyseus, or anything under `src/games`/`src/app`. This is enforced by `scripts/check-core-boundaries.sh` at the repo root and run in CI via `pnpm check:core-boundaries`. If you're adding a feature here and find yourself needing a platform API, it belongs in an adapter package instead.

All gameplay-affecting randomness must go through `world.gameplayRandom` (never `Math.random()` directly) to preserve determinism for replay and rollback netcode. Visual-only variation belongs to `world.renderRandom`; the `Schedule` automatically locks `world.gameplayRandom` during `SystemPhase.Presentation`.

## Scripts

\`\`\`bash
pnpm --filter=@arcadekernel/core build       # tsup build (esm+cjs+dts)
pnpm --filter=@arcadekernel/core test        # jest
pnpm --filter=@arcadekernel/core typecheck   # tsc --noEmit
\`\`\`

## Tests

- `src/__tests__/` — unit tests for ECS internals, lifecycle, pooling, snapshots.
- `tests/` — integration tests for cross-system ECS behavior and invariants.
```