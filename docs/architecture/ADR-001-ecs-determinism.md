# ADR-001: ECS Architecture & Determinism

## Status
Accepted

## Date
2026-12-03

## Context
ArcadeKernel requires bit-for-bit deterministic simulation for:
- Rollback netcode (client prediction + server reconciliation)
- Replay system (seed + input stream → exact reproduction)
- Cross-platform consistency (web Canvas + native Skia)
- Automated testing (deterministic snapshots)

## Decision
We adopt a **deterministic ECS architecture** in `@arcadekernel/core` with:

1. **ECS Core** (`World`, `Schedule`, `System`, `Component`)
   - Components: plain data, fully serializable
   - Systems: stateless logic, execute in fixed phases
   - World: authoritative state container

2. **Fixed Timestep Game Loop** (`GameLoop`, `FrameScheduler`)
   - Simulation step: exactly 1/60 seconds (16.666...ms)
   - Variable render frames interpolated/extrapolated
   - Accumulator pattern for temporal stability

3. **Isolated Randomness**
   - `world.gameplayRandom`: seeded PCG for gameplay (spawns, damage, drops)
   - `world.renderRandom`: separate seeded PCG for visual-only (particles, shake)
   - **Never** use `Math.random()` in gameplay code

4. **Snapshot Verification** (FNV-1a Hash)
   - `SnapshotHash.hashSoA()` produces deterministic hash of world state
   - Verified on rollback re-simulation
   - Enables desync detection in multiplayer

## Consequences

### Positive
- Bit-for-bit reproducibility across devices/platforms
- Rollback netcode feasible with `InputRingBuffer` + `PredictionBuffer`
- Replays = seed + input log (tiny storage)
- Deterministic testing via snapshot comparison

### Negative
- All gameplay systems must be pure (no instance state)
- Randomness must be explicitly threaded through `world.gameplayRandom`
- Third-party libraries must be audited for determinism
- Debugging requires understanding of tick-accurate simulation

## Implementation References
- `packages/core/src/ecs/World.ts`
- `packages/core/src/loop/GameLoop.ts`
- `packages/core/src/loop/FrameScheduler.ts`
- `packages/core/src/snapshots/SnapshotHash.ts`
- `packages/network/src/InputRingBuffer.ts`
- `packages/network/src/PredictionBuffer.ts`

## Related ADRs
- ADR-003: Rollback Netcode with Colyseus
- ADR-004: Fixed Timestep Game Loop
- ADR-007: Module Boundaries & Linting (enforces determinism rules)
