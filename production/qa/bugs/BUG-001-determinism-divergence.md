# BUG-001: Determinism Divergence on Rollback Re-simulation

> **Severity:** CRITICAL
> **Priority:** P0 (blocks multiplayer)
> **Status:** CLOSED (2026-12-09)
> **Reported:** 2026-12-03
> **Resolved:** 2026-12-09
> **Assignee:** network-programmer
> **Sprint:** sprint-001-foundation (unblocked)

---

## Reproduction Steps
1. Start 2-player multiplayer match (Asteroids)
2. Player 1 fires projectile at tick 100
3. Server receives input at tick 102 (2-tick latency)
4. Client rewinds to tick 100, re-simulates with server input
5. **Divergence:** Projectile position differs by 0.5 units at tick 105
6. Snapshot hash mismatch → full resync triggered

## Expected vs Actual
| Aspect | Expected | Actual |
|--------|----------|--------|
| Snapshot hash | Match after re-simulation | Mismatch (FNV-1a differs) |
| Projectile position | Bit-identical | 0.5 unit drift |
| Resync frequency | Rare (network jitter only) | Every 2-3 server updates |

## Root Cause Analysis (Resolved 2026-12-09)
- [x] **`AsteroidsGame` did not override `onApplyInputFrame(input: CompactInputFrame)`**: `BaseGame.step()` invoked the empty default hook, silently dropping server-corrected inputs during `RollbackSimulation.processRollback()`.
- [x] **Cosmetic muzzle flash entity polluted authoritative `World` / FNV-1a hash**: `AsteroidInputSystem` spawned a `Transform + Render + TTL` entity via `JuiceOrchestrator.triggerEvent("asteroids", "ship:fire")` on normal ticks (`!world.isReSimulating`), including headless/server ticks, while skipping it on rollback replay — causing `nextEntityId`, entity count, and FNV-1a hash divergence on every corrected shot.
- [x] **Client prediction delta unit mismatch**: `src/hooks/useMultiplayerGame.ts` passed `predictionDeltaMs = 16.66` (ms) directly to `game.predictLocalPlayer()`, whereas `AsteroidsGame`, `GeometryWarsGame`, and `SpaceInvadersGame` expect seconds (`1 / 60`).
- [x] **`BaseGame.step()` deferred-event parity**: `BaseGame.step()` now delegates to `runDeterministicStep(1 / 60)` so `EventBus.flushDeferred()` and `gameplayRandom` locking match across forward simulation and rollback replay.

## Fix Summary
- `src/games/asteroids/AsteroidsGame.ts`: Implemented `onApplyInputFrame(input: CompactInputFrame)` decoding the canonical Asteroids bitmask (`1=thrust, 2=rotateLeft, 4=rotateRight, 8=shoot, 16=hyperspace`, optional `input.a[0]`) and registered `IsHeadless` resource.
- `src/games/asteroids/systems/AsteroidInputSystem.ts`: Guarded cosmetic `ship:fire` muzzle flash entity creation behind `!world.isReSimulating && !isHeadless && networkRole !== "server" && networkRole !== "client"`.
- `packages/core/src/runtime/BaseGame.ts`: Delegated `step()` to `runDeterministicStep(1 / 60)`.
- `src/hooks/useMultiplayerGame.ts`: Converted `predictionDeltaMs` to seconds (`1 / 60` default, or `predictionDeltaMs / 1000`).

## Regression Tests
- `packages/network/src/__tests__/determinism-rollback.test.ts` (bit-identical projectile kinematics, RNG state, and FNV-1a hash across 2-tick latency rollback with `InputRingBuffer` + `InputSerializer`)
- `src/games/asteroids/__tests__/AsteroidsRollbackDeterminism.test.ts` (real `AsteroidsGame` rollback at tick 100→102→105 and `BulletPool` rollback determinism)

## Related
- ADR-001: ECS Architecture & Determinism
- ADR-003: Rollback Netcode
- ST-004: Snapshot System + FNV-1a Hash
