# BUG-001: Determinism Divergence on Rollback Re-simulation

> **Severity:** CRITICAL
> **Priority:** P0 (blocks multiplayer)
> **Status:** OPEN
> **Reported:** 2026-12-03
> **Assignee:** network-programmer
> **Sprint:** sprint-001-foundation (blocked)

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

## Root Cause Analysis (TBD)
- [ ] Check `world.gameplayRandom` usage in projectile spawn
- [ ] Verify `InputFrame` serialization round-trip fidelity
- [ ] Audit `MovementSystem` for non-deterministic float ops
- [ ] Confirm `GameLoop` accumulator not leaking between rewind/replay

## Fix Commit
*Pending*

## Regression Test
*To be added in `packages/network/__tests__/determinism-rollback.test.ts`*

## Related
- ADR-001: ECS Architecture & Determinism
- ADR-003: Rollback Netcode
- ST-004: Snapshot System + FNV-1a Hash
