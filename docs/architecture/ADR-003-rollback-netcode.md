# ADR-003: Rollback Netcode with Colyseus

## Status
Accepted

## Date
2026-12-03

## Context
Multiplayer arcade games require:
- Low perceived latency (local prediction)
- Cheat-resistant authoritative simulation
- Bandwidth efficiency
- Reconnection/resync capability

## Decision
Implement **client-side prediction + server reconciliation** using Colyseus as transport:

### Architecture
```
┌─────────────┐     CompactInputFrame      ┌─────────────┐
│   Client    │ ─────────────────────────> │   Server    │
│ (Predictor) │                            │ (Authorita- │
│             │ <───────────────────────── │  tive Sim)  │
└─────────────┘   WorldSnapshot (SoA)      └─────────────┘
```

### Client Side (`@arcadekernel/network` + `@arcadekernel/network-colyseus`)
1. **Local Input** → `InputFrame` → compressed to `CompactInputFrame` (bitmask)
2. **Prediction**: Apply input immediately to local `World` (same simulation as server)
3. **InputRingBuffer**: Circular buffer storing last 120 ticks of inputs + snapshots
4. **Server Update Received**: 
   - Rewind to server tick
   - Replay inputs from ring buffer (corrected with server inputs)
   - Verify snapshot hash matches (FNV-1a)
   - Interpolate/extrapolate visual entities (`RemoteInputPredictor`)

### Server Side (`/server` + `@arcadekernel/core` + `@arcadekernel/network`)
1. **Authoritative Simulation**: Single `World` per room, fixed timestep
2. **Input Processing**: Receive `CompactInputFrame`, decompress, apply to simulation
3. **Snapshot Broadcast**: Periodic `WorldSnapshot` (SoA binary) to all clients
4. **No UI/React code** — headless Node.js only

### Serialization
- `InputSerializer`: Bitmask compression (1 byte per 8 boolean inputs)
- `WorldSnapshot`: Structure of Arrays (SoA) — typed arrays for network efficiency
- `SnapshotHash`: FNV-1a 64-bit for integrity verification

## Consequences

### Positive
- Near-zero perceived latency for local player
- Server authoritative — cheat resistant
- Deterministic replay from input log
- Bandwidth: ~200 bytes/tick/player (compressed inputs + periodic snapshots)

### Negative
- Complexity: rewind/re-simulation logic
- Requires perfect determinism (ADR-001)
- Desync handling needed (hash mismatch → full resync)
- Spectator/replay view requires separate snapshot stream

## Implementation References
- `packages/network/src/InputRingBuffer.ts`
- `packages/network/src/PredictionBuffer.ts`
- `packages/network/src/InputSerializer.ts`
- `packages/network-colyseus/src/ColyseusClient.ts`
- `packages/network-colyseus/src/ColyseusRoom.ts`
- `server/src/rooms/GameRoom.ts`
- `packages/core/src/snapshots/SnapshotHash.ts`

## Related ADRs
- ADR-001: ECS Architecture & Determinism (prerequisite)
- ADR-004: Fixed Timestep Game Loop (prerequisite)
