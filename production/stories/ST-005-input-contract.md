# ST-005: Input Contract — InputFrame + Serializer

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
| **TR-ID** | `GDD-CORE-01.5` (Unified Input) |
| **ADR Refs** | ADR-001 (Determinism), ADR-003 (Rollback), ADR-010 (Input Contract) |
| **GDD Coverage** | All 5 GDDs |
| **Epic** | EP-001 |

---

## Acceptance Criteria

| AC | Criterion | Verification |
|----|-----------|--------------|
| AC-01 | `InputFrame` interface: axes, buttons, paddle, pointer, events | TypeScript compiles, used by all games |
| AC-02 | `CompactInputFrame` bitmask: 1 byte/8 buttons, int8 axes | Unit test: round-trip fidelity |
| AC-03 | `InputSerializer.serialize(frame) → CompactInputFrame` | Test: all fields preserved |
| AC-04 | `InputSerializer.deserialize(compact) → InputFrame` | Test: lossless round-trip |
| AC-05 | Size ≤ 200 bytes for typical frame | Benchmark: size check |
| AC-06 | `TouchInputState` mutable class (no React setState) | Used by touch components |
| AC-07 | Lint rule: systems consume `InputFrame` resource, not raw events | `check:input-contract` passes |

---

## Technical Specification

### File Structure (`packages/core/src/input/`)
```
InputFrame.ts         # Full input frame interface
CompactInputFrame.ts  # Compressed network format
InputSerializer.ts    # Serialize/deserialize
TouchInputState.ts    # Mutable touch state (no setState)
index.ts
```

### InputFrame (Full, Local)
```typescript
interface InputFrame {
  // Normalized axes (-1..1)
  moveX: number;
  moveY: number;
  aimX: number;
  aimY: number;
  
  // Buttons (discrete, by name)
  buttons: Record<string, boolean>;  // 'fire', 'dash', 'pause', 'hyperspace', etc.
  
  // Special
  paddle?: number;                    // 0..1 (paddle games)
  pointer?: { x: number; y: number }; // Absolute screen coords
  
  // Discrete events (consumed once per tick)
  taps: TapEvent[];           // { x, y, time, longPress? }
  flings: FlingEvent[];       // { startX, startY, endX, endY, velocityX, velocityY }
  laneShifts: LaneShiftEvent[]; // { direction: 'left'|'right', time }
}
```

### CompactInputFrame (Network, ~200 bytes)
```typescript
interface CompactInputFrame {
  // Axes: int8 (-128..127 → -1..1)
  axes: Int8Array;        // [moveX, moveY, aimX, aimY] × 127
  
  // Buttons: bitmask (up to 64 buttons = 8 bytes)
  buttons: Uint8Array;    // 8 bytes = 64 buttons
  
  // Optional special
  paddle?: number;        // uint8 (0..255 → 0..1)
  pointer?: {             // uint16 each
    x: number;
    y: number;
  };
  
  // Events omitted (reconstructed from button edges)
  // Tap/fling/laneShift sent as separate messages if needed
}
```

### InputSerializer
```typescript
class InputSerializer {
  // Button name → bit index (registered per game)
  private buttonMap: Map<string, number>;
  
  serialize(frame: InputFrame): CompactInputFrame;
  deserialize(compact: CompactInputFrame): InputFrame;
  
  // Game registers its buttons at startup
  registerButton(name: string, bitIndex: number): void;
}
```

### TouchInputState (Mutable, No setState)
```typescript
// packages/core/src/input/TouchInputState.ts
class TouchInputState {
  moveX = 0; moveY = 0;
  aimX = 0; aimY = 0;
  buttons: Record<string, boolean> = {};
  paddle?: number;
  pointer?: { x: number; y: number };
  taps: TapEvent[] = [];
  flings: FlingEvent[] = [];
  laneShifts: LaneShiftEvent[] = [];
  
  // Called by touch components (60-120Hz, NO setState)
  setMoveAxis(x: number, y: number): void;
  setAimAxis(x: number, y: number): void;
  setButton(name: string, pressed: boolean): void;
  setPaddle(value: number): void;
  setPointer(x: number, y: number): void;
  pushTap(tap: TapEvent): void;
  pushFling(fling: FlingEvent): void;
  pushLaneShift(shift: LaneShiftEvent): void;
  
  // Called once per tick by InputFrameProvider
  toInputFrame(): InputFrame;
  clearEvents(): void;  // Clears taps, flings, laneShifts
}
```

---

## Test Evidence Path
`production/qa/evidence/ST-005/`

| Test File | Coverage |
|-----------|----------|
| `InputFrame.test.ts` | Interface compliance, serialization round-trip |
| `InputSerializer.test.ts` | Bitmask accuracy, size bound, button registration |
| `TouchInputState.test.ts` | Mutable writes, toInputFrame(), event queue |
| `InputContractLint.test.ts` | `check:input-contract` validates game systems |

---

## Definition of Done

- [ ] Implementation complete in `packages/core/src/input/`
- [ ] All 4 test files pass
- [ ] `pnpm run check:input-contract` passes (validates game systems)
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

> **Zero setState architecture** — TouchInputState is a mutable singleton written by touch components (via Reanimated worklets), read by `InputFrameProvider` once per tick, exposed as `InputFrame` resource to systems.
>
> **Button registration** — Each game calls `serializer.registerButton('fire', 0)`, `registerButton('dash', 1)`, etc. at startup. Enables compact bitmask.
>
> **Events** — Taps, flings, lane shifts are discrete events consumed once per tick. Not in CompactInputFrame (sent as separate Colyseus messages if needed for MP).
>
> **check:input-contract** — Lint rule verifying game input systems only read `InputFrame` resource, never subscribe to raw DOM/React events.