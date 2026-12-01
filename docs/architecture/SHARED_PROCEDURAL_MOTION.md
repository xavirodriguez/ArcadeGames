# Shared Procedural Motion Helpers

## B3 scope

Extract a helper only when at least two production consumers implement the same scalar operation with equivalent boundary semantics. Keep the helper pure, deterministic, allocation-free, and independent of ECS, renderer backends, wall clocks, and random sources.

## Extracted helper

`smoothstep01(progress)` implements cubic smoothstep over normalized progress:

```ts
const t = Math.max(0, Math.min(1, progress));
return t * t * (3 - 2 * t);
```

Production consumers:

- Out Run fog intensity (`OutrunFog.ts`).
- Vertical Shmup enemy hover-entry easing (`EnemyPathSystem.ts`).

Both previous implementations clamped progress to [0, 1] and used the same cubic polynomial. The Out Run module retains its existing exported `smoothstep` name as an alias, preserving its current consumer and test API.

## Non-goals

- No animation runtime, ECS component, system state, or scheduler phase.
- No easing catalogue or generic tween abstraction.
- No Canvas/Skia dependency.
- No change to movement curves, fog opacity, enemy timing, or frame-rate/replay semantics.
- Do not migrate helpers with different validation or extrapolation semantics merely to increase reuse.
