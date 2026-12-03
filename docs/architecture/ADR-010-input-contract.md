# ADR-010: Unified Input Contract (Touch + Keyboard + Gamepad)

## Status
Accepted

## Date
2026-12-03

## Context
Games need consistent input across:
- **Touch** (mobile: virtual joystick, action buttons, drag zones)
- **Keyboard** (desktop: WASD, arrows, space, shift)
- **Gamepad** (console/Steam Deck: sticks, buttons, triggers)

All must feed the **same deterministic simulation** (ADR-001).

## Decision
**Platform-agnostic input contract** with three layers:

### Layer 1: Raw Input Sources (Platform Specific)
| Platform | Source | Output |
|----------|--------|--------|
| Web/Native | `react-native-gesture-handler` + `reanimated` | `TouchInputState` (mutable) |
| Web | `KeyboardEvent` listeners | `KeyboardInputState` |
| Native/Web | Gamepad API | `GamepadInputState` |

**Key principle:** Touch controls **never call React `setState`** — direct mutable writes to shared `TouchInputState` instance (60-120Hz safe).

### Layer 2: Normalized Input Frame (`InputFrame` / `CompactInputFrame`)
```typescript
// packages/core/src/input/InputFrame.ts
interface InputFrame {
  // Movement (normalized -1..1)
  moveX: number;
  moveY: number;
  aimX: number;
  aimY: number;
  
  // Buttons (discrete)
  buttons: Record<string, boolean>;  // 'fire', 'dash', 'pause', etc.
  
  // Special
  paddle?: number;      // 0..1 (paddle games)
  pointer?: { x: number; y: number }; // absolute screen coords
  
  // Events (consumed once per tick)
  taps: TapEvent[];
  flings: FlingEvent[];
  laneShifts: LaneShiftEvent[];
}
```

**Compaction:** `InputSerializer` → `CompactInputFrame` (bitmask + int8 axes) for network.

### Layer 3: Game Input Systems (Consume `InputFrame`)
Each game registers an `InputSystem` in `Simulation` phase:
```typescript
// Example: AsteroidsInputSystem
world.addSystem(new AsteroidInputSystem(config), { phase: SystemPhase.Simulation });

// Inside system.update(world, dt):
const input = world.getResource<InputFrame>('InputFrame');
if (input.buttons.fire) { /* spawn projectile */ }
const thrust = input.moveY < -0.5; // normalized axis
```

### Touch Components (`src/components/controls/`)
| Component | Purpose | Writes To |
|-----------|---------|-----------|
| `TouchVirtualJoystick` | Move/aim stick | `moveX/moveY` or `aimX/aimY` |
| `TouchActionButton` | Tap (fire, jump) | `buttons['name']` |
| `TouchHoldButton` | Hold (thrust, charge) | `buttons['name']` |
| `TouchDragZone` | Paddle, drag | `paddle` or `pointer` |
| `TouchTapZone` | Discrete tap/long-press | `taps` queue |

### Coexistence Guarantee
- Multiple input sources active simultaneously
- Last-write-wins per field (touch overwrites keyboard if both active)
- Systems see unified `InputFrame` — no platform branching in gameplay code

## Consequences

### Positive
- Gameplay systems 100% platform-agnostic
- Touch/keyboard/gamepad work simultaneously
- Deterministic: same `InputFrame` = same simulation step
- Network: only `CompactInputFrame` transmitted

### Negative
- Touch UI must be designed alongside game mechanics
- Deadzone/sensitivity tuning per game (config-driven)
- Complex gesture recognition (multi-touch) requires custom components
- Testing requires multi-input simulation

## Implementation References
- `packages/core/src/input/InputFrame.ts`
- `packages/core/src/input/TouchInputState.ts`
- `packages/network/src/InputSerializer.ts`
- `src/components/controls/TouchVirtualJoystick.tsx`
- `src/components/controls/TouchActionButton.tsx`
- `src/components/controls/TouchHoldButton.tsx`
- `src/components/controls/TouchDragZone.tsx`
- `src/components/controls/TouchTapZone.tsx`
- `scripts/check-input-contract.ts` (validates contract compliance)

## Related ADRs
- ADR-001: Determinism (input frame is deterministic)
- ADR-003: Rollback Netcode (CompactInputFrame on wire)
- ADR-004: Fixed Timestep (input sampled once per tick)
