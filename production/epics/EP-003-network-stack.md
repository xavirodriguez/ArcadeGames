# Epic: EP-003 — Network Stack (Rollback Netcode + Colyseus)

> **Status:** PLANNING
> **Priority:** P0 (blocks multiplayer for all games)
> **Estimated:** 25 dev-days
> **Sprint Target:** sprint-002-network → sprint-003-multiplayer
> **Owner:** network-programmer + server-engineer
> **Created:** 2026-12-03

---

## Scope

Implement **client-side prediction + server reconciliation** with Colyseus transport:

| Package | Responsibility |
|---------|----------------|
| `@arcadekernel/network` | Pure logic: `RemoteInputPredictor`, `PredictionBuffer`, `InputRingBuffer`, `InputSerializer`, `EntityInterpolator`, `ReconciliationEngine` |
| `@arcadekernel/network-colyseus` | Transport: `ColyseusClient`, `ColyseusRoom`, message mapping, reconnection |
| `server/` | Authoritative simulation: `GameRoom`, `Matchmaker`, headless `@arcadekernel/core` World |

### Architecture
```
Client                          Server
─────────────────────────────────────────────────────
InputFrame (local) ──────> CompactInputFrame ──────> Authoritative World.step()
                                     │
                        WorldSnapshot (SoA) <────── Broadcast (20Hz)
                                     │
                        Reconciliation: Rewind → Replay → Verify Hash
                                     │
                        Interpolation: Smooth remote entities
```

### Key Data Structures
| Structure | Format | Purpose |
|-----------|--------|---------|
| `InputFrame` | Full (axes, buttons, events) | Local simulation |
| `CompactInputFrame` | Bitmask (1B/8btn) + int8 axes | Network (≈200B/tick) |
| `WorldSnapshot` | SoA (Structure of Arrays) | State sync + verification |
| `SnapshotHash` | FNV-1a 64-bit | Desync detection |

---

## Governing ADRs

| ADR | Title | Compliance Required |
|-----|-------|---------------------|
| **ADR-001** | ECS Architecture & Determinism | Prerequisite — perfect determinism required |
| **ADR-003** | Rollback Netcode with Colyseus | Full implementation of this ADR |
| **ADR-004** | Fixed Timestep Game Loop | Server/client tick alignment (1/60s) |
| **ADR-010** | Unified Input Contract | `InputFrame` → `CompactInputFrame` serialization |
| **ADR-007** | Module Boundaries | Network depends only on core, no game code |

---

## GDD Requirements Traced

| GDD | Requirements | Trace IDs | Multiplayer Mode |
|-----|--------------|-----------|------------------|
| **Asteroids** | REQ-ASTEROIDS-04.2 | GDD-ASTEROIDS-03.1, 03.2 | 1v1 race / 2v2 co-op |
| **Outrun** | — | — | **Not in v1.0** (ghost only) |
| **Hit & Run** | REQ-HITANDRUN-04.1, 04.4 | GDD-HITANDRUN-03.1, 03.4 | 2-player co-op (local + net) |
| **EchoRunner** | — | — | **Not in v1.0** (ghost only) |
| **Vertical Shmup** | REQ-VSHMUP-04.1, 04.4 | GDD-VSHMUP-03.1, 03.6 | 2-player co-op (local + net) |

---

## Engine Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Determinism desync on rollback | Very High | Critical | EP-001 must be 100% solid first; golden replay tests |
| Bullet/entity count sync (VSHMUP 512 bullets) | High | High | SoA snapshots, deterministic bullet seeds per enemy |
| Co-op enemy AI divergence (Hit & Run) | High | Critical | Enemy AI uses ONLY `world.gameplayRandom`, seeded per enemy |
| Colyseus reconnection/resync | Medium | High | Full state resync on reconnect, `InputRingBuffer` replay |
| Latency compensation feel | Medium | High | Input prediction + entity interpolation tuning per game |
| Server scaling (rooms per process) | Low | Medium | Single-threaded Node, horizontal via matchmaker |

---

## Stories (to be created via `/create-stories EP-003`)

| Story ID | Title | Estimate | GDD Refs |
|----------|-------|----------|----------|
| ST-020 | InputRingBuffer (120 ticks, O(1) lookup) | 3d | All MP |
| ST-021 | PredictionBuffer (snapshot history) | 3d | All MP |
| ST-022 | InputSerializer (bitmask + int8) | 2d | All MP (ADR-010) |
| ST-023 | RemoteInputPredictor (predict + reconcile) | 5d | All MP |
| ST-024 | EntityInterpolator (remote smoothing) | 3d | All MP |
| ST-025 | ReconciliationEngine (rewind/replay/verify) | 4d | All MP |
| ST-026 | ColyseusClient (connection, messages) | 3d | All MP |
| ST-027 | ColyseusRoom (room lifecycle, state sync) | 3d | All MP |
| ST-028 | Server GameRoom (authoritative World) | 4d | All MP |
| ST-029 | Matchmaker + Room Config | 2d | All MP |
| ST-030 | Multiplayer Soak Tests (4 players, 30min) | 3d | All MP |

---

## Untraced Requirements

| Requirement | Source | Status |
|-------------|--------|--------|
| **Spectator mode** | All MP games (replay/stream) | ❌ Needs separate snapshot stream |
| **Replay from network log** | All (seed + input log) | ❌ Needs ADR-011 (replay format) |
| **Cross-platform play (web↔native)** | All | ⚠️ Same Colyseus protocol, test matrix needed |
| **Host migration** | Co-op games | ❌ Not in v1.0 — host authoritative only |
| **Anti-cheat (input validation)** | Competitive (Asteroids, VSHMUP) | ❌ Server-side input validation rules |

---

## Definition of Done (Epic Level)

- [ ] All 11 stories `DONE`
- [ ] **Asteroids 1v1:** 100 matches, 0 desyncs (CI soak test)
- [ ] **Hit & Run co-op:** 50 runs × 30min, 0 desyncs
- [ ] **Vertical Shmup co-op:** 50 runs × 20min, 0 desyncs
- [ ] Reconnection test: disconnect 5s → resync < 2s
- [ ] Bandwidth: < 50 KB/s per client (compressed inputs + 20Hz snapshots)
- [ ] Server: 50 concurrent rooms on 1 CPU core (load test)
- [ ] Documentation: `docs/engine-reference/arcadekernel-network.md`, `arcadekernel-network-colyseus.md`
- [ ] Architecture review: `/architecture-review` PASS

---

## Dependencies

| Requires | Epic |
|----------|------|
| EP-001 (Core ECS) | `World`, `gameplayRandom`, `SnapshotHash`, `InputFrame` |
| EP-004 (Gameplay Kit) | `SpawnDirectorSystem` (server needs same wave logic) |

| Blocks | Epic |
|--------|------|
| Asteroids MP | ST-041 (MP integration) |
| Hit & Run MP | ST-024 (Co-op sync) |
| Vertical Shmup MP | ST-046 (Co-op sync) |

---

## Notes

> **Network-programmer** owns client prediction/reconciliation. **Server-engineer** owns authoritative simulation + Colyseus room.
>
> **Critical Path:** EP-001 determinism → EP-003 network. **Do not start ST-023 (RemoteInputPredictor) until EP-001 ST-004 (Snapshot Hash) is DONE.**
>
> **Testing Strategy:** Each MP game gets dedicated soak test in CI. Determinism verified by running same seed on 2 clients + server, comparing final hashes.