# ADR-009: Code Duplication Ratchet (jscpd)

## Status
Accepted

## Date
2026-12-03

## Context
Copy-paste duplication in:
- Game-specific systems (similar movement, collision, input)
- Renderer drawers (Canvas vs Skia parity)
- Test utilities
- Configuration objects

Leads to:
- Bug fixes applied in one place but not clones
- Inconsistent behavior across games/renderers
- Maintenance burden

## Decision
**jscpd-based ratchet** with threshold enforcement:

### Tool Configuration (`.jscpd.json`)
```json
{
  "minLines": 10,
  "minTokens": 70,
  "threshold": 0,           // Start at 0% — ratchet will set baseline
  "reporters": ["json", "html"],
  "output": "reports/jscpd",
  "format": "typescript",
  "exclude": ["**/node_modules/**", "**/dist/**", "**/*.d.ts", "**/__snapshots__/**"]
}
```

### Ratchet Script (`scripts/duplication-ratchet.ts`)
```typescript
// Runs jscpd, extracts clone count / duplicated lines
// Compares to baseline (etc/duplication-baseline.json)
// FAILS if current > baseline
// UPDATE MODE: writes new baseline
```

### CI Commands
```bash
# Check (fails if duplication increased)
pnpm run check:duplication

# Update baseline (after legitimate refactoring)
pnpm run duplication:update-baseline

# Full report (HTML)
pnpm run jscpd
```

### Baseline
- `etc/duplication-baseline.json` — `{ "clones": 47, "duplicatedLines": 1234, "percentage": 2.3 }`

### Refactoring Strategy (when duplication detected)
1. **Extract Function** — common logic to shared utility
2. **Parameterize** — single function with config object
3. **Base Class / Mixin** — for renderer parity (Canvas/Skia drawers)
4. **Generic System** — in `@arcadekernel/gameplay-kit` or `core`
5. **Module** — new shared package if cross-cutting

### Allowed Duplication
- Test fixtures (explicit data)
- Generated code (manifests, schemas)
- Platform-specific entry points (minimal)

## Consequences

### Positive
- Quantifiable duplication metric
- Forces reuse via core/gameplay-kit systems
- Renderer parity enforced (same draw logic)
- CI prevents copy-paste regression

### Negative
- Initial baseline may be high
- Some patterns legitimately similar but not abstractable
- jscpd false positives (similar but semantically different)
- Refactoring time vs. feature velocity tradeoff

## Implementation References
- `.jscpd.json`
- `scripts/duplication-ratchet.ts`
- `scripts/detect-duplicates.ts`
- `etc/duplication-baseline.json`
- `reports/jscpd/` (HTML report)

## Related ADRs
- ADR-007: Module Boundaries (shared code location)
- ADR-002: Dual Renderer (drawer parity)
