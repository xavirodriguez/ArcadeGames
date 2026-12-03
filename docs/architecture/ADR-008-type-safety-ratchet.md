# ADR-008: Type Safety Ratchet

## Status
Accepted

## Date
2026-12-03

## Context
TypeScript `any` and loose types creep in over time, undermining:
- Refactoring safety
- Determinism guarantees (ADR-001)
- Cross-renderer parity (ADR-002)
- Network serialization correctness

## Decision
**Ratchet mechanism** that only tightens, never loosens:

### Metrics Tracked
| Metric | Tool | Threshold |
|--------|------|-----------|
| `any` count | `typecast-inventory.ts` | Ratchet: current count = ceiling |
| `unknown` vs `any` ratio | `typecast-inventory.ts` | Must improve |
| Implicit `any` (noImplicitAny) | `tsc --noEmit` | Zero (enforced) |
| Unused type parameters | `tsc --noEmit` | Zero (enforced) |
| `@ts-ignore` / `@ts-expect-error` | `typecast-inventory.ts` | Ratchet: current count = ceiling |

### Ratchet Script (`scripts/typecast-ratchet.ts`)
```typescript
// Reads current inventory, compares to baseline
// FAILS if current > baseline
// PASSES if current <= baseline
// UPDATE MODE: writes new baseline (current)
```

### CI Commands
```bash
# Check (fails if worse than baseline)
pnpm run check:ratchet

# Update baseline (intentional relaxation — requires PR)
pnpm run ratchet:update

# Inventory report (human readable)
pnpm run type-debt:inventory
```

### Baseline Storage
- `etc/typecast-baseline.json` — committed, tracked
- Format: `{ "anyCount": 42, "tsIgnoreCount": 3, "timestamp": "..." }`

### Enforcement Rules
1. **No new `any`** — must use `unknown`, generics, or proper types
2. **No new `@ts-ignore`** — fix the type, or use `@ts-expect-error` with ticket ref
3. **Generics over `any`** — `Array<Entity>` not `Array<any>`
4. **Branded types for IDs** — `type EntityId = string & { __brand: 'EntityId' }`

## Consequences

### Positive
- Type safety monotonically improves
- Prevents "temporary" `any` becoming permanent
- Quantifiable metric for code health
- CI gate prevents regression

### Negative
- Initial baseline may be high (legacy code)
- Requires discipline to fix properly vs. ratchet update
- Some third-party interop needs `@ts-expect-error`
- False sense of security if baseline not tightened regularly

## Implementation References
- `scripts/typecast-ratchet.ts`
- `scripts/typecast-inventory.ts`
- `etc/typecast-baseline.json`
- `tsconfig.json` (strict flags)

## Related ADRs
- ADR-007: Module Boundaries (complementary)
- ADR-001: Determinism (types ensure correct serialization)
