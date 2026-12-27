# @arcadekernel/react-native — React Bridge Reference

> **Version:** Pinned in `package.json` (workspace:*)
> **Depends on:** `@arcadekernel/core`, `@arcadekernel/renderer-canvas`, `@arcadekernel/renderer-skia`, `expo`, `react-native`, `react-native-reanimated`, `react-native-gesture-handler`
> **Source:** `packages/react-native/src/`

---

## Public API

### Game Provider
| Export | Purpose |
|--------|---------|
| `GameProvider` | React Context: `World`, `GameLoop`, `FrameScheduler`, renderers |
| `useGame()` | Hook: `{ world, loop, scheduler, canvasRenderer, skiaRenderer }` |
| `useWorld()` | Hook: `World` instance |
| `useGameLoop()` | Hook: `GameLoop` control (start, pause, step) |

### Input Bridge
| Export | Purpose |
|--------|---------|
| `TouchInputProvider` | Context: `TouchInputState` instance |
| `useTouchInput()` | Hook: `TouchInputState` for custom components |
| `InputFrameProvider` | Context: normalized `InputFrame` per tick |
| `useInputFrame()` | Hook: current `InputFrame` (game systems use this) |

### Touch Controls (Components)
| Component | Props | Writes To |
|-----------|-------|-----------|
| `TouchVirtualJoystick` | `axis: 'move' \| 'aim'`, `anchored?: boolean`, `deadzone?: number` | `TouchInputState.moveX/Y` or `aimX/Y` |
| `TouchActionButton` | `button: string`, `label?: string`, `icon?: ReactNode` | `TouchInputState.buttons[button]` |
| `TouchHoldButton` | `button: string`, `chargeTime?: number` | `TouchInputState.buttons[button]` |
| `TouchDragZone` | `mode: 'paddle' \| 'pointer'`, `bounds?: Rect` | `TouchInputState.paddle` or `pointer` |
| `TouchTapZone` | `onTap: (pos) => void`, `onLongPress?: (pos) => void` | `TouchInputState.taps` queue |

### Renderer Integration
| Export | Purpose |
|--------|---------|
| `CanvasView` | `<canvas>` wrapper, forwards to `CanvasRenderer` |
| `SkiaView` | `<Canvas>` (react-native-skia) wrapper, forwards to `SkiaRenderer` |
| `AutoRendererView` | Platform-detect: Canvas (web) / Skia (native) |

---

## Usage Pattern

```tsx
// App.tsx
import { GameProvider, AutoRendererView, TouchInputProvider } from '@arcadekernel/react-native';
import { AsteroidsGame } from './games/asteroids';

export default function App() {
  return (
    <GameProvider game={new AsteroidsGame(config)}>
      <TouchInputProvider>
        <AutoRendererView style={StyleSheet.absoluteFill} />
        {/* Touch controls overlay */}
        <TouchVirtualJoystick axis="move" anchored={false} />
        <TouchActionButton button="fire" label="⬤" />
      </TouchInputProvider>
    </GameProvider>
  );
}
```

```typescript
// Game system (Simulation phase)
import { useInputFrame } from '@arcadekernel/react-native';

function AsteroidInputSystem() {
  const input = useInputFrame(); // Updated once per tick
  
  return (world, dt) => {
    for (const [entity, ship] of world.query(ShipComponent)) {
      if (input.buttons.fire) { /* shoot */ }
      const thrust = input.moveY < -0.5;
      // ...
    }
  };
}
```

---

## Key Principle: Zero React setState in Input
Touch components write **directly to mutable `TouchInputState`** (via `TouchInputState.setButton()`, `setMoveAxis()`, etc.) — no React re-renders at 60-120Hz. Systems poll `InputFrame` resource each tick.

---

## Related ADRs
- ADR-002: Dual Renderer (provider selects backend)
- ADR-010: Input Contract (touch/keyboard/gamepad unification)
