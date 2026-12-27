# ST-002: Fixed Timestep GameLoop + FrameScheduler

> **Epic:** EP-001 (Core ECS & Determinism)
> **Status:** IN_PROGRESS
> **Type:** feature
> **Estimate:** 3 days
> **Assignee:** engine-programmer
> **Reviewer:** technical-director
> **Sprint:** sprint-001-foundation
> **Created:** 2026-12-03

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | `GDD-CORE-01.2` (Fixed Timestep) |
| **ADR Refs** | ADR-001 (Determinism), ADR-004 (Fixed Timestep Game Loop) |
| **GDD Coverage** | All 5 GDDs |
| **Epic** | EP-001 |

---

## Acceptance Criteria

| AC | Criterion | Verification |
|----|-----------|--------------|
| AC-01 | `GameLoop` advances simulation in exact 1/60s (16.666...ms) steps | Unit test: fixed step accumulation |
| AC-02 | Accumulator handles variable frame times (fast/slow) | Test: 30fps → 120fps input, same sim ticks |
| AC-03 | Max step clamp (5 steps/frame) prevents spiral of death | Test: 1000ms frame → 5 steps max |
| AC-03 | `FrameScheduler` bridges platform frames → `GameLoop.tick(delta)` | Integration: web + native |
| AC-04 | Interpolation alpha = accumulator / FIXED_DT for rendering | Test: alpha in [0, 1) |
| AC-05 | `GameplayFreezeMixin` pauses simulation ticks, not render | Test: freeze 4 ticks → render continues |
| AC-06 | Server `FrameScheduler` uses `setInterval` at 60Hz | Test: headless deterministic tick |
| AC-07 | Zero external deps, strict TS, passes ratchets | `check:core-boundaries`, `check:ratchet` |

---

## Technical Specification

### File Structure (`packages/core/src/loop/`)
```
GameLoop.ts           # Fixed timestep driver
FrameScheduler.ts     # Platform frame → GameLoop bridge
GameplayFreezeMixin.ts # Hit-stop: pauses sim ticks only
index.ts
```

### GameLoop API
```typescript
class GameLoop {
  readonly FIXED_DT = 1 / 60;
  readonly MAX_STEPS = 5;
  
  accumulator = 0;
  tick = 0;
  time = 0;
  
  step(dt: number): void;           // Called by FrameScheduler
  // Internal:
  //   accumulator += dt
  //   while (accumulator >= FIXED_DT && steps < MAX_STEPS) {
  //     world.step(FIXED_DT);       // Deterministic simulation
  //     accumulator -= FIXED_DT;
  //     tick++;
  //     time += FIXED_DT;
  //   }
  //   alpha = accumulator / FIXED_DT; // For renderer interpolation
}
```

### FrameScheduler API
```typescript
class FrameScheduler {
  constructor(private gameLoop: GameLoop) {}
  
  // Web: requestAnimationFrame callback
  onWebFrame(timestamp: number): void;
  
  // Native: useFrameCallback (React Native Skia)
  onNativeFrame(dt: number): void;
  
  // Server: setInterval
  onServerTick(): void;
  
  start(): void;
  stop(): void;
}
```

### GameplayFreezeMixin
```typescript
// Applied to World
interface GameplayFreeze {
  freeze(ticks: number): void;  // Pauses simulation for N ticks
  isFrozen: boolean;
  freezeRemaining: number;
}

// In GameLoop.step():
if (world.freezeRemaining > 0) {
  world.freezeRemaining--;
  // Don't advance simulation, but DO render (alpha = 0)
  return;
}
```

---

## Test Evidence Path
`production/qa/evidence/ST-002/`

| Test File | Coverage |
|-----------|----------|
| `GameLoop.test.ts` | Fixed step accumulation, max clamp, tick/time accuracy |
| `FrameScheduler.test.ts` | Web/native/server integration mocks |
| `GameplayFreeze.test.ts` | Freeze pauses sim, render continues, nested freezes |
| `Determinism.test.ts` | Same real-time frames → identical tick count/state |

---

## Definition of Done

- [ ] Implementation complete in `packages/core/src/loop/`
- [ ] All 4 test files pass
- [ ] TypeScript strict + ratchets pass
- [ ] Determinism test: `pnpm run test:determinism-scope` (depends on ST-001)
- [ ] Documentation: `docs/engine-reference/arcadekernel-core.md` updated
- [ ] Code review: `/code-review` PASS

---

## Dependencies

| Requires | Story |
|----------|-------|
| `World`, `World.step()` | ST-001 (ECS Core) |

---

## Notes

> **Critical for determinism.** The fixed timestep is the backbone of ADR-001. Any deviation breaks replay, rollback, and cross-platform parity.
>
> **Spiral of death protection:** `MAX_STEPS = 5` means at 10fps, simulation falls behind but doesn't freeze the main thread.
>
> **GameplayFreeze** is for hit-stop (juice) — visual effects continue on `renderRandom`, simulation pauses on `gameplayRandom`.