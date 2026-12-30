# ADR-025: Architecture Governance & Repository Organization Initiative

## Status
Accepted

## Date
2026-12-25

## Context

The monorepo (`packages/*` + root Expo app `asteroides` + `server`) has grown to
~9 packages, ~18 games, and hundreds of files under `src/games/shared` (344
files). Existing ADRs (ADR-007 module boundaries, ADR-015 games simulation
package) establish intent, but the repository still exhibits:

- Coexistence of `packages/games` (partial migration: asteroids, geometrywars,
  space-invaders) and `src/games` (18 games + 344 shared files).
- No single source of truth for module ownership, allowed/forbidden dependencies,
  or migration status of each game.
- No `architecture:check` / `structure:check` / `generated:check` / `docs:check`
  scripts (only per-package boundary scripts + `docs:check`).
- Documentation fragmented across `docs/`, `docs/architecture/`, `docs/agents/`,
  `docs/specs/`, `production/`, with ADR numbering collisions
  (`docs/architecture/ADR-001..024` vs `docs/specs/adr-001..011`).
- No module contract template declaring ownership, public API, allowed/forbidden
  deps, internal structure, tests, generated files.

An architectural evaluation ("Evaluación arquitectónica de la propuesta") was
produced and reviewed by the Technical Director. This ADR ratifies the adopted
decisions and the phased implementation plan.

## Decision

Adopt **Architecture Governance & Repository Organization** as a multi-phase
initiative with the following principles:

### 1. Location ≠ ownership
Keep both `packages/games` and `src/games` initially, but establish precise
layer ownership:

| Layer | Owner | Responsibility |
|---|---|---|
| Engine | `packages/core` | ECS, runtime, simulation primitives, snapshots |
| Shared gameplay | `packages/gameplay-kit` | Reusable mechanics only |
| Game domain | `packages/games` | Rules, components, systems, simulation per game |
| Renderers | `packages/renderer-*` | Generic rendering infrastructure |
| App composition | `src/app` + app modules | Composition, navigation, lifecycle, platform integration |
| Game presentation | app presentation modules | HUD, themes, visual adapters per game |

`packages/games` is the target owner of game domain, migrated gradually
(one game per PR), per ADR-015. `src/app` routes act as composition points
only — no ECS mechanics, no business rules.

### 2. No uniform game structure template
Each game's internal structure reflects its capabilities/subsystems, not a
forced `components/systems/entities/factories/config/levels/story/economy/mods/types`
tree. Common conventions define boundaries and contracts, not folder replication.
A Pong must not adopt an Asteroids-shaped tree.

### 3. Shared-code policy (5 conditions, not "2 consumers")
A module becomes shared only when ALL of:
1. Responsibility — independent capability, not a bag of utilities.
2. Common semantics — consumers need the same behavior.
3. Independence — no dependency on a game's private implementation.
4. Direction — respects architectural layering.
5. Contract — explicit public API + own tests.

Plus: game-specific code is never lifted to a shared module merely because
another game could reuse part of it.

### 4. Dependency graph (unidirectional, explicit)
```
core (foundation, depends on nothing)
  ↑
gameplay-kit (depends on core)
  ↑
games (depends on core, gameplay-kit)
  ↑
network / network-colyseus (depends on core, and games where justified)
  ↑
renderer-2d (depends on core)
  ↑
renderer-canvas / renderer-skia (depends on core, renderer-2d)
  ↑
react-native (depends on core, renderers)
  ↑
applications (src) (depends on everything above — composition only)
  ↑
server (depends on core, network, gameplay-kit, games — never presentation)
```
`core` must not know about games, apps, concrete renderers, or servers.
Games must not depend on the application. Renderers must not import games.

### 5. Public API via explicit exports (no universal barrel)
Use subpath exports in `package.json` `exports`:
```ts
import { World } from '@arcadekernel/core/ecs';
import { SnapshotManager } from '@arcadekernel/core/snapshots';
```
Avoid a single mega-barrel that re-exports everything.

### 6. Module contract template
Every package and autonomous subsystem declares: ownership, responsibility,
public API, allowed dependencies, forbidden dependencies, internal structure,
tests, generated files, runtime contracts, determinism constraints (where
applicable), resource/lifecycle policy, API compatibility policy.

### 7. Documentation hierarchy
- `AGENTS.md` = canonical operating contract.
- `CLAUDE.md` = minimal adapter pointing to AGENTS.md.
- `docs/architecture/README.md` = architectural index (discovery entry point).
- ADRs = authority on architectural decisions.
- Nested `AGENTS.md` allowed in complex modules.
- YAML frontmatter (`type`, `status`, `owner`, ...) required only for ADRs,
  architectural specs, and normative docs — not all Markdown.

### 8. Generated files policy
| Category | Policy |
|---|---|
| Source | Manually maintained |
| Generated assets | Never edit manually |
| Generated API baseline (`etc/*.api.md`) | Version when part of contractual review |
| Generated docs | Publish or version as needed |
| Build artifacts (`dist`) | Not versioned by default |
| Temp artifacts / caches | Not versioned |

Provide `assets:generate` and `assets:check` (reproducibility) for all generators.

### 9. Tests convention
- Unit tests: colocated with module (`Foo.test.ts` next to `Foo.ts`).
- Integration: `packages/<pkg>/tests/integration`.
- Package contracts: `packages/<pkg>/tests/contracts`.
- Monorepo architecture: `tests/architecture`.
- Cross-package contracts: `tests/cross-package-contracts`.
- App E2E: `e2e/applications`; game E2E: `e2e/games`.
- Performance: inside owning package.

No mass migration; apply to new/modified modules first.

### 10. Agent progressive context (4 levels)
| Level | Info | When consulted |
|---|---|---|
| L0 | `AGENTS.md` | Always |
| L1 | Architectural map | Before deciding where to implement |
| L2 | Package README + contract | When working inside a module |
| L3 | ADR, tests, guides | When change affects those contracts |

Plus a `docs/architecture/capability-map.md` index (capability → owner → contracts).

### 11. CI validation (4 controls, not 5)
- `architecture:check` — forbidden deps, cycles, internal imports, undeclared
  package access, layer violations (real import graph, not text patterns).
- `structure:check` — new module location, reserved dirs, entry points,
  generated files in authorized locations.
- `generated:check` — generator output, staleness, generation headers,
  reproducibility of versioned artifacts.
- `docs:check` — internal links, normative docs without index, references to
  nonexistent modules, ADR `supersedes` correctness, paths to removed files.

Plus `CODEOWNERS` for packages/critical areas. No automatic `ownership:check`
deciding where code belongs (requires human judgment).

### 12. Ratchet + documented exceptions
Adopt the ratchet pattern: inventory existing violations → approved baseline →
block new violations → reduce debt per module → remove exceptions.

Every architectural exception MUST have: owner, justification, review/expiry date.
No permanent exceptions without a documented decision. Old violations in a
modified file do not excuse new violations.

### 13. Centralized architectural manifest
Single `module-boundaries.yaml` declaring ONLY rules not already represented
elsewhere (package.json, pnpm-workspace, tsconfig, CI). It must NOT duplicate
names, paths, deps, or exports already declared by those systems. It drives
generated module maps, dependency docs, game/migration status, exception reports,
and agent context. CI verifies declared paths exist and allowed deps match real
imports.

### 14. No premature migration to `apps/`
Keep current app structure until independent build/distribution justifies it.
If adopted later, prefer per-game apps (`apps/asteroids`, `apps/platformer`, ...)
over a universal `apps/arcade`.

### 15. Complexity budget
Before extracting any capability, answer: independent responsibility? common
consumer needs? independent lifecycle? stable API boundary? maintenance cost of
independence < cost of integration? Avoid micropackages.

## Implementation Plan

### P0 — Discover and document real architecture (FIRST)
1. Inventory all packages/modules.
2. Build real dependency graph.
3. Identify cycles and forbidden deps.
4. Analyze imports between `src/games` and `packages/games`.
5. Identify real duplications (not name collisions).
6. Classify the 344 files in `src/games/shared` by responsibility/consumer.
7. Identify generated/versioned/temporary artifacts.
8. Cross-check current locations against active ADRs.

Deliverables:
```
docs/architecture/system-overview.md
docs/architecture/module-map.md
docs/architecture/dependency-rules.md
docs/architecture/current-state-inventory.md
docs/architecture/module-boundaries.yaml
docs/architecture/capability-map.md
```
Acceptance: every relevant module has owner, responsibility, and dependency
classification.

### P1 — Establish architectural contracts
1. Define package responsibilities.
2. Establish allowed/forbidden dependencies.
3. Define game organization contract.
4. Define shared-module policy.
5. Define public API / exports rules.
6. Update `AGENTS.md`.
7. Add nested `AGENTS.md` for complex packages.

Deliverable: approved architectural contract.
Acceptance: a developer/agent can determine where to implement a feature without
interpreting the whole repo.

### P2 — Enforce in CI
Implement `architecture:check`, `structure:check`, `generated:check`,
`docs:check`. Register existing debt as baseline; block new violations.
Acceptance: a change introducing a forbidden dependency or breaking a boundary
fails CI.

### P3 — Normalize games progressively
Pilots: asteroids, platformer, racing (not simultaneously). Per game: identify
ownership, separate domain/presentation where applicable, remove verified
duplications, define public entrypoints, document deps, add contract tests,
update architectural map.

### P4 — Reduce structural debt
Decompose `shared`, reorganize legacy docs, normalize tests, clean temp
artifacts, review public exports, evaluate app separation, remove resolved
exceptions.

## Consequences

### Positive
- Single source of truth for ownership and dependencies.
- Agent discoverability improved (progressive context + capability map).
- CI prevents architectural regression instead of documenting it.
- Gradual migration avoids a risky big-bang reorganization.
- Aligns with and extends ADR-007 and ADR-015.

### Negative
- Up-front discovery work before any structural change.
- New governance artifacts to maintain.
- Risk of over-engineering if complexity budget is ignored.

### Risks
- Discovery (P0) may reveal the proposed target graph is infeasible; if so,
  revise before P1.
- Ratchet baseline could be used to justify new violations in touched files;
  mitigated by "no new violations in modified files" rule.
- ADR numbering collision (`docs/architecture` vs `docs/specs`) must be resolved
  during P0 to avoid further drift.

## Validation Criteria
- P0 deliverables exist and are internally consistent.
- `architecture:check` (once implemented) reports only baselined violations.
- No new game/package added without a module contract.
- `AGENTS.md` and nested module instructions updated.

## Related Decisions
- ADR-007: Module Boundaries & Linting (extended).
- ADR-015: Games Simulation Package (extended; migration remains gradual).
- ADR-023: Campaign20 simulation port (must respect new game contract).
- ADR-024: Gameplay-kit pure helpers (must respect shared-module policy).

## Supersedes
None. This ADR governs the governance initiative itself; it does not supersede
existing boundary ADRs.
