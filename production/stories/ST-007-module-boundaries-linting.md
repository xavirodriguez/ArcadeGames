# ST-007: Module Boundaries Linting Setup

> **Epic:** EP-001 (Core ECS & Determinism)
> **Status:** DONE
> **Type:** tech-debt
> **Estimate:** 2 days
> **Assignee:** tools-programmer
> **Reviewer:** technical-director
> **Sprint:** sprint-001-foundation
> **Created:** 2026-12-03

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | `GDD-CORE-01.7` (Architectural Boundaries) |
| **ADR Refs** | ADR-007 (Module Boundaries & Linting) |
| **GDD Coverage** | All packages |
| **Epic** | EP-001 |

---

## Acceptance Criteria

| AC | Criterion | Verification |
|----|-----------|--------------|
| AC-01 | `check:core-boundaries` passes — core imports zero @arcadekernel packages | Script exits 0 |
| AC-02 | `check:gameplay-kit-boundaries` passes — gameplay-kit imports only core | Script exits 0 |
| AC-03 | `check:network-boundaries` passes — network imports only core | Script exits 0 |
| AC-04 | `check:input-contract` passes — game systems use InputFrame resource | Script exits 0 |
| AC-05 | Forbidden imports detected: react, expo, colyseus, skia in core | Test: negative cases fail |
| AC-06 | Barrel exports enforced — no deep imports (`core/src/ecs/World`) | Test: deep import fails |
| AC-07 | CI integration: `check:agent-guardrails` runs all boundary checks | `pnpm run check:agent-guardrails` |

---

## Technical Specification

### File Structure (`scripts/`)
```
check-core-boundaries.ts
check-gameplay-kit-boundaries.ts
check-network-boundaries.ts
check-input-contract.ts
boundary-utils.ts          # Shared: ts-morph project, forbidden patterns
index.ts
```

### Dependency Graph (Enforced)
```
@arcadekernel/core                    ← NO @arcadekernel deps
    ↑
@arcadekernel/gameplay-kit            ← ONLY core
    ↑
@arcadekernel/network                 ← ONLY core
    ↑
@arcadekernel/network-colyseus        ← ONLY core + network

@arcadekernel/renderer-canvas         ← IMPLEMENTS core/IRenderer
@arcadekernel/renderer-skia           ← IMPLEMENTS core/IRenderer
@arcadekernel/react-native            ← CONSUMES core + renderers
@arcadekernel/arcade-sound-kit        ← STANDALONE (core/audio only)

Root (asteroides)                   ← CONSUMES ALL
Server                              ← CONSUMES core + network + gameplay-kit ONLY
```

### check-core-boundaries.ts
```typescript
// Uses ts-morph to analyze imports
import { Project, SourceFile } from 'ts-morph';

const project = new Project({ tsConfigFilePath: 'packages/core/tsconfig.json' });

const FORBIDDEN_PACKAGES = [
  '@arcadekernel/gameplay-kit',
  '@arcadekernel/network',
  '@arcadekernel/network-colyseus',
  '@arcadekernel/renderer-canvas',
  '@arcadekernel/renderer-skia',
  '@arcadekernel/react-native',
  '@arcadekernel/arcade-sound-kit',
  'react',
  'react-native',
  'expo',
  '@colyseus',
  '@shopify/react-native-skia',
];

const FORBIDDEN_DEEP_IMPORTS = [
  'packages/core/src/',  // Must use barrel: @arcadekernel/core
];

function checkFile(file: SourceFile) {
  for (const imp of file.getImportDeclarations()) {
    const specifier = imp.getModuleSpecifierValue();
    
    // Check forbidden packages
    for (const forbidden of FORBIDDEN_PACKAGES) {
      if (specifier.startsWith(forbidden)) {
        reportError(file, imp, `Forbidden import: ${forbidden}`);
      }
    }
    
    // Check deep imports
    for (const forbidden of FORBIDDEN_DEEP_IMPORTS) {
      if (specifier.includes(forbidden)) {
        reportError(file, imp, `Deep import forbidden: use @arcadekernel/core barrel`);
      }
    }
  }
}

// Also check: no side-effect imports, no re-exports of forbidden
```

### check-input-contract.ts
```typescript
// Validates game input systems consume InputFrame resource
const REQUIRED_PATTERN = /world\.getResource<InputFrame>\('InputFrame'\)/;
const FORBIDDEN_PATTERNS = [
  /addEventListener\(['"]keydown/,     // Raw DOM events
  /onKeyDown/,                         // React synthetic events
  /useKeyboard/,                       // Raw keyboard hooks
  /Gamepad\.getGamepads/,              // Raw gamepad API
];

// Scan all game systems (src/games/**/*.ts)
```

---

## Test Evidence Path
`production/qa/evidence/ST-007/`

| Test File | Coverage |
|-----------|----------|
| `check-core-boundaries.test.ts` | Positive/negative cases for core |
| `check-gameplay-kit-boundaries.test.ts` | Gameplay-kit → core only |
| `check-network-boundaries.test.ts` | Network → core only |
| `check-input-contract.test.ts` | Game systems use InputFrame |

---

## Definition of Done

- [ ] All 4 check scripts implemented in `scripts/`
- [ ] All 4 test files pass
- [ ] `pnpm run check:agent-guardrails` includes all boundary checks
- [ ] CI: boundary checks run on every PR
- [ ] Documentation: `docs/engine-reference/arcadekernel-core.md` includes boundary rules
- [ ] Code review: `/code-review` PASS

---

## Dependencies

| Requires | Story |
|----------|-------|
| Package structure established | ST-001 (ECS Core) |

---

## Notes

> **ts-morph** used for static analysis — fast, accurate, no runtime.
>
> **Barrel exports** — Each package must have `index.ts` re-exporting public API. Deep imports (`packages/core/src/ecs/World`) forbidden.
>
> **Server check** — Separate script validates server imports only `core`, `network`, `gameplay-kit` (no UI packages).
>
> **False positives** — If legitimate need arises (e.g., core needs a utility from gameplay-kit), create ADR and update boundaries — never bypass with `// @ts-ignore`.