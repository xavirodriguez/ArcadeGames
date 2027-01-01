# Story Files

> Generated and maintained alongside `/create-stories` and `/story-done`
> **Total:** 52 story/draft documents (`ST-001`–`ST-038`, `ST-091A`–`ST-103A`, `DRAFT-td-003-slice-1`)

---

## Story Template
Each story contains:
- **TR-ID**: Traceability to GDD/ADR/audit requirement
- **ADR Refs**: Governing architectural decisions
- **Acceptance Criteria**: Testable, binary pass/fail
- **Story Type**: `feature` | `bugfix` | `tech-debt` | `spike`
- **Test Evidence Path**: `production/qa/evidence/ST-XXX/`
- **Status**: `TODO` | `PLANNING` | `READY_FOR_DEV` | `IN_PROGRESS` | `DONE` / `COMPLETE` | `BACKLOG` | `DRAFT`

---

## Foundation & Core (`ST-001`–`ST-009`, EP-001)

| ID | Title | Status | File |
|----|-------|--------|------|
| **ST-001** | ECS Core — World, Schedule, Systems | `IN_PROGRESS` | [ST-001-ecs-core.md](./ST-001-ecs-core.md) |
| **ST-002** | Fixed Timestep GameLoop + FrameScheduler | `IN_PROGRESS` | [ST-002-fixed-timestep-gameloop.md](./ST-002-fixed-timestep-gameloop.md) |
| **ST-003** | Deterministic Random (gameplay/render split) | `IN_PROGRESS` | [ST-003-deterministic-random.md](./ST-003-deterministic-random.md) |
| **ST-004** | Snapshot System + FNV-1a Hash | `IN_PROGRESS` | [ST-004-snapshot-system.md](./ST-004-snapshot-system.md) |
| **ST-005** | Input Contract — InputFrame + Serializer | `IN_PROGRESS` | [ST-005-input-contract.md](./ST-005-input-contract.md) |
| **ST-006** | Touch Input Components (Joystick, Buttons, Drag) | `IN_PROGRESS` | [ST-006-touch-input-components.md](./ST-006-touch-input-components.md) |
| **ST-007** | Module Boundaries Linting Setup | `DONE` | [ST-007-module-boundaries-linting.md](./ST-007-module-boundaries-linting.md) |
| **ST-008** | Type Safety Ratchet Baseline | `IN_PROGRESS` | [ST-008-type-safety-ratchet-baseline.md](./ST-008-type-safety-ratchet-baseline.md) |
| **ST-009** | Duplication Ratchet Baseline (jscpd) | `IN_PROGRESS` | [ST-009-duplication-ratchet-baseline.md](./ST-009-duplication-ratchet-baseline.md) |

---

## Lifecycle, Parity, Hardening & Tech Debt (`ST-010`–`ST-028`, `DRAFT-td-003-slice-1`)

| ID | Title | Status | File |
|----|-------|--------|------|
| **ST-010** | Enforce BaseGame lifecycle extension contract | `DONE (2026-12-13)` | [ST-010-basegame-lifecycle-extension-contract.md](./ST-010-basegame-lifecycle-extension-contract.md) |
| **ST-011** | Define GAME_OVER → PLAYING transition ownership | `DONE (2026-12-13)` | [ST-011-kernel-gameover-playing-ownership.md](./ST-011-kernel-gameover-playing-ownership.md) |
| **ST-012** | Audit and migrate cached World references | `DONE (2026-12-13)` | [ST-012-cached-world-references-audit.md](./ST-012-cached-world-references-audit.md) |
| **ST-013** | Browser-level WebAudio restart and disposal verification | `DONE (2026-12-13)` | [ST-013-webaudio-browser-restart-e2e.md](./ST-013-webaudio-browser-restart-e2e.md) |
| **ST-014** | Investigate performance test instability | `DONE (2026-12-14)` | [ST-014-performance-test-instability-investigation.md](./ST-014-performance-test-instability-investigation.md) |
| **ST-014A** | Harden temporal-budget tests against runner load | `TODO` | [ST-014A-performance-budget-test-hardening.md](./ST-014A-performance-budget-test-hardening.md) |
| **ST-015** | Asteroids thrust VFX visibility parity (Canvas vs Skia) | `PLANNING` | [ST-015-asteroids-thrust-vfx-canvas-parity.md](./ST-015-asteroids-thrust-vfx-canvas-parity.md) |
| **ST-016** | Integrate arcade-sound-kit playback for Asteroids SFX events | `PLANNING` | [ST-016-asteroids-sound-kit-integration.md](./ST-016-asteroids-sound-kit-integration.md) |
| **ST-017** | Verify and tune hit-stop + screen shake on rock destruction (Asteroids) | `PLANNING` | [ST-017-asteroids-hitstop-shake-verification.md](./ST-017-asteroids-hitstop-shake-verification.md) |
| **ST-018** | Composed renderer+drawer tests for Flappy Bird | `DONE (2026-12-18)` | [ST-018-composed-render-drawer-tests.md](./ST-018-composed-render-drawer-tests.md) |
| **ST-019** | LRU eviction for Flappy gradient/shader caches | `DONE (2026-12-18)` | [ST-019-visual-cache-lru-eviction.md](./ST-019-visual-cache-lru-eviction.md) |
| **ST-020** | Input-buffer lifecycle verification & TD-004 closure | `COMPLETE (2026-12-18)` | [ST-020-input-buffer-lifecycle-verification.md](./ST-020-input-buffer-lifecycle-verification.md) |
| **ST-021** | Combat polish resim guards — regression tests & closure | `COMPLETE (2026-12-18)` | [ST-021-combat-polish-resim-guards.md](./ST-021-combat-polish-resim-guards.md) |
| **ST-022** | ST-006 Lote 3/3 manual QA on physical hardware | `READY_FOR_DEV` | [ST-022-st006-lote3-manual-hardware-qa.md](./ST-022-st006-lote3-manual-hardware-qa.md) |
| **ST-023** | Per-world JuiceOrchestrator rebind (TD-005) | `READY_FOR_DEV` | [ST-023-juice-orchestrator-world-rebind.md](./ST-023-juice-orchestrator-world-rebind.md) |
| **ST-024** | Addendum to Flappy Bird gameplay-pass report (TD-011) | `READY_FOR_DEV` | [ST-024-gameplay-pass-report-addendum.md](./ST-024-gameplay-pass-report-addendum.md) |
| **ST-025** | Decision paper — Flappy multiplayer vs remove room+client path | `READY_FOR_DEV` | [ST-025-flappy-multiplayer-decision-paper.md](./ST-025-flappy-multiplayer-decision-paper.md) |
| **ST-026** | Breakdown spike — split Flappy Canvas/Skia duplication | `BACKLOG` | [ST-026-duplication-breakdown-spike.md](./ST-026-duplication-breakdown-spike.md) |
| **ST-027** | God-file split plan for Flappy screen + FlappyBirdGame | `BACKLOG` | [ST-027-god-file-split-plan-spike.md](./ST-027-god-file-split-plan-spike.md) |
| **ST-028** | Remove FlappyBirdRoom + Flappy Client Multiplayer Path | `DRAFT` | [ST-028-remove-flappy-multiplayer-path.md](./ST-028-remove-flappy-multiplayer-path.md) |
| **DRAFT-td-003-S1** | Extract Flappy Bird pure visual primitives, HUD layout, and warp/particle dedup | `DRAFT` | [DRAFT-td-003-slice-1-primitives-and-hud.md](./DRAFT-td-003-slice-1-primitives-and-hud.md) |

---

## Esteroids Content Migration (`ST-030`–`ST-038`, EP-010 — Complete)

| ID | Title | Status | File |
|----|-------|--------|------|
| **ST-030** | Port reglas shogun + tests (Jest) | `Complete (2026-12-22)` | [ST-030-esteroids-shogun-rules-port.md](./ST-030-esteroids-shogun-rules-port.md) |
| **ST-031** | Port reglas + stages de streets + tests (Jest) | `Complete (2026-12-24)` | [ST-031-esteroids-streets-rules-stages-port.md](./ST-031-esteroids-streets-rules-stages-port.md) |
| **ST-032** | Port asteroidsLevels + tests (Jest) | `Complete (2026-12-24)` | [ST-032-esteroids-asteroids-levels-port.md](./ST-032-esteroids-asteroids-levels-port.md) |
| **ST-033** | `ShogunGame` ECS + golden determinism | `Complete (2026-12-22)` | [ST-033-esteroids-shogun-game-ecs.md](./ST-033-esteroids-shogun-game-ecs.md) |
| **ST-034** | `StreetsGame` ECS + golden determinism | `Complete (2026-12-22)` | [ST-034-esteroids-streets-game-ecs.md](./ST-034-esteroids-streets-game-ecs.md) |
| **ST-035** | Renderer shogun canvas + art cache | `Complete (2026-12-22)` | [ST-035-esteroids-shogun-renderer-canvas.md](./ST-035-esteroids-shogun-renderer-canvas.md) |
| **ST-036** | Renderer streets canvas | `Complete (2026-12-22)` | [ST-036-esteroids-streets-renderer-canvas.md](./ST-036-esteroids-streets-renderer-canvas.md) |
| **ST-037** | Sistema de niveles en asteroids existente | `Complete (2026-12-22)` | [ST-037-asteroids-levels-integration.md](./ST-037-asteroids-levels-integration.md) |
| **ST-038** | Registro, pantallas src/app, i18n, touch y smoke tests | `Complete (2026-12-22)` | [ST-038-esteroids-registration-screens-i18n.md](./ST-038-esteroids-registration-screens-i18n.md) |

---

## Vertical Shmup Vertical Slice (`ST-091A`–`ST-103A`, EP-009A)

| ID | Title | Status | File |
|----|-------|--------|------|
| **ST-091A** | VerticalShmupGame + Stage 1 Flow + System Registration | `DONE (2026-12-12)` | [ST-091A-vertical-shmup-stage-flow.md](./ST-091A-vertical-shmup-stage-flow.md) |
| **ST-092A** | Type-A Player — Power L1–L4, Options, Focus, Hitbox | `IN_PROGRESS` | [ST-092A-vertical-shmup-type-a-player.md](./ST-092A-vertical-shmup-type-a-player.md) |
| **ST-093A** | Stage 1 Waves + Mid-Boss + Authored Carriers | `IN_PROGRESS` | [ST-093A-vertical-shmup-stage1-waves.md](./ST-093A-vertical-shmup-stage1-waves.md) |
| **ST-094A** | Bullet Patterns + 512/128 Budget + Spatial Hash | `DONE (2026-12-13)` | [ST-094A-vertical-shmup-bullet-budget.md](./ST-094A-vertical-shmup-bullet-budget.md) |
| **ST-095A** | Cloud Serpent Boss — 3 Phases, 45 s/Phase, Capture/Timeout | `DONE (2026-12-13)` | [ST-095A-vertical-shmup-boss-cloud-serpent.md](./ST-095A-vertical-shmup-boss-cloud-serpent.md) |
| **ST-096A** | Scoring v2 — Graze, Kills, Extends, Bonuses (Model B) | `DONE (2026-12-13)` | [ST-096A-vertical-shmup-scoring-v2.md](./ST-096A-vertical-shmup-scoring-v2.md) |
| **ST-097A** | Bombs, Deathbomb, Miss/Respawn Power Loss | `DONE (2026-12-13)` | [ST-097A-vertical-shmup-bombs-deathbomb.md](./ST-097A-vertical-shmup-bombs-deathbomb.md) |
| **ST-098A** | Practice Modes + Ghost Record/Load/Playback | `DONE (2026-12-13)` | [ST-098A-vertical-shmup-practice-ghost.md](./ST-098A-vertical-shmup-practice-ghost.md) |
| **ST-099A** | Touch Input — Drag/Focus/Bomb Arbitration (Mobile-First) | `DONE (2026-12-13)` | [ST-099A-vertical-shmup-touch-input.md](./ST-099A-vertical-shmup-touch-input.md) |
| **ST-100A** | Stage 1 Art — Type-A, Enemies, Mid-Boss, Boss, Background | `DONE (2026-12-13)` | [ST-100A-vertical-shmup-stage1-art.md](./ST-100A-vertical-shmup-stage1-art.md) |
| **ST-101A** | Audio Cues — Shot, Death, Graze, Bomb, Extend, Warning | `DONE (2026-12-13)` | [ST-101A-vertical-shmup-audio-cues.md](./ST-101A-vertical-shmup-audio-cues.md) |
| **ST-102A** | HUD, Title, Practice, Ranking, Pause Screens | `DONE (2026-12-13)` | [ST-102A-vertical-shmup-hud-menus.md](./ST-102A-vertical-shmup-hud-menus.md) |
| **ST-103A** | QA + Balance — Seeds, Boss, Deathbomb, Perf, Ghost (Gate Evidence) | `DONE` | [ST-103A-vertical-shmup-qa-balance.md](./ST-103A-vertical-shmup-qa-balance.md) |
