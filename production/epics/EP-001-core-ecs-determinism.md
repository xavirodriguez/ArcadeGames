# Epic: EP-001 — Core ECS & Determinism Foundation

> **Status:** PLANNING
> **Priority:** P0 (blocks all gameplay)
> **Estimated:** 15 dev-days
> **Sprint Target:** sprint-001-foundation
> **Owner:** engine-programmer
> **Created:** 2026-12-03

---

## Scope

Implement the **deterministic ECS core** that all games depend on (`@arcadekernel/core`):

| Module | Components |
|--------|------------|
| **ECS Core** | `World`, `Entity`, `Component<T>`, `System<C,E>`, `Schedule`, `SystemPhase`, `WorldCommandBuffer`, `ComponentCloner`, `BlueprintRegistry` |
| **Game Loop** | `GameLoop` (fixed 1/60s), `FrameScheduler` (platform bridge), `Accumulator` + max-step clamp |
| **Determinism** | `gameplayRandom` / `renderRandom` split, seeded PCG, `SnapshotHash` (FNV-1a), `InputRingBuffer`, `PredictionBuffer` |
| **Input Contract** | `InputFrame` / `CompactInputFrame`, `InputSerializer` (bitmask), `TouchInputState` (mutable, no setState) |

---

## Governing ADRs

| ADR | Title | Compliance Required |
|-----|-------|---------------------|
| **ADR-001** | ECS Architecture & Determinism | All systems stateless, `gameplayRandom` only |
| **ADR-003** | Rollback Netcode with Colyseus | `InputRingBuffer` + `PredictionBuffer` + FNV-1a hash |
| **ADR-004** | Fixed Timestep Game Loop | 1/60s fixed step, accumulator, interpolation alpha |
| **ADR-007** | Module Boundaries & Linting | Core zero deps, boundary checks pass |
| **ADR-008** | Type Safety Ratchet | Zero `any`, zero `@ts-ignore` in core |
| **ADR-009** | Duplication Ratchet | jscpd baseline enforced |
| **ADR-010** | Unified Input Contract | `InputFrame` normalized, `CompactInputFrame` for net |

---

## GDD Requirements Traced

| GDD | Requirements | Trace IDs |
|-----|--------------|-----------|
| **Asteroids** | REQ-ASTEROIDS-04.1, 04.2 | GDD-ASTEROIDS-03.1, 03.2, 03.4 |
| **Outrun** | REQ-OUTRUN-04.1 | GDD-OUTRUN-03.1, 03.2, 03.3 |
| **Hit & Run** | REQ-HITANDRUN-04.1 | GDD-HITANDRUN-03.1, 03.2, 03.3 |
| **EchoRunner** | REQ-ECHORUNNER-04.1 | GDD-ECHORUNNER-03.1, 03.2, 03.4 |
| **Vertical Shmup** | REQ-VSHMUP-04.1 | GDD-VSHMUP-03.1, 03.2, 03.3, 03.4 |

**All 5 GDDs require this epic** — it is the universal foundation.

---

## Engine Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Determinism drift across platforms (web/native) | High | Critical | CI replay test: 10 seeds × 5 games × 2 renderers |
| Float variance in physics (position/velocity) | Medium | High | Fixed-point for critical paths, integration tests |
| `gameplayRandom` leakage into render systems | Medium | High | Lint rule: forbid `world.gameplayRandom` in Presentation phase |
| Snapshot hash mismatch on rewind | High | Critical | Golden snapshot tests per system, per game |
| Input serialization round-trip loss | Low | High | Property-based tests (fast-check) on `InputSerializer` |

---

## Stories (to be created via `/create-stories EP-001`)

| Story ID | Title | Estimate | GDD Refs |
|----------|-------|----------|----------|
| ST-001 | ECS Core: World, Schedule, Systems | 5d | All |
| ST-002 | Fixed Timestep GameLoop + FrameScheduler | 3d | All |
| ST-003 | Deterministic Random (gameplay/render split) | 2d | All |
| ST-004 | Snapshot System + FNV-1a Hash | 3d | All (netcode) |
| ST-005 | Input Contract: InputFrame + Serializer | 3d | All |
| ST-006 | Touch Input Components | 3d | All (mobile) |
| ST-007 | Module Boundaries Linting Setup | 2d | ADR-007 |
| ST-008 | Type Safety Ratchet Baseline | 1d | ADR-008 |
| ST-009 | Duplication Ratchet Baseline | 1d | ADR-009 |

---

## Untraced Requirements (Gap Analysis)

| Requirement | Source | Status |
|-------------|--------|--------|
| **Replay serialization format** | All GDDs (replay feature) | ❌ Not in ADRs — needs ADR-011 |
| **Cross-game seed format** | All GDDs (shared seed display) | ❌ Not specified |
| **Determinism CI pipeline** | All GDDs (AC-06 each) | ❌ Not in ADRs — needs story |
| **Snapshot versioning/migration** | Netcode (schema evolution) | ❌ Not in ADRs — needs ADR-012 |

---

## Definition of Done (Epic Level)

- [ ] All 9 stories `DONE` (code + tests + docs)
- [ ] `pnpm run test:determinism-scope` passes (10 seeds × 5 games)
- [ ] `pnpm run check:core-boundaries` passes
- [ ] `pnpm run check:ratchet` passes (core package)
- [ ] `pnpm run check:duplication` passes (core package)
- [ ] Dual renderer parity: deterministic frame dump matches
- [ ] Network reconciliation test: 100 rollback cycles, 0 desyncs
- [ ] Architecture review: `/architecture-review` PASS
- [ ] Documentation: `docs/engine-reference/arcadekernel-core.md` complete

---

## Dependencies

| Blocks | Epic |
|--------|------|
| EP-002 (Dual Renderer) | Renderer needs `IRenderer` from core |
| EP-003 (Network Stack) | Needs `InputRingBuffer`, `PredictionBuffer`, `SnapshotHash` |
| EP-004 (Gameplay Kit) | Needs `World`, `System`, `Schedule`, `gameplayRandom` |
| EP-005 (Input Bridge) | Needs `InputFrame`, `TouchInputState` |
| **All Game Epics** | Every game epic depends on this |

---

## Notes

> This is the **critical path epic**. No other epic can start implementation until ST-001 through ST-005 are at least `IN_REVIEW`. The determinism guarantees (ADR-001) are non-negotiable — any compromise blocks multiplayer and replay for ALL games.
>
> **Engine-programmer** owns this epic. **Technical-director** reviews each story. **QA-lead** validates determinism tests.