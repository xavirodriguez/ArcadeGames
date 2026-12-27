# @arcadekernel/network — Networking Reference

> **Version:** Pinned in `package.json` (workspace:*)
> **Depends on:** `@arcadekernel/core`
> **Source:** `packages/network/src/`

---

## Client-Side Prediction
| Class | Purpose |
|-------|---------|
| `RemoteInputPredictor` | Applies local input immediately, queues for server |
| `PredictionBuffer` | Stores snapshots for rewind/re-simulation |
| `InputRingBuffer` | Circular buffer (120 ticks): inputs + local snapshots |

## Serialization
| Class | Purpose |
|-------|---------|
| `InputSerializer` | `serialize(InputFrame) → CompactInputFrame`, `deserialize() → InputFrame` |
| `CompactInputFrame` | Bitmask: 1 byte/8 buttons, int8 axes (-128..127 → -1..1) |
| `WorldSnapshot` | SoA (Structure of Arrays) binary format for network |

## Interpolation & Reconciliation
| Class | Purpose |
|-------|---------|
| `EntityInterpolator` | Smooth remote entity positions between snapshots |
| `ReconciliationEngine` | Rewind → replay corrected inputs → verify hash |

## Data Structures
```typescript
// InputFrame (full, local)
interface InputFrame {
  moveX: number;      // -1..1
  moveY: number;
  aimX: number;
  aimY: number;
  buttons: Record<string, boolean>;
  paddle?: number;    // 0..1
  pointer?: { x: number; y: number };
  taps: TapEvent[];
  flings: FlingEvent[];
  laneShifts: LaneShiftEvent[];
}

// CompactInputFrame (network, 1 byte per 8 buttons)
interface CompactInputFrame {
  axes: Int8Array;        // [moveX, moveY, aimX, aimY] * 127
  buttons: Uint8Array;    // bitmask
  paddle?: number;        // uint8
  pointer?: { x: number; y: number }; // uint16 each
  // events omitted (reconstructed)
}
```

## Integration
```typescript
// Client setup
const predictor = new RemoteInputPredictor(world, inputSerializer);
const ringBuffer = new InputRingBuffer(120);

// Each tick
const input = getInputFrame(); // from touch/keyboard/gamepad
predictor.predict(input);
ringBuffer.push(input, world.takeSnapshot());

// On server snapshot
const { tick, snapshot, serverInputs } = serverMessage;
predictor.reconcile(tick, snapshot, serverInputs);
```

---

## Related ADRs
- ADR-001: Determinism (prerequisite)
- ADR-003: Rollback Netcode with Colyseus
- ADR-004: Fixed Timestep
- ADR-010: Input Contract
