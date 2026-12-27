# ST-003: Deterministic Random (gameplay/render split)

> **Epic:** EP-001 (Core ECS & Determinism)
> **Status:** IN_PROGRESS
> **Type:** feature
> **Estimate:** 2 days
> **Assignee:** engine-programmer
> **Reviewer:** technical-director
> **Sprint:** sprint-001-foundation
> **Created:** 2026-12-03

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | `GDD-CORE-01.3` (Isolated Randomness) |
| **ADR Refs** | ADR-001 (Determinism - Pillars §2) |
| **GDD Coverage** | All 5 GDDs |
| **Epic** | EP-001 |

---

## Acceptance Criteria

| AC | Criterion | Verification |
|----|-----------|--------------|
| AC-01 | `World` exposes `gameplayRandom: SeededRandom` (deterministic) | Unit test: same seed = same sequence |
| AC-02 | `World` exposes `renderRandom: SeededRandom` (visual only) | Unit test: independent from gameplay |
| AC-03 | `SeededRandom` implements PCG (Xoshiro256** or similar) | Test: period, distribution, speed |
| AC-04 | `gameplayRandom` used by: spawns, damage, drops, AI, waves | Lint rule: forbid `Math.random` in Simulation phase |
| AC-05 | `renderRandom` used by: particles, screen shake, visual jitter | Lint rule: allow `renderRandom` in Presentation phase |
| AC-06 | Seed set at `World` creation, derivable for replay | Test: seed → full run reproducible |
| AC-07 | Serialization includes random state for snapshots | Test: snapshot save/restore preserves RNG state |

---

## Technical Specification

### File Structure (`packages/core/src/random/`)
```
SeededRandom.ts       # Xoshiro256** implementation
RandomResource.ts     # World resources: gameplayRandom, renderRandom
index.ts
```

### SeededRandom API (Xoshiro256**)
```typescript
class SeededRandom {
  constructor(seed: number | Uint32Array); // 4× u32 state
  
  next(): number;           // u32 [0, 2^32)
  nextFloat(): number;      // f32 [0, 1)
  nextInt(min: number, max: number): number; // [min, max]
  nextBoolean(p?: number): boolean;          // probability
  
  // State serialization (for snapshots)
  getState(): Uint32Array;  // 4 elements
  setState(state: Uint32Array): void;
  
  // Fork for independent sequences (e.g., per-enemy)
  fork(): SeededRandom;     // Derives new seed from current state
}
```

### World Integration
```typescript
// In World constructor
this.setResource('gameplayRandom', new SeededRandom(seed));
this.setResource('renderRandom', new SeededRandom(seed ^ 0xDEADBEEF));

// Systems access via:
const gameplayRandom = world.getResource<SeededRandom>('gameplayRandom');
const renderRandom = world.getResource<SeededRandom>('renderRandom');
```

### Usage Rules (Enforced by Lint)
```typescript
// ✅ GOOD - Gameplay system
function AsteroidSpawnSystem() {
  return (world, dt) => {
    const rand = world.getResource<SeededRandom>('gameplayRandom');
    const x = rand.nextFloat() * width;
    // ...
  };
}

// ✅ GOOD - Visual effect
function ParticleSystem() {
  return (world, dt) => {
    const rand = world.getResource<SeededRandom>('renderRandom');
    const angle = rand.nextFloat() * Math.PI * 2;
    // ...
  };
}

// ❌ BAD - Never use Math.random in gameplay
// const x = Math.random() * width; // LINT ERROR
```

---

## Test Evidence Path
`production/qa/evidence/ST-003/`

| Test File | Coverage |
|-----------|----------|
| `SeededRandom.test.ts` | Period, distribution, seed reproducibility, fork independence |
| `RandomResource.test.ts` | World resources accessible, independent streams |
| `DeterminismIntegration.test.ts` | Full sim: same seed → identical 1000 ticks |

---

## Definition of Done

- [ ] Implementation complete in `packages/core/src/random/`
- [ ] All 3 test files pass
- [ ] Lint rules: `no-math-random-in-gameplay`, `render-random-in-presentation`
- [ ] TypeScript strict + ratchets pass
- [ ] Documentation: `docs/engine-reference/arcadekernel-core.md` updated
- [ ] Code review: `/code-review` PASS

---

## Dependencies

| Requires | Story |
|----------|-------|
| `World` resources | ST-001 (ECS Core) |

---

## Notes

> **Xoshiro256** chosen for:** speed (2-3× faster than Math.random), quality (passes BigCrush), small state (4× u32 = 16 bytes).
>
> **Forking** enables per-enemy deterministic RNG: `enemyRandom = gameplayRandom.fork()` — each enemy gets independent but reproducible stream.
>
> **Snapshot serialization** must include both random states for perfect rollback.