# ADR-004: Fixed Timestep Game Loop

## Status
Accepted

## Date
2026-12-03

## Context
Variable frame rates (30/60/120/144 Hz, mobile throttling, background tabs) break:
- Physics stability
- Determinism (ADR-001)
- Replay accuracy
- Network synchronization

## Decision
**Fixed timestep simulation** with variable render interpolation:

### Core Loop (`GameLoop` + `FrameScheduler`)
```typescript
const FIXED_DT = 1 / 60; // 16.666... ms

function tick(realDeltaTime: number) {
  accumulator += realDeltaTime;
  
  // Simulate as many fixed steps as needed
  while (accumulator >= FIXED_DT) {
    world.step(FIXED_DT);  // Deterministic simulation
    accumulator -= FIXED_DT;
  }
  
  // Interpolation alpha for rendering
  const alpha = accumulator / FIXED_DT;
  renderer.render(alpha);  // Visual interpolation only
}
```

### Key Properties
1. **Simulation always advances in 1/60s increments** — never variable
2. **Accumulator** handles fast/slow frames gracefully
3. **Max step clamp** (e.g., 5 steps/frame) prevents spiral of death
4. **Render alpha** enables smooth visual interpolation between ticks

### FrameScheduler (Platform Integration)
- **Web**: `requestAnimationFrame` → `FrameScheduler.tick(delta)`
- **Native**: `useFrameCallback` (React Native Skia) → `FrameScheduler.tick(delta)`
- **Headless Server**: `setInterval` at 60Hz → `FrameScheduler.tick(FIXED_DT)`

### GameplayFreeze (Hit Stop)
- Temporary `timeScale = 0` for N simulation ticks
- Implemented via `GameplayFreezeMixin` on `World`
- Does not affect accumulator — only simulation steps pause
- Visual effects (screen shake, flash) continue on renderRandom

## Consequences

### Positive
- Perfect determinism (same ticks = same state)
- Physics stability (no tunneling at low FPS)
- Replay = exact tick sequence
- Network sync = same tick count

### Negative
- Input latency: up to 1 frame (16.6ms) before simulation sees it
- Interpolation adds 1 frame visual latency
- Spiral of death risk if simulation > real-time (mitigated by max steps)
- Cannot "slow down" simulation for bullet time (use GameplayFreeze instead)

## Implementation References
- `packages/core/src/loop/GameLoop.ts`
- `packages/core/src/loop/FrameScheduler.ts`
- `packages/core/src/runtime/GameplayFreezeMixin.ts`
- `packages/core/src/runtime/BaseGame.ts` (integration)

## Related ADRs
- ADR-001: ECS Architecture & Determinism
- ADR-003: Rollback Netcode (requires fixed timestep)
