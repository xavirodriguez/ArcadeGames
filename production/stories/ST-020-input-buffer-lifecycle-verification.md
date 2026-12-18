# ST-020: Input-buffer lifecycle verification & TD-004 closure

> **Epic:** EP-001 (Core ECS & Determinism) — Flappy Bird debt (TD-004)
> **Status:** READY_FOR_DEV (created 2026-12-18, Sprint 002 rebaseline — **verification-only**)
> **Type:** tech-debt verification (Integration, secondary Logic)
> **Priority:** P1
> **Estimate:** 1 day
> **Assignee:** gameplay-programmer
> **Reviewer:** lead-programmer
> **Sprint:** sprint-002-flappy-tech-debt
> **Created:** 2026-12-16 · **Rebaselined:** 2026-12-18

---

## Traceability

| Field | Value |
|-------|-------|
| **Debt ID** | `TD-004` (`docs/tech-debt-register.md`) |
| **Implementation commit** | `4c8ac47d` (2026-12-16) — already on master |
| **Contract refs** | `docs/architecture/control-manifest.md` §3 (no `Math.random()`, no gameplay state on system instances); `docs/agents/OPERATING_CONTRACT.md` §2/§7 |
| **QA plan** | `production/qa/qa-plan-sprint-002-flappy-tech-debt-2026-12-16.md` § TD-004 (updated 2026-12-18) |
| **Sprint** | `production/sprints/sprint-002-flappy-tech-debt.md` |

---

## Current State (audited 2026-12-18)

The original TD-004 description (`static Map` shared across worlds, no expiry, no prune, double-consume) **no longer matches the code**. Commit `4c8ac47d` rewrote `src/games/flappybird/systems/FlappyBirdInputSystem.ts`:

- Buffer lives per entity in the component: `FlappyInput.flapBufferRemaining` (`src/games/flappybird/types/FlappyBirdTypes.ts:45-51`), initialized on `isNewPress`, decremented each tick, zeroed on consume, cleared when `!bird.isAlive`.
- Single consume path inside the entity loop (`mutableInput.flapCooldownRemaining <= 0 && (isFlapRequested || buffered)`); taps are consumed once before the loop (`touchState.consumeTaps()`); no double-consume.
- No `static Map`, no module-level gameplay state; multiplayer mode comes from the `FlappyBirdMultiplayerMode` world resource (line 19).
- `FlappyInput` is serialized in snapshots (`SnapshotSerializer` iterates entity components; it is not in `SnapshotExclusionPolicy`), so rollback restore carries a pending buffer.

**Conclusion:** no prune system and no manual rollback logic should be added — the component dies with its entity and is snapshot-covered. What is missing is the dedicated regression test and the register closure.

## Acceptance Criteria

| AC | Criterion (binary) | Verification / evidence file |
|----|--------------------|------------------------------|
| AC-01 | `src/games/flappybird/__tests__/FlappyInputBufferLifecycle.test.ts` exists and passes in the Flappy Jest project (`pnpm exec jest --config src/games/flappybird/jest.config.cjs --runInBand`) | Jest output in `production/qa/evidence/ST-020/` |
| AC-02 | **TTL expiry:** a press buffered while cooldown is active does not trigger a jump if `FLAP_BUFFER_DURATION` elapses before the cooldown ends; boundary (`flapBufferRemaining` exactly 0) is asserted explicitly | Test case + output |
| AC-03 | **Single consume:** a valid buffered press triggers exactly one jump when cooldown ends (`vy === FLAP_STRENGTH` once); simultaneous touch tap + keyboard press in the same tick triggers a single jump | Test case + output |
| AC-04 | **Death clears buffer:** with `bird.isAlive === false`, the system zeroes `flapBufferRemaining`; no buffered jump fires after revive/respawn | Test case + output |
| AC-05 | **No residual state:** destroying the entity leaves no buffer state anywhere (no static/module cache); two independent worlds run the same inputs without cross-talk | Test case + output |
| AC-06 | **Determinism / rollback:** `world.snapshot()` with a pending buffered flap → advance → `world.restore(snapshot)` → replay identical inputs ⇒ final state/hash equals the un-restored baseline run (replaces the QA plan's old "same hash with and without buffering" wording) | Test case + output |
| AC-07 | No production code change unless the test exposes a real defect. If a defect is found: fix root cause at the owning system, add the failing case first, and note it in the register entry | `git diff --stat` in evidence |
| AC-08 | On green: move TD-004 to *Resolved items* in `docs/tech-debt-register.md` citing implementation `4c8ac47d` + test evidence; update sprint status | Register diff; evidence |

## Technical Specification

1. Build the test with a minimal `World<FlappyBirdComponentRegistry>` + `FlappyBirdComponentRegistry` components: `FlappyInput`, `FlappyState`, plus a Bird/Velocity/Transform/InputState/TouchInputState fixture modeled on `src/games/flappybird/__tests__/FlappyBirdInputSystem.test.ts`.
2. Step the system with fixed deltas (`1/60`) using the config TTL/cooldown values (`FLAPPY_CONFIG.FLAP_BUFFER_DURATION`, `FLAP_COOLDOWN`, `FLAP_STRENGTH`).
3. Snapshot/restore through public `world.snapshot()` / `world.restore()` (`packages/core/src/ecs/World.ts` / `WorldSnapshot.ts`); compare deterministic state via the existing snapshot hash API (`hashSoA` / snapshot serializer) instead of hand-rolled JSON compare if available.
4. Keep assertions on the component state and velocity, not on private internals; no `as any` casts (the typecast ratchet is active).

## Edge Cases

- Empty buffer (no press) → no jump.
- Press at the exact TTL boundary (expired vs still valid).
- Consume and TTL expiry on the same tick (cooldown reaches 0 while buffer is still pending).
- Two consecutive presses within the same tick (tap + keyboard) → single jump.
- Rollback resimulation replaying a buffered input; snapshot taken mid-cooldown.
- `FlappyBirdMultiplayerMode` resource set → system no-ops (existing behavior guard).

## Test Evidence Path

`production/qa/evidence/ST-020/` (Jest output for the new file, register update diff, guardrails result).

## Definition of Done

- [ ] AC-01…AC-08 verified; evidence recorded
- [ ] Flappy Jest project + `pnpm run check:agent-guardrails` green
- [ ] TD-004 moved to *Resolved items* (implementation `4c8ac47d` + test evidence)
- [ ] Story status updated via `/story-done`

## Out of Scope / Dependencies

- No new prune system, no rollback hooks, no production refactor of `FlappyBirdInputSystem` for this story.
- ST-023 (TD-005 narrowed) touches the same file and must be sequenced **after** this story.
- This story is upstream of the smoke test's restart-cycle check only via the shared input path.
