# Documentación de ArcadeKernel — Mapa Central

> **Punto de entrada:** Este índice organiza las fuentes de verdad de documentación del repositorio (`ArcadeGames` / `ArcadeKernel`). Para reglas operativas de agentes y arquitectura base, consulta primero [`AGENTS.md`](../AGENTS.md) y [`docs/agents/OPERATING_CONTRACT.md`](./agents/OPERATING_CONTRACT.md).

---

## Mapa de directorios

| Directorio | Responsabilidad |
|---|---|
| [`docs/architecture/`](./architecture/) | Arquitectura del motor, planes de evolución y ADRs de arquitectura (`ADR-001`–`ADR-027`) |
| [`docs/specs/`](./specs/) | Especificaciones técnicas y ADRs de contratos/sistemas (`adr-001`–`adr-013`) |
| [`docs/agents/`](./agents/) | Contrato operativo, ledgers de tipos/regresiones y planes de ejecución activos |
| [`docs/audit/`](./audit/) | Auditorías técnicas, benchmarks, reportes Knip y registros históricos de ejecución |
| [`docs/engine-reference/`](./engine-reference/) | Referencias de APIs y versiones del motor |
| [`design/`](../design/) | GDDs, UX, dirección de arte, manifiesto y especificaciones de assets |
| [`production/`](../production/) | Épicas, historias, QA (bugs, gates, playtests, evidencias), estado de sesión y releases |
| [`learn/`](../learn/) | Curso práctico y guías formativas sobre ArcadeKernel |

---

## Registro Central de ADRs

El repositorio mantiene dos familias históricas de ADRs (ver [`ADR-025`](./architecture/ADR-025-architecture-governance.md)). Para evitar romper referencias cruzadas existentes, no se renumeran; cada decisión se identifica por **ubicación + título**.

### Familia A — Arquitectura (`docs/architecture/ADR-001`–`ADR-027`)

| ID | Título | Archivo |
|---|---|---|
| `ADR-001` | ECS Architecture & Determinism | [ADR-001-ecs-determinism.md](./architecture/ADR-001-ecs-determinism.md) |
| `ADR-002` | Dual Renderer Architecture (Canvas + Skia) | [ADR-002-dual-renderer.md](./architecture/ADR-002-dual-renderer.md) |
| `ADR-003` | Rollback Netcode with Colyseus | [ADR-003-rollback-netcode.md](./architecture/ADR-003-rollback-netcode.md) |
| `ADR-004` | Fixed Timestep Game Loop | [ADR-004-fixed-timestep.md](./architecture/ADR-004-fixed-timestep.md) |
| `ADR-005` | Procedural Sound Generation (DSP) | [ADR-005-procedural-sound.md](./architecture/ADR-005-procedural-sound.md) |
| `ADR-006` | Sprite Pipeline (Aseprite → TypeScript Manifest) | [ADR-006-sprite-pipeline.md](./architecture/ADR-006-sprite-pipeline.md) |
| `ADR-007` | Module Boundaries & Linting | [ADR-007-module-boundaries.md](./architecture/ADR-007-module-boundaries.md) |
| `ADR-008` | Type Safety Ratchet | [ADR-008-type-safety-ratchet.md](./architecture/ADR-008-type-safety-ratchet.md) |
| `ADR-009` | Code Duplication Ratchet (jscpd) | [ADR-009-duplication-ratchet.md](./architecture/ADR-009-duplication-ratchet.md) |
| `ADR-010` | Unified Input Contract (Touch + Keyboard + Gamepad) | [ADR-010-input-contract.md](./architecture/ADR-010-input-contract.md) |
| `ADR-011` | Vertical Shmup Bullet Budget (512 + 128, Deterministic Rejection) | [ADR-011-shmup-bullet-budget.md](./architecture/ADR-011-shmup-bullet-budget.md) |
| `ADR-012` | Vertical Shmup Replay and Local Ghost Format | [ADR-012-shmup-replay-ghost.md](./architecture/ADR-012-shmup-replay-ghost.md) |
| `ADR-013` | Seeded Random: Xoshiro128** | [ADR-013-seeded-random-xoshiro128.md](./architecture/ADR-013-seeded-random-xoshiro128.md) |
| `ADR-014` | Propiedad de la transición `GAME_OVER → PLAYING` en `BaseGame.restart()` | [ADR-014-basegame-kernel-restart-ownership.md](./architecture/ADR-014-basegame-kernel-restart-ownership.md) |
| `ADR-015` | Games Simulation Package (`@arcadekernel/games`) | [ADR-015-games-simulation-package.md](./architecture/ADR-015-games-simulation-package.md) |
| `ADR-016` | Viewport ownership — pure resolver + GamePresentationShell lifecycle | [ADR-016-viewport-ownership.md](./architecture/ADR-016-viewport-ownership.md) |
| `ADR-017` | Relación entre SafeArea y GameViewport | [ADR-017-safearea-gameviewport.md](./architecture/ADR-017-safearea-gameviewport.md) |
| `ADR-018` | Contrato de proyección (WorldToScreen / ScreenToWorld) | [ADR-018-projection-contract.md](./architecture/ADR-018-projection-contract.md) |
| `ADR-019` | Nombre del estado de viewport para renderizado | [ADR-019-render-context-naming.md](./architecture/ADR-019-render-context-naming.md) |
| `ADR-020` | Política de dimensiones inválidas y snapshots de viewport | [ADR-020-invalid-dimensions-snapshots.md](./architecture/ADR-020-invalid-dimensions-snapshots.md) |
| `ADR-021` | Aislamiento del viewport respecto al rollback y al estado determinista | [ADR-021-viewport-rollback-isolation.md](./architecture/ADR-021-viewport-rollback-isolation.md) |
| `ADR-022` | Migración de contenido de arcade-esteroids (ArcadeKernel Studio) | [ADR-022-arcade-esteroids-content-migration.md](./architecture/ADR-022-arcade-esteroids-content-migration.md) |
| `ADR-023` | Port de la simulación de la campaña de 20 escenarios (`campaign20`) | [ADR-023-campaign20-simulation-port.md](./architecture/ADR-023-campaign20-simulation-port.md) |
| `ADR-024` | Promoción de helpers puros de `campaign20` a `@arcadekernel/gameplay-kit` | [ADR-024-gameplay-kit-pure-helpers.md](./architecture/ADR-024-gameplay-kit-pure-helpers.md) |
| `ADR-025` | Architecture Governance & Repository Organization Initiative | [ADR-025-architecture-governance.md](./architecture/ADR-025-architecture-governance.md) |
| `ADR-026` | App-owned localization | [ADR-026-app-owned-localization.md](./architecture/ADR-026-app-owned-localization.md) |
| `ADR-027` | Paridad de Renderizado 2D Procedural Web ↔ Skia (`IRenderSurface2D`) | [ADR-027-procedural-2d-render-surface.md](./architecture/ADR-027-procedural-2d-render-surface.md) |

### Familia B — Especificaciones y Contratos (`docs/specs/adr-001`–`adr-013`)

> Nota: `adr-002` y `adr-003` tienen dos documentos cada uno en `docs/specs/`; usa siempre la ruta completa al referenciarlos.

| ID | Título | Archivo |
|---|---|---|
| `specs/adr-001` | Game Feel Architecture & Shared Presentation Contracts | [adr-001-game-feel-architecture.md](./specs/adr-001-game-feel-architecture.md) |
| `specs/adr-002` (a) | Arquitectura de presentación sustituible | [adr-002-presentation-architecture.md](./specs/adr-002-presentation-architecture.md) |
| `specs/adr-002` (b) | Rollback-safe gameplay freeze and Juice hit-stop | [adr-002-rollback-safe-gameplay-freeze.md](./specs/adr-002-rollback-safe-gameplay-freeze.md) |
| `specs/adr-003` (a) | Physics contact and surface material model | [adr-003-physics-contact-material-model.md](./specs/adr-003-physics-contact-material-model.md) |
| `specs/adr-003` (b) | PresentationGateway como guardia de admisión | [adr-003-presentation-gateway.md](./specs/adr-003-presentation-gateway.md) |
| `specs/adr-004` | Tile slope geometry and platformer slide posture | [adr-004-locomotion-slopes-and-slide-posture.md](./specs/adr-004-locomotion-slopes-and-slide-posture.md) |
| `specs/adr-005` | Moving-platform support velocity and passenger momentum | [adr-005-moving-platform-support-velocity.md](./specs/adr-005-moving-platform-support-velocity.md) |
| `specs/adr-006` | Input validation scoped per room | [adr-006-input-validation-per-room-scoping.md](./specs/adr-006-input-validation-per-room-scoping.md) |
| `specs/adr-007` | ConfigService.load requires a structural schema contract | [adr-007-config-service-structural-schema.md](./specs/adr-007-config-service-structural-schema.md) |
| `specs/adr-008` | Typed audio contracts: asset sources vs playback options | [adr-008-audio-source-vs-playback-contracts.md](./specs/adr-008-audio-source-vs-playback-contracts.md) |
| `specs/adr-009` | Unified `AssetSource` contract across asset providers and loader | [adr-009-unified-asset-source-contract.md](./specs/adr-009-unified-asset-source-contract.md) |
| `specs/adr-010` | Close the `RenderCommand` discriminated union | [adr-010-close-render-command-union.md](./specs/adr-010-close-render-command-union.md) |
| `specs/adr-011` | Barrel público intencionado y subpath interno de `@arcadekernel/core` | [adr-011-public-barrel-and-internal-subpath.md](./specs/adr-011-public-barrel-and-internal-subpath.md) |
| `specs/adr-012` | Authoritative input acceptance policy (window + per-tick dedup) | [adr-012-input-acceptance-policy.md](./specs/adr-012-input-acceptance-policy.md) |
| `specs/adr-013` | Replication sequences and ACK contract (delta delivery loop) | [adr-013-replication-sequence-and-ack.md](./specs/adr-013-replication-sequence-and-ack.md) |
