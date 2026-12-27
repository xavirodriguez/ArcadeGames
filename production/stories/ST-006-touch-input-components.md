# ST-006: Touch Input Components (Joystick, Buttons, Drag)

> **Epic:** EP-001 (Core ECS & Determinism)
> **Status:** IN_PROGRESS
> **Type:** feature
> **Estimate:** 3 days
> **Assignee:** ui-programmer
> **Reviewer:** technical-director
> **Sprint:** sprint-001-foundation
> **Created:** 2026-12-03

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | `GDD-CORE-01.6` (Touch Controls) |
| **ADR Refs** | ADR-010 (Input Contract - Touch Components) |
| **GDD Coverage** | All 5 GDDs (mobile) |
| **Epic** | EP-001 |

---

## Acceptance Criteria

| AC | Criterion | Verification |
|----|-----------|--------------|
| AC-01 | `TouchVirtualJoystick`: floating/anchored, deadzone, haptic on direction change | Playtest + unit test |
| AC-02 | `TouchActionButton`: tap → button press, haptic, min 48px target | Unit test + visual |
| AC-03 | `TouchHoldButton`: hold → continuous press, charge time support | Unit test |
| AC-04 | `TouchDragZone`: paddle/pointer mode, gesture isolation params | Unit test |
| AC-05 | `TouchTapZone`: tap/long-press → events queue | Unit test |
| AC-06 | All write to `TouchInputState` directly (NO setState) | Code review + lint |
| AC-07 | Coexist with keyboard/gamepad (last-write-wins per field) | Integration test |
| AC-08 | Accessibility: `prefers-reduced-motion` disables animation | Manual test |

---

## Technical Specification

### File Structure (`src/components/controls/`)
```
TouchVirtualJoystick.tsx
TouchActionButton.tsx
TouchHoldButton.tsx
TouchDragZone.tsx
TouchTapZone.tsx
useGestureHandlerRootViewCheck.ts
index.ts
```

### Shared: TouchInputState Context
```typescript
// Provided by TouchInputProvider (in @arcadekernel/react-native)
const TouchInputContext = createContext<TouchInputState | null>(null);

export function useTouchInput(): TouchInputState {
  const ctx = useContext(TouchInputContext);
  if (!ctx) throw new Error('TouchInputProvider required');
  return ctx;
}
```

### TouchVirtualJoystick
```tsx
interface TouchVirtualJoystickProps {
  axis: 'move' | 'aim';           // Which InputFrame axes
  anchored?: boolean;             // Fixed position vs floating
  deadzone?: number;              // 0..1 (default 0.15)
  size?: number;                  // Diameter (default 120px)
  hapticOnDirectionChange?: boolean; // Default true
}

// Behavior:
// - onDragStart: create joystick at touch (floating) or fixed (anchored)
// - onDrag: calculate normalized vector, apply deadzone
// - write to TouchInputState.setMoveAxis() or setAimAxis()
// - onDragEnd: reset to 0,0
// - Haptic: light impact on direction quadrant change
```

### TouchActionButton
```tsx
interface TouchActionButtonProps {
  button: string;                 // Button name (registered in InputSerializer)
  label?: string;                 // Text/icon
  icon?: ReactNode;
  size?: number;                  // Min 48px (default 64px)
  haptic?: 'light' | 'medium' | 'heavy'; // Default light
}

// Behavior:
// - onPressIn: setButton(name, true) + haptic
// - onPressOut: setButton(name, false)
// - Accessibility: role="button", accessible
```

### TouchHoldButton
```tsx
interface TouchHoldButtonProps {
  button: string;
  chargeTime?: number;            // If set, fires 'chargeComplete' event
  onChargeComplete?: () => void;
  visualCharge?: boolean;         // Show progress ring
}

// Behavior:
// - onPressIn: setButton(name, true), start charge timer
// - onPressOut: setButton(name, false), clear timer
// - If chargeTime elapsed: call onChargeComplete, push TapEvent (longPress)
```

### TouchDragZone
```tsx
interface TouchDragZoneProps {
  mode: 'paddle' | 'pointer';     // paddle: 0..1 value, pointer: {x,y}
  bounds?: { x: number; y: number; width: number; height: number };
  activeOffsetX?: number;         // Gesture isolation
  failOffsetY?: number;
  hapticOnEdge?: boolean;
}

// Behavior:
// - onDrag: map touch to normalized coords within bounds
// - paddle: write to setPaddle(0..1)
// - pointer: write to setPointer({x, y})
// - Gesture isolation: fail if drag exceeds failOffsetY
```

### TouchTapZone
```tsx
interface TouchTapZoneProps {
  onTap?: (x: number, y: number) => void;
  onLongPress?: (x: number, y: number) => void;
  longPressDelay?: number;        // Default 500ms
  hapticOnTap?: 'light' | 'medium';
}

// Behavior:
// - onPressIn: start longPress timer
// - onPressOut: if < longPressDelay → pushTap + haptic + onTap
// - If timer fires: pushTap(longPress=true) + onLongPress
```

---

## Test Evidence Path
`production/qa/evidence/ST-006/`

| Test File | Coverage |
|-----------|----------|
| `TouchVirtualJoystick.test.tsx` | Deadzone, axes output, haptic trigger |
| `TouchActionButton.test.tsx` | Press/release, button name, haptic |
| `TouchHoldButton.test.tsx` | Hold, charge timer, long press event |
| `TouchDragZone.test.tsx` | Paddle/pointer modes, bounds, gesture isolation |
| `TouchTapZone.test.tsx` | Tap vs long press, event queue |
| `TouchIntegration.test.tsx` | All components + keyboard + gamepad coexistence |

---

## Definition of Done

- [ ] All 5 components implemented in `src/components/controls/`
- [ ] All 6 test files pass
- [ ] Lint: no `setState` in any component (grep check)
- [ ] TypeScript strict + ratchets pass
- [ ] Playtest: 4/5 feel rating on mobile (iOS/Android)
- [ ] Documentation: `docs/engine-reference/arcadekernel-react-native.md` updated
- [ ] Code review: `/code-review` PASS

---

## Dependencies

| Requires | Story |
|----------|-------|
| `TouchInputState`, `InputFrame` | ST-005 (Input Contract) |
| `@arcadekernel/react-native` provider | EP-004 (React Bridge) |

---

## Notes

> **Critical:** These components run in **Reanimated worklets** (UI thread) for 60-120Hz responsiveness. They **never call React setState** — only mutate `TouchInputState` directly.
>
> **Gesture Handler** — Uses `react-native-gesture-handler` v2 for native-driven gestures.
>
> **Coexistence** — Keyboard/gamepad input also writes to `TouchInputState` (via `InputFrameProvider`). Last-write-wins per field enables seamless switching.
>
> **Haptics** — Uses `expo-haptics` with `impactAsync(style)` for tactile feedback.