# @arcadekernel/core — Engine Reference

> **Version:** Pinned in `package.json` (workspace:*)
> **API Docs:** `docs/api-reference/` (auto-generated)
> **Source:** `packages/core/src/`

---

## Public API Surface

### ECS Core
| Symbol | Type | Description |
|--------|------|-------------|
| `World` | class | Central ECS container: entities, components, resources, systems |
| `Entity` | type | Opaque entity identifier |
| `Component<T>` | interface | Component definition with `schema`, `clone`, `serialize` |
| `System<C, E>` | abstract class | Base system: `update(world, dt)`, `query` components |
| `Schedule` | class | System execution order: phases + priorities |
| `SystemPhase` | enum | `Input` \| `Simulation` \| `Transform` \| `Collision` \| `GameRules` \| `Presentation` |
| `WorldCommandBuffer` | class | Deferred structural mutations (add/remove entity) |
| `ComponentCloner` | utility | Deep clone component state for snapshots |
| `BlueprintRegistry` | class | Entity template registration/instantiation |

### Game Loop & Runtime
| Symbol | Type | Description |
|--------|------|-------------|
| `GameLoop` | class | Fixed-timestep driver (1/60s), accumulator, max steps |
| `FrameScheduler` | class | Platform frame → `GameLoop.tick(delta)` bridge |
| `BaseGame<TState, TBlueprints, TComponents, TEvents, TInput>` | abstract class | Root game class: lifecycle, world, event bus, audio, kernel |
| `ArcadeKernel` | class | High-level state machine (loading, menu, playing, paused, gameover) |
| `GameLifecycleState` | enum | Runtime status enum |
| `GameplayFreezeMixin` | mixin | Hit-stop: pauses simulation ticks, not render |

### Input
| Symbol | Type | Description |
|--------|------|-------------|
| `InputFrame` | interface | Normalized input: axes, buttons, paddle, pointer, events |
| `CompactInputFrame` | type | Bitmask-compressed for network |
| `InputSerializer` | class | `serialize()` / `deserialize()` |
| `TouchInputState` | class | Mutable touch state (no React setState) |

### Physics & Collision
| Symbol | Type | Description |
|--------|------|-------------|
| `BroadPhase` | class | Sweep & Prune candidate pairs |
| `NarrowPhase` | class | SAT collision resolution |
| `CollisionSystem2D` | system | Broad + narrow phase, emits contacts |

### Snapshots & Determinism
| Symbol | Type | Description |
|--------|------|-------------|
| `SnapshotHash` | class | FNV-1a 64-bit hash of world state (SoA) |
| `InputRingBuffer` | class | Circular buffer: 120 ticks of inputs + snapshots |
| `PredictionBuffer` | class | Historic snapshots for rollback reconciliation |

### Audio Contracts
| Symbol | Type | Description |
|--------|------|-------------|
| `IAudioPlayer` | interface | Platform audio: `play(id)`, `stop(id)`, `setVolume(id, v)` |
| `SoundBank` | class | Procedural sound registry (from `@arcadekernel/arcade-sound-kit`) |

### Renderer Abstraction
| Symbol | Type | Description |
|--------|------|-------------|
| `IRenderer` | interface | Platform-agnostic draw commands |
| `DrawCommand` | type | Component: shape, sprite, text draw instructions |
| `Transform` | component | Position, rotation, scale, hierarchy |

---

## Key Patterns

### Creating a Game
```typescript
class MyGame extends BaseGame<MyState, MyBlueprints, MyComponents, MyEvents, MyInput> {
  protected onRegisterSystems(): void {
    this.world.addSystem(new MyInputSystem(), { phase: SystemPhase.Input });
    this.world.addSystem(new MovementSystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new CollisionSystem2D(), { phase: SystemPhase.Collision });
    this.world.addSystem(new GameRulesSystem(), { phase: SystemPhase.GameRules });
  }
}
```

### Deterministic Random
```typescript
// Gameplay (deterministic)
const roll = world.gameplayRandom.nextFloat();

// Visual only (non-deterministic OK)
const particleAngle = world.renderRandom.nextFloat() * Math.PI * 2;
```

### Snapshots for Rollback
```typescript
const snapshot = world.takeSnapshot(); // SoA format
const hash = SnapshotHash.hashSoA(snapshot);
// ... later verify
assert(SnapshotHash.hashSoA(resimulated) === hash);
```

---

## Related ADRs
- ADR-001: ECS Architecture & Determinism
- ADR-003: Rollback Netcode
- ADR-004: Fixed Timestep
- ADR-010: Input Contract

---

## Version History
| Version | Date | Notes |
|---------|------|-------|
| 0.x | 2026 | Internal development |
