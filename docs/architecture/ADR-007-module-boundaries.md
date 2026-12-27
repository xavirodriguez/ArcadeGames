# ADR-007: Module Boundaries & Linting

## Status
Accepted

## Date
2026-12-03

## Context
Monorepo with 8 packages + root app + server needs:
- Strict dependency direction (no cycles)
- Package isolation (no leaking internals)
- Architectural layer enforcement
- Automated verification in CI

## Decision
**Custom boundary linters** per package + Turborepo pipeline:

### Dependency Graph (Allowed Directions)
```
@arcadekernel/core
    ↑
@arcadekernel/gameplay-kit
    ↑
@arcadekernel/network
    ↑
@arcadekernel/network-colyseus

@arcadekernel/renderer-canvas  ← implements core/IRenderer
@arcadekernel/renderer-skia    ← implements core/IRenderer
@arcadekernel/react-native     ← consumes core, renderers
@arcadekernel/arcade-sound-kit ← standalone (core/audio only)

Root (asteroides) → consumes ALL
Server → consumes core, network, gameplay-kit, games ONLY (ver ADR-015)
```

### Enforcement Scripts
```bash
# Each package has dedicated checker
pnpm run check:core-boundaries
pnpm run check:gameplay-kit-boundaries
pnpm run check:network-boundaries
pnpm run check:input-contract
```

### Implementation Pattern
Each checker uses `ts-morph` to analyze:
1. **Import graph** — only allowed package imports
2. **Export surface** — only declared public APIs exported
3. **Forbidden patterns** — e.g., `import * from '@arcadekernel/core/src/ecs/World'` (must use barrel)

### Example: Core Boundaries (`scripts/check-core-boundaries.sh`)
```bash
#!/bin/bash
# Core must not import from ANY other @arcadekernel package
# Core must not import: react, react-native, expo, colyseus, skia
```

### CI Integration
```json
"check:agent-guardrails": "check:core-boundaries && check:gameplay-kit-boundaries && check:network-boundaries && check:input-contract && check:ratchet && check:duplication && check:color-literals && check:game-patterns && story:lint"
```

## Consequences

### Positive
- Architectural decay prevented automatically
- Clear package responsibilities
- Safe refactoring (internal changes don't break consumers)
- New contributors guided by errors

### Negative
- Maintenance burden (update checkers when structure changes)
- False positives during restructuring
- Cannot use "convenience" imports across layers
- Build scripts add CI time

## Implementation References
- `scripts/check-core-boundaries.sh`
- `scripts/check-gameplay-kit-boundaries.sh`
- `scripts/check-network-boundaries.sh`
- `scripts/check-input-contract.ts`
- `turbo.json` (pipeline dependencies)

## Related ADRs
- ADR-001: ECS in core (boundary root)
- ADR-002: Renderers implement core interface
- ADR-008: Type Safety Ratchet (complementary)
