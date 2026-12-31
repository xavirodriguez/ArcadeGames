# @arcadekernel/gameplay-kit

Reusable arcade gameplay systems, 2.5D belt-scroller systems, pure math/physics/geometry helpers, power-ups, loot, combat, spawning, mutators, hit-stop, and visual theming for games built on `@arcadekernel/core`.

## Installation

```bash
pnpm add @arcadekernel/gameplay-kit @arcadekernel/core
```

## What lives here

- **Combat & damage (`combat/`)**: `CombatSystem`, contact damage utilities (`ContactDamageUtils`), and pure BFS chain detonation helper (`computeChainDetonations`).
- **2.5D Belt-Scroller (`belt/`)**: `BeltComponents`, `BeltPhysics25DSystem`, `SoftSeparationSystem`, `BeltCameraSystem`, `BeltZoneDirectorSystem`, `MeleeCombatSystem`, and `BeltAISystem`.
- **Physics, field math & 2D geometry (`physics/`)**:
  - `fieldMath`: pure deterministic helpers (`computeGravityForce`, `computeMagnetForce`, `computeCurrentForce`, `reflectVelocity`, `computeLeadAngle`, `computeDtScaleAt`, `isPointShelteredFromSolar`, `computeScenarioStars`).
  - `geometry2d`: `intersectSegmentRectT`, `raycastObstacles`, `hasLineOfSight`, `pointToSegmentDist`, `pointToSegmentDistSq`, `resolveCircleRect`, `rotateVector2D`, `isWithinDirectionalArc`, `computeBallisticHeight`.
- **Spawning & waves (`spawn/`)**: `SpawnDirectorSystem`, `BlueprintInterpreter`, `EntityBlueprintSchema`, `HordeScalingHelper`.
- **Juice, hit-stop & Voronoi FX (`juice/`)**: `HitStopSystem`, `requestHitStop`, `requestHitStopWithOutcome`, `JuiceSpawner`, `VFXPrimitives`, `ExplosionProfiles`, and pure Voronoi shatter/crater helpers (`computeVoronoiCells`, `createVoronoiCrater`, `createVoronoiShards`, `appendVoronoiCrater`, `appendVoronoiShards`).
- **Arcade utilities (`arcade/`)**: `AttractModeController`, `DifficultyDirectorSystem`, `LootSystem`, `PowerUpSystem`, `PowerUpEffectRegistry`, `AchievementSystem`, `SharedParticlePool`, `ArcadeEntityBuilder`.
- **Mutators, story & theming (`mutators/`, `story/`, `theme/`)**: `MutatorRegistry`, `BaseMiniGameEncounter`, `VisualTheme`, `GameplayColorMap`, `GAME_ACCENTS`, `colors`.

## Peer dependencies

- `zod` (`^4.1.4`) — used by `EntityBlueprintSchema` / `BlueprintInterpreter`.

## Design constraints

Depends only on `@arcadekernel/core` and `zod` (no React Native, Expo, Skia, Colyseus, or game/app imports under `src/games` / `src/app`). Enforced via `scripts/check-gameplay-kit-boundaries.sh`.

## Scripts

```bash
pnpm --filter=@arcadekernel/gameplay-kit build
pnpm --filter=@arcadekernel/gameplay-kit typecheck
pnpm --filter=@arcadekernel/gameplay-kit test
pnpm --filter=@arcadekernel/gameplay-kit lint
```
