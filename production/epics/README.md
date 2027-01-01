# Epics Index

> **Total:** 12 epic documents (`EP-001`–`EP-010`, including `EP-009A` & `EP-009B`)
> **Status Summary:** 1 `COMPLETE` (`EP-010`), 1 `DEFERRED` (`EP-009B`), 10 `PLANNING` (`EP-001`–`EP-009A`, several with implemented stories tracked in `production/stories/`)

---

## Epic Inventory

| Epic | Title | Status | Link |
|------|-------|--------|------|
| **EP-001** | Core ECS & Determinism Foundation | `PLANNING` | [EP-001-core-ecs-determinism.md](./EP-001-core-ecs-determinism.md) |
| **EP-002** | Dual Renderer (Canvas + Skia) | `PLANNING` | [EP-002-dual-renderer.md](./EP-002-dual-renderer.md) |
| **EP-003** | Network Stack (Rollback Netcode + Colyseus) | `PLANNING` | [EP-003-network-stack.md](./EP-003-network-stack.md) |
| **EP-004** | Gameplay Kit (Reusable Arcade Systems) | `PLANNING` | [EP-004-gameplay-kit.md](./EP-004-gameplay-kit.md) |
| **EP-005** | Game: Asteroids | `PLANNING` | [EP-005-game-asteroids.md](./EP-005-game-asteroids.md) |
| **EP-006** | Game: Outrun | `PLANNING` | [EP-006-game-outrun.md](./EP-006-game-outrun.md) |
| **EP-007** | Game: Hit & Run | `PLANNING` | [EP-007-game-hitandrun.md](./EP-007-game-hitandrun.md) |
| **EP-008** | Game: EchoRunner | `PLANNING` | [EP-008-game-echorunner.md](./EP-008-game-echorunner.md) |
| **EP-009** | Game: Vertical Shmup | `PLANNING` | [EP-009-game-vertical-shmup.md](./EP-009-game-vertical-shmup.md) |
| **EP-009A** | Vertical Shmup v1.0 Vertical Slice | `PLANNING` | [EP-009A-game-vertical-shmup-slice.md](./EP-009A-game-vertical-shmup-slice.md) |
| **EP-009B** | Vertical Shmup 1.x Content | `DEFERRED` | [EP-009B-game-vertical-shmup-1x.md](./EP-009B-game-vertical-shmup-1x.md) |
| **EP-010** | Migración de contenido arcade-esteroids (ArcadeKernel Studio) | `COMPLETE` (9/9 stories) | [EP-010-esteroids-content-migration.md](./EP-010-esteroids-content-migration.md) |

---

## Epic Dependency Graph

```mermaid
graph TD
    EP001[EP-001: Core ECS & Determinism] --> EP002[EP-002: Dual Renderer]
    EP001 --> EP003[EP-003: Network Stack]
    EP001 --> EP004[EP-004: Gameplay Kit]

    EP002 --> EP005[EP-005: Asteroids]
    EP002 --> EP006[EP-006: Outrun]
    EP002 --> EP007[EP-007: Hit & Run]
    EP002 --> EP008[EP-008: EchoRunner]
    EP002 --> EP009[EP-009: Vertical Shmup]

    EP003 --> EP005
    EP003 --> EP007
    EP003 --> EP009

    EP004 --> EP005
    EP004 --> EP006
    EP004 --> EP007
    EP004 --> EP008
    EP004 --> EP009

    EP005 --> EP010[EP-010: Esteroids Content Migration]
    EP009 --> EP009A[EP-009A: VSHMUP Vertical Slice]
    EP009A --> EP009B[EP-009B: VSHMUP 1.x Content]
```

---

## GDD → Epic Traceability

| GDD / Source | Primary Epic | Also Touches |
|--------------|--------------|--------------|
| GDD-ASTEROIDS | `EP-005` | `EP-001`, `002`, `003`, `004`, `010` |
| GDD-OUTRUN | `EP-006` | `EP-001`, `002`, `004` |
| GDD-HITANDRUN | `EP-007` | `EP-001`, `002`, `003`, `004` |
| GDD-ECHORUNNER | `EP-008` | `EP-001`, `002`, `004` |
| GDD-VERTICAL_SHMUP | `EP-009` / `EP-009A` / `EP-009B` | `EP-001`, `002`, `003`, `004` |
| ADR-022 (`arcade-esteroids-archive`) | `EP-010` | `EP-005`, `src/games/shogun`, `src/games/streets` |
