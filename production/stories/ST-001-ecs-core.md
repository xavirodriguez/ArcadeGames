# ST-001: ECS Core — World, Schedule, Systems

> **Epic:** EP-001 (Core ECS & Determinism)
> **Status:** IN_PROGRESS
> **Type:** feature
> **Estimate:** 5 days
> **Assignee:** engine-programmer
> **Reviewer:** technical-director
> **Sprint:** sprint-001-foundation
> **Created:** 2026-12-03

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | `GDD-CORE-01.1` (Core ECS Architecture) |
| **ADR Refs** | ADR-001 (ECS Architecture), ADR-007 (Module Boundaries), ADR-008 (Type Safety), ADR-009 (Duplication) |
| **GDD Coverage** | All 5 GDDs (universal foundation) |
| **Epic** | EP-001 |

---

## Acceptance Criteria

| AC | Criterion | Verification |
|----|-----------|--------------|
| AC-01 | `World` creates/destroys entities, adds/removes/gets components | Unit test: `World.test.ts` |
| AC-02 | `Component<T>` defines schema, clone, serialize, deserialize | Unit test: `Component.test.ts` |
| AC-03 | `System<C,E>` base class with query, update(world, dt), init?, destroy? | Unit test: `System.test.ts` |
| AC-04 | `Schedule` executes systems in Phase → Priority order | Unit test: `Schedule.test.ts` |
| AC-05 | `SystemPhase` enum: Input, Simulation, Transform, Collision, GameRules, Presentation | Enum values match ADR-001 |
| AC-06 | `WorldCommandBuffer` defers add/remove entity/component | Unit test: `WorldCommandBuffer.test.ts` |
| AC-07 | `ComponentCloner` deep-clones component state for snapshots | Unit test: `ComponentCloner.test.ts` |
| AC-08 | `BlueprintRegistry` registers/instantiates entity templates | Unit test: `BlueprintRegistry.test.ts` |
| AC-09 | Zero external deps (no React, Expo, Colyseus, Skia) | `check:core-boundaries` passes |
| AC-10 | All code strict TypeScript, zero `any`, zero `@ts-ignore` | `check:ratchet` passes |

---

## Technical Specification

### File Structure (`packages/core/src/ecs/`)
```
World.ts              # Central ECS container
Entity.ts             # Opaque entity ID type
Component.ts          # Component<T> interface
System.ts             # System<C,E> abstract base
Schedule.ts           # Phase + priority ordering
SystemPhase.ts        # Enum (Input|Simulation|Transform|Collision|GameRules|Presentation)
WorldCommandBuffer.ts # Deferred mutations
ComponentCloner.ts    # Deep clone utility
BlueprintRegistry.ts  # Entity templates
CoreComponents.ts     # Built-in: Transform, Velocity, TTL, etc.
index.ts              # Barrel exports
```

### Key Interfaces

```typescript
// Component<T> — fully serializable
interface Component<T> {
  schema: Schema<T>;
  clone: (data: T) => T;
  serialize: (data: T) => SerializedData;
  deserialize: (data: SerializedData) => T;
}

// System<C, E> — stateless, phase-aware
abstract class System<C extends ComponentMap, E extends EventMap> {
  abstract query: Query<C>;
  abstract update(world: World, dt: number): void;
  init?(world: World): void;
  destroy?(world: World): void;
}

// Schedule — deterministic ordering
class Schedule {
  addSystem(system: System, { phase, priority, group }: SystemOptions): void;
  execute(world: World, dt: number): void; // Runs all systems in order
}
```

### Determinism Requirements (ADR-001)
- **No instance state** in systems — all data in components
- **No `Math.random()`** — use `world.gameplayRandom` (injected via resource)
- **No `Date.now()`** — use `world.tick` or `world.time`
- **Pure functions** — same inputs = same outputs

---

## Test Evidence Path
`production/qa/evidence/ST-001/`

| Test File | Coverage |
|-----------|----------|
| `World.test.ts` | Entity lifecycle, component add/remove/get, resource set/get |
| `Component.test.ts` | Schema validation, clone fidelity, serialization round-trip |
| `System.test.ts` | Query execution, update call, init/destroy lifecycle |
| `Schedule.test.ts` | Phase ordering, priority, group, command buffer flush |
| `WorldCommandBuffer.test.ts` | Deferred add/remove entity/component, flush order |
| `ComponentCloner.test.ts` | Deep clone with nested objects, arrays, typed arrays |
| `BlueprintRegistry.test.ts` | Register, instantiate with overrides, component composition |

---

## Definition of Done

- [ ] Implementation complete in `packages/core/src/ecs/`
- [ ] All 7 test files pass: `pnpm --filter=@arcadekernel/core test`
- [ ] TypeScript strict: `pnpm --filter=@arcadekernel/core typecheck`
- [ ] Boundary check: `pnpm run check:core-boundaries`
- [ ] Type ratchet: `pnpm run check:ratchet` (core package)
- [ ] Duplication ratchet: `pnpm run check:duplication` (core package)
- [ ] Documentation: `docs/engine-reference/arcadekernel-core.md` updated
- [ ] Code review: `/code-review` PASS

---

## Notes

> **Foundation for everything.** No other story in EP-001 can start until `World`, `Component`, `System`, `Schedule` are at least `IN_REVIEW`.
>
> **Performance target:** Entity iteration < 1μs per 1000 entities (benchmarked in CI).
>
> **Design for SoA migration:** Component storage should be swappable to Structure of Arrays later (ADR-003).