# BUG-001: Determinism Divergence on Rollback Re-simulation

> **Severity:** CRITICAL
> **Priority:** P0 (blocks multiplayer)
> **Status:** OPEN (reopened 2026-12-15)
> **Reported:** 2026-12-03
> **Resolved:** — (2026-12-09 closure superseded; see Re-verification below)
> **Reopened:** 2026-12-15 (formal reopen per team decision; waiver route explicitly declined)
> **Assignee:** network-programmer
> **Sprint:** sprint-001-foundation (blocked again pending residual-divergence fix)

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

## Fixes Applied 2026-12-09 — Insufficient (regression test still fails)

The four fixes below are present in current code but do **not** fully resolve the divergence (see Re-verification). The root-cause list is therefore incomplete; residual candidates are tracked in the next section.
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

## Residual Divergence — Candidates (TBD, ordered by likelihood)

Localizados durante la re-verificación 2026-12-15 (veredicto del análisis externo contrastado contra código):

1. **Mutable resources not snapshot-registered.** `AsteroidsGame` calls `registerSnapshotResource` zero times (only core defaults `GameplayFreeze`/`TimeScale` in `World.ts`). Resources `BulletPool`, `ParticlePool`, `AsteroidPool`, `PowerUpEffects`, `StoryRuntime` (`AsteroidsGame.ts:194,252-255,303`) are never captured by `snapshot()` nor restored by `restore()` — forward-timeline pool state can leak into replay. Note: `registerSnapshotResource` rejects class instances (juice ledger), so pools need their own snapshot/restore hook or derived state, not plain registration.
2. **Gameplay listeners without `isReSimulating` guard.** `loot:spawn` handler (`AsteroidsGame.ts:196`) calls `createPowerUp` unguarded, unlike `mission:completed` (`:290`) which returns early during re-simulation. If a deferred event fires on one timeline and not the other, entity state diverges.
3. **System/game instance state outside `World`.** `AsteroidInputSystem.juice` / `AsteroidCollisionSystem.juice` (`:19` / `:27`), `AsteroidsGame.cachedComboEntityId` / `cachedDialogueBoxEntityId` (`AsteroidsGame.ts:513-514`), `AsteroidGameStateSystem.game` — none captured by World snapshots.
4. **Asymmetric `gameplayRandom` consumption (not capture).** RNG state *is* in the snapshot (`gameplayRngState`, `WorldSnapshot.ts:47`), so divergence must come from different *draw counts*: conditional draws in `AsteroidCollisionSystem.ts:169,172,367,379`, spawn draws in `EntityFactory.ts:291-293,387-388` / `EntityPool.ts:261-263`.
5. **Entity iteration order after restore** (lower priority): only matters if counts match but order/hash differ; would indicate a snapshot/restore defect, not floating point.

Diagnostic first step (before any production change): per-section hash comparison (entities, `snapshotResources`, `gameplayRngState`, `renderRngStateV2`, `tick`) at ticks 100–105 on both instances to identify which section diverges first. Same approach that resolved the analogous ledger defect (#1190-class: hand-rolled hash blind to `snapshotResources`).

## Closure Criteria (explicit)

BUG-001 may be closed again only when **all** hold on clean HEAD:

- [ ] `src/games/asteroids/__tests__/AsteroidsRollbackDeterminism.test.ts` — both tests pass bit-for-bit (hash + bullet kinematics).
- [ ] `packages/network/src/__tests__/determinism-rollback.test.ts` still passes.
- [ ] No new `as any`/`as unknown` (check:ratchet) and guardrails unaffected (the unrelated `check:duplication` +14 regression is tracked separately and does not gate this bug).
- [ ] Human multiplayer re-test session recorded (automated PT-002 alone is insufficient per findings-register protocol §4).

Signed technical-director waiver is the only alternative closure path; the team explicitly declined it on 2026-12-15.

## Related
- ADR-001: ECS Architecture & Determinism
- ADR-003: Rollback Netcode
- ST-004: Snapshot System + FNV-1a Hash

## Re-verification 2026-12-15 (HEAD `7aa1d02bb`)

> ⚠️ **CLOSED tag NOT CONFIRMED on current HEAD.** The 2026-12-09 closure is superseded by a failing regression test:
> - `packages/network/src/__tests__/determinism-rollback.test.ts` ✅ PASS (simplified network-level rollback).
> - `src/games/asteroids/__tests__/AsteroidsRollbackDeterminism.test.ts` ❌ **FAIL** at line 71: `predicted.hash()` ≠ `authoritative.hash()` after rollback from tick 100 to 105 — exactly BUG-001's symptom (FNV-1a mismatch → full resync every 2-3 server updates).
>
> Per `AGENTS.md` / `docs/agents/OPERATING_CONTRACT.md`, this failure must not be hidden or archived as resolved. **BUG-001 formally reopened 2026-12-15** (team decision; waiver declined): moved out of `production/qa/bugs/closed/` back to `production/qa/bugs/`, status OPEN, closure criteria defined above. Re-test `production/qa/playtests/PT-002-asteroids-multiplayer-bug001-retest.md` is automated code-side verification only and does not replace a human multiplayer session. Note: the second test in `AsteroidsRollbackDeterminism.test.ts` (BulletPool-only scenario) **passed** during re-verification; divergence emerges only in the full tick 100→105 scenario.
