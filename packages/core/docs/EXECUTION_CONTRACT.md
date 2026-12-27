# ArcadeKernel — Execution contracts

This document defines the supported execution and component-access contracts for @arcadekernel/core.

## 1. Two execution modes

### Schedule-managed

Register systems and let World.update() delegate to Schedule:

```typescript
world.addSystem(inputSystem, { phase: SystemPhase.Input });
world.addSystem(movementSystem, { phase: SystemPhase.Simulation });
world.addSystem(collisionSystem, { phase: SystemPhase.Collision });
world.addSystem(rulesSystem, { phase: SystemPhase.GameRules });
world.addSystem(presentationSystem, { phase: SystemPhase.Presentation });

world.update(1 / 60);
```

Schedule owns phase ordering, priority, pause/freeze policy, time scaling and whether the authoritative simulation tick advances.

### Caller-managed

Use runManualUpdate() when the game owns system ordering and does not want Schedule:

```typescript
world.runManualUpdate(1 / 60, (activeWorld, dt) => {
  inputSystem.update(activeWorld, dt);
  movementSystem.update(activeWorld, dt);
  collisionSystem.update(activeWorld, dt);
  rulesSystem.update(activeWorld, dt);
});

// Presentation is deliberately outside the authoritative manual update.
presentationSystem.update(world, 1 / 60);
```

The callback is synchronous. Async systems/callbacks are unsupported.

Manual execution does not apply Schedule phases, priorities, pause/freeze rules, or timeScale. The caller owns those policies.

## 2. Tick and failure semantics

Each call to runManualUpdate() advances World.tick once before invoking the callback. It also advances presentationTick and clears per-tick reclaim bookkeeping, matching the lifecycle performed by World.update(). After the callback, the World flushes deferred EventBus events inside the same authoritative context, then leaves the context and flushes structural commands.

The tick remains advanced if the callback throws. The callback may already have applied component mutations, and those mutations are not rolled back. The CommandBuffer is narrower: commands appended after callback entry are discarded on callback failure; commands that were already pending before entry remain queued.

On callback success, World flushes the CommandBuffer exactly once. Do not call advanceTick() or flush() inside the callback.

A CommandBuffer flush failure is not an atomic transaction: commands already applied are not reverted. Cleanup and replay guarantees for a failed flush are handled separately by the snapshot/CommandBuffer consistency work.

## 3. RNG ownership

- gameplayRandom is the authoritative deterministic stream.
- renderRandom is the presentation-only stream.
- The World starts with gameplayRandom locked.
- Schedule unlocks the authoritative stream during simulation phases and locks it while running SystemPhase.Presentation.
- Presentation systems must use renderRandom for visual variation.
- The post-phase CommandBuffer commit temporarily unlocks gameplayRandom because authoritative blueprints may consume it. Presentation systems must not enqueue gameplay blueprints whose spawn logic consumes gameplayRandom; visual-only command payloads must use renderRandom.
- A manual update callback is an authoritative context. Run visual presentation outside it.

Do not call gameplayRandom.unlock() from game systems. Use the supported World execution context.

## 4. Structural mutations

During Schedule-managed or caller-managed update callbacks, structural changes must be deferred:

```typescript
world.commands.removeEntity(entity);
world.commands.removeComponent(entity, "Velocity");
world.commands.addComponent(entity, { type: "Invulnerable", remaining: 0.5 });
```

Use world.reclaimEntity(entity) when the entity has a reclaim/pooling lifecycle.

The World rejects a flush while an update context is active. The owning execution mode flushes after the callback/phases have finished.

## 5. Component access

| API | Contract |
|---|---|
| getComponent() | Legacy read access. Its return type stays mutable for compatibility; do not mutate the returned reference. |
| readComponent() | Preferred read API. Returns DeepReadonly<T> at compile time. |
| mutateComponent() | Preferred write API. Updates World/component state versions. |
| getMutableComponent() | Explicit mutable access for exceptional hot paths. |

Example:

```typescript
const transform = world.readComponent(entity, "Transform");
console.log(transform?.x);

world.mutateComponent(entity, "Transform", (mutableTransform) => {
  mutableTransform.x += 10;
});
```

DeepReadonly is a TypeScript contract. Development builds also apply a shallow Object.freeze(); nested objects are not recursively frozen at runtime.

## 6. Migration compatibility

getComponent() remains available with its current signature. New code should use readComponent() for reads and mutateComponent() for writes. A readonly return type for getComponent() is a future major-version decision.