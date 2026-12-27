# Shared Utility Systems — mandatory architecture audit

## Purpose

This document is the mandatory investigation contract for any Devin/AI-agent task that creates, changes, audits, profiles, or migrates a reusable system, service, pool, lifecycle helper, spatial utility, gameplay primitive, or presentation utility in Tiny Aster.

The objective is not to maximize abstraction. It is to establish, from the current source code, which reusable capabilities exist, who owns each responsibility, how they are registered and consumed, where implementations overlap, and which contracts must remain stable. Reuse an existing abstraction when it genuinely fits; do not force unrelated behavior into a generic system.

**Source of truth:** current implementation, types, registrations/compositions, callers, tests, and executable guards. DeepWiki, generated diagrams, README descriptions, old audits, issue text, and memory are discovery aids only. Verify every material claim against the current branch. A file name or exported class alone does not prove that a system is active, canonical, reusable, or correctly integrated.

## Mandatory investigation workflow

Before proposing a change:

1. Read `AGENTS.md`, `docs/agents/OPERATING_CONTRACT.md`, and the relevant agent ledgers.
2. Capture the branch/HEAD and inspect the current repository tree. Discover all system-like implementations rather than relying on a fixed list below.
3. Build a source-grounded inventory across:
   - `packages/core/src/systems/`
   - `packages/gameplay-kit/src/` (systems, combat, spawn, power-ups, juice, pooling, builders, helpers and registries)
   - Core infrastructure in `packages/core/src/ecs/`, `events/`, `utils/`, `config/`, `assets/`, `rendering/`, `runtime/`, `physics/` and `snapshots/`
   - Shared game infrastructure under `src/games/shared/`
   - Cross-game services and adapters under `src/services/`, `src/hooks/`, and other actual consumer locations found by search
4. For every candidate, inspect the complete implementation, public types/exports, component and resource definitions, schedule/phase registration, all producers and consumers, tests, and relevant static guards. Search by symbol and behavior, not only by filename.
5. Trace the full runtime path: construction → registration → initialization → tick/update → events/commands → disposal/restart. Confirm whether each path is actually reached in every relevant game composition.
6. Compare claimed ownership with actual state writers and readers. Search all writes to important components/resources, including direct writes that bypass a service or policy.
7. Only after the evidence inventory is complete, report findings and propose the smallest independently verifiable next unit. Do not silently expand an audit into a refactor.

## Initial discovery map (not a closed inventory)

Use these paths as starting points, then refresh them against the live tree:

### Core ECS systems

Inspect all current files in `packages/core/src/systems/`, including (where present) hierarchy and transform systems; animation and sprite animation; TTL and pooled-entity reclamation; particle and trail; juice and screen shake; hit detection, invulnerability, death, respawn, collectibles and checkpoints; state machines and enemy behavior/sensors; platformer coyote/jump helpers; spatial partitioning and culling; camera, render-update and tilemap support; feedback, combo, mutator/modifier, kinetic accumulator, segment generation, and base game-state systems.

Do not assume all of these are generic utilities. Explicitly classify each as core primitive, reusable gameplay policy, presentation-only system, game/domain-specific behavior, adapter, helper, deprecated/legacy code, duplicate, or unknown.

### Gameplay Kit

Inspect the complete current public and internal surface of `packages/gameplay-kit/src/`, especially combat and damage systems, loot, power-ups/effect registries, difficulty and spawn directors, achievement systems, blueprints/interpreters/builders, mutators, pooling helpers, particle pools, and juice/hit-stop/VFX primitives. Establish which responsibility belongs in Core versus Gameplay Kit versus a game module. Verify package exports and dependency direction; do not move code between packages merely to make the taxonomy look tidy.

### Shared services and infrastructure

Discover and trace the current implementations and consumers of:
- Event communication: `EventBus`, immediate versus deferred delivery, event payload contracts, listener ownership and cleanup.
- Randomness: `RandomService`, world RNG streams, seed/state capture and restore, and separation of simulation-critical randomness from render-only randomness.
- Configuration: `ConfigService` and actual game-specific configuration patterns. Do not assume every game uses ConfigService or impose a schema framework without evidence.
- Assets: `AssetLoader`, provider interfaces, descriptor/source validation, queueing, failure behavior, caching and disposal.
- Memory/pooling: `ObjectPool`, `ComponentSetPool`, `PrefabPool`, `IPrefabPool`, reclaimable entities, reset hooks and exception safety.
- Mutators/modifiers: core and app/gameplay-kit registries/services, ownership, stacking, expiration and persistence.
- Spatial/camera/hierarchy infrastructure and any other cross-cutting service found in the current tree.

## Required per-system analysis

For each system/service/pool, record:

1. **Identity and status:** exact path, exported symbol, package, public/internal visibility, classification and whether it is used in production.
2. **Responsibility and ownership:** the single responsibility it owns; adjacent responsibilities it must not own; competing writers/readers and any duplicated implementation.
3. **Data contract:** components, resources, events, public types, invariants, nullable/optional states, serialization and snapshot behavior.
4. **Execution contract:** registration sites, schedule phase/order, prerequisites, cadence, frozen/pause behavior, rollback/resimulation behavior, and whether it runs on client/server/headless worlds.
5. **Lifecycle:** creation, initialization, repeated registration, restart, world replacement, disposal, listener cleanup, pool release/reacquisition, and failure/exception paths.
6. **Mutation safety:** structural ECS mutations and CommandBuffer usage; direct component/resource writes; deferred-event semantics; iteration invalidation and re-entrancy.
7. **Determinism:** all time sources, RNG sources, iteration/order assumptions, hidden mutable instance state, stable tie-breaking, snapshot/restore coverage, and replay/rollback safety.
8. **Performance:** allocations in hot paths, temporary arrays/objects/closures, query cost, component access patterns, pooling/reset costs, algorithmic complexity, and measured evidence. Separate measured bottlenecks from theoretical concerns.
9. **Consumers:** every production game, package, adapter, service, and test that constructs, registers, calls, listens to, or mutates its contract. Identify consumers that bypass the intended abstraction.
10. **Verification:** exact unit/integration/contract tests, architecture guards, benchmarks and CI commands; note missing cases and whether tests exercise real composition or only isolated mocks.

Every nontrivial finding must include a concrete source path and symbol, plus a test/guard or consumer reference where relevant. Include line ranges when available. Clearly label inference, uncertainty, and unverified claims.

## Cross-system contracts that must be checked

- **ECS ownership:** components remain data; systems own behavior. Store entity IDs rather than object references. Route structural changes through the canonical command-buffer mechanism required by the current World lifecycle. Verify deferred mutation semantics instead of assuming them.
- **Deterministic simulation:** simulation results depend only on canonical ECS state, fixed simulation delta and explicitly captured deterministic inputs/RNG state. No hidden wall-clock reads, `Math.random()`, frame-time dependencies, or mutable system-instance state in gameplay. Render-only variation must remain on the render RNG path and must not affect gameplay state.
- **Rollback and snapshots:** identify what is snapshotted, excluded, restored, or intentionally presentation-only. Verify behavior during resimulation and after restore; do not infer safety from a single `isReSimulating` check.
- **Presentation boundary:** visual feedback, VFX, audio, camera shake and hit-stop must have explicit ownership. In particular, distinguish temporal coordination/orchestration from visual representation and gameplay communication. Do not let collision/combat systems independently duplicate presentation behavior or bypass the canonical admission/policy path.
- **Lifecycle and registration:** a request/policy that relies on a system must verify that the required system is registered in the relevant world/composition. Check missing, duplicate and late registration, restart, disposal and world swaps.
- **Pooling:** reset every mutable field/component on acquire/release; preserve command-buffer ordering; prevent double reclaim and stale state; test same-tick release→acquire and initializer exceptions.
- **Spatial correctness:** distinguish world/local/screen/viewport units; verify camera/viewport ownership, bounds, margins, player exemptions, hierarchy propagation and collision/query semantics.
- **Cross-package boundaries:** Core stays platform-agnostic; Gameplay Kit depends on Core rather than app/game implementations; app and game modules consume shared contracts rather than introducing reverse dependencies.

## Required deliverables for a deep audit

Produce a report with:

1. **Executive map:** system/service taxonomy and package ownership.
2. **Complete inventory:** one row per discovered system/service/pool with path, classification, status, registration and test coverage.
3. **Ownership graph:** important producers → policies/services → state writers → consumers, including direct bypasses.
4. **Registration matrix:** each reusable system against each production composition that should use it; distinguish required, optional, not applicable and unknown with evidence.
5. **Contract matrix:** determinism, rollback, lifecycle, mutation safety, pooling, performance and platform boundaries.
6. **Duplication/overlap analysis:** equivalent behavior in Core, Gameplay Kit and game-local code; explain whether overlap is intentional, adapter-based, legacy or a defect.
7. **Evidence-backed findings:** severity, impact, exact source evidence, affected consumers and tests/guards.
8. **Coverage gaps:** missing integration tests, registration tests, determinism tests, exception-safety tests, benchmarks or static guards.
9. **Prioritized recommendations:** small, reversible units with dependencies, acceptance criteria and explicit out-of-scope work.
10. **Unknowns ledger:** unresolved questions and the exact evidence needed to resolve each one.

Use explicit statuses: `verified`, `partial`, `duplicate`, `legacy`, `registered-only`, `unused`, `blocked`, and `unknown`. Do not mark a system `verified` merely because its unit test passes.

## Evidence and quality rules

- Never fabricate source paths, line numbers, consumers, registrations, test results or performance numbers.
- Do not use DeepWiki diagrams as proof; syntax/rendering errors in generated Mermaid are documentation defects, not evidence about runtime architecture.
- Do not treat a symbol's existence, package export, or test fixture as proof of production use.
- Do not label an implementation a duplicate until behavior, lifecycle, state ownership and consumers have been compared.
- Do not introduce a new generic abstraction solely to reduce line count or satisfy a taxonomy.
- Do not make broad changes to multiple systems in one PR. Prefer one small, reversible unit, with tests and CI evidence, and wait for review before the next unit.
- Preserve public API compatibility. If a public contract must change, document producers, consumers, migration/deprecation strategy and regression coverage first.
- Never add `any`, unsafe casts, silent fallbacks, skipped tests or broad mocks to make the audit/fix pass.
- Report exact commands run and their outcomes. An unexecuted check is not a pass.

## Definition of done

The audit is complete only when the inventory covers the live source tree, registrations and production consumers have been traced, important state writers/bypasses are accounted for, tests and guards are mapped, uncertainties are explicit, and recommendations are prioritized. A polished diagram or a list of class names alone is not a completed audit.
