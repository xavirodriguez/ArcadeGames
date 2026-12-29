# @arcadekernel/gameplay-kit

Reusable arcade gameplay systems, pure math/physics helpers, power-ups, loot, combat, spawning, mutators, hit-stop, and visual theming for games built on `@arcadekernel/core`.

## What lives here

- **Combat & damage (`combat/`)**: `CombatSystem`, contact damage utilities, and pure BFS chain detonation helper (`computeChainDetonations`).
- **Physics & field math (`physics/`)**: pure, deterministic helpers (`computeGravityForce`, `computeMagnetForce`, `computeCurrentForce`, `reflectVelocity`, `computeLeadAngle`, `computeDtScaleAt`, `isPointShelteredFromSolar`, `computeScenarioStars`).
- **Spawning & waves (`spawn/`)**: `SpawnDirectorSystem`, `BlueprintInterpreter`, `EntityBlueprintSchema`, `HordeScalingHelper`.
- **Juice & hit-stop (`juice/`)**: `HitStopSystem`, `requestHitStop`, `requestHitStopWithOutcome`, `JuiceSpawner`, `VFXPrimitives`, `ExplosionProfiles`.
- **Arcade utilities (`arcade/`)**: `AttractModeController`, `DifficultyDirectorSystem`, `LootSystem`, `PowerUpSystem`, `PowerUpEffectRegistry`, `AchievementSystem`, `SharedParticlePool`, `ArcadeEntityBuilder`.
- **Mutators & theming (`mutators/`, `theme/`)**: `MutatorRegistry`, `VisualTheme`, `GAME_ACCENTS`, `colors`.

## Design constraints

Depends only on `@arcadekernel/core` (no React Native, Expo, Skia, Colyseus, or game-specific imports under `src/games` / `src/app`). Enforced via `scripts/check-gameplay-kit-boundaries.sh`.

## Scripts

```bash
pnpm --filter=@arcadekernel/gameplay-kit build
pnpm --filter=@arcadekernel/gameplay-kit typecheck
pnpm --filter=@arcadekernel/gameplay-kit test
```
