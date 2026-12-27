# ST-008: Type Safety Ratchet Baseline

> **Epic:** EP-001 (Core ECS & Determinism)
> **Status:** IN_PROGRESS
> **Type:** tech-debt
> **Estimate:** 1 day
> **Assignee:** tools-programmer
> **Reviewer:** technical-director
> **Sprint:** sprint-001-foundation
> **Created:** 2026-12-03

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | `GDD-CORE-01.8` (Type Safety) |
| **ADR Refs** | ADR-008 (Type Safety Ratchet) |
| **GDD Coverage** | All packages |
| **Epic** | EP-001 |

---

## Acceptance Criteria

| AC | Criterion | Verification |
|----|-----------|--------------|
| AC-01 | `typecast-inventory.ts` runs and outputs current metrics | Script executes |
| AC-02 | Baseline written to `etc/typecast-baseline.json` | File exists, valid JSON |
| AC-03 | `check:ratchet` fails if metrics exceed baseline | Test: artificially increase `any` count |
| AC-04 | Metrics tracked: `any` count, `@ts-ignore` count, `@ts-expect-error` count, implicit `any` errors | Inventory output includes all |
| AC-05 | `ratchet:update` updates baseline (requires intentional PR) | Script writes new baseline |
| AC-06 | CI: `check:ratchet` runs in `check:agent-guardrails` | `pnpm run check:agent-guardrails` includes it |

---

## Technical Specification

### File Structure
```
scripts/
  typecast-inventory.ts    # Scans codebase, outputs metrics
  typecast-ratchet.ts      # Compares to baseline, fails if worse
etc/
  typecast-baseline.json   # Committed baseline (tracked in git)
```

### typecast-inventory.ts
```typescript
// Uses ts-morph to analyze entire monorepo
import { Project } from 'ts-morph';

const project = new Project({ 
  tsConfigFilePath: 'tsconfig.json',
  skipAddingFilesFromTsConfig: true
});

// Add all source files
project.addSourceFilesAtPaths([
  'packages/**/src/**/*.ts',
  'packages/**/src/**/*.tsx',
  'src/**/*.ts',
  'src/**/*.tsx',
  'server/**/*.ts',
]);

interface TypeMetrics {
  anyCount: number;
  tsIgnoreCount: number;
  tsExpectErrorCount: number;
  implicitAnyErrors: number;
  unusedTypeParams: number;
  timestamp: string;
  gitCommit: string;
}

function analyze(): TypeMetrics {
  let anyCount = 0;
  let tsIgnoreCount = 0;
  let tsExpectErrorCount = 0;
  let implicitAnyErrors = 0;
  let unusedTypeParams = 0;
  
  for (const sourceFile of project.getSourceFiles()) {
    // Count `any` in type annotations
    const anyKeywords = sourceFile.getDescendantsOfKind(SyntaxKind.AnyKeyword);
    anyCount += anyKeywords.length;
    
    // Count @ts-ignore comments
    const tsIgnores = sourceFile.getFullText().match(/@ts-ignore/g)?.length || 0;
    tsIgnoreCount += tsIgnores;
    
    // Count @ts-expect-error comments
    const tsExpectErrors = sourceFile.getFullText().match(/@ts-expect-error/g)?.length || 0;
    tsExpectErrorCount += tsExpectErrors;
  }
  
  // Run tsc --noEmit for implicitAny and unusedTypeParams
  const { implicitAnyErrors, unusedTypeParams } = runTscCheck();
  
  return {
    anyCount,
    tsIgnoreCount,
    tsExpectErrorCount,
    implicitAnyErrors,
    unusedTypeParams,
    timestamp: new Date().toISOString(),
    gitCommit: getGitCommitHash(),
  };
}
```

### typecast-ratchet.ts
```typescript
import { readFileSync, writeFileSync } from 'fs';
import { analyze } from './typecast-inventory';

const BASELINE_PATH = 'etc/typecast-baseline.json';

interface Baseline extends TypeMetrics {
  // Baseline is the CEILING — current must be <= baseline
}

function checkRatchet(update = false): boolean {
  const current = analyze();
  const baseline = JSON.parse(readFileSync(BASELINE_PATH, 'utf-8')) as Baseline;
  
  const violations: string[] = [];
  
  if (current.anyCount > baseline.anyCount) {
    violations.push(`any count: ${current.anyCount} > ${baseline.anyCount} (+${current.anyCount - baseline.anyCount})`);
  }
  if (current.tsIgnoreCount > baseline.tsIgnoreCount) {
    violations.push(`@ts-ignore count: ${current.tsIgnoreCount} > ${baseline.tsIgnoreCount}`);
  }
  if (current.tsExpectErrorCount > baseline.tsExpectErrorCount) {
    violations.push(`@ts-expect-error count: ${current.tsExpectErrorCount} > ${baseline.tsExpectErrorCount}`);
  }
  if (current.implicitAnyErrors > baseline.implicitAnyErrors) {
    violations.push(`implicit any errors: ${current.implicitAnyErrors} > ${baseline.implicitAnyErrors}`);
  }
  if (current.unusedTypeParams > baseline.unusedTypeParams) {
    violations.push(`unused type params: ${current.unusedTypeParams} > ${baseline.unusedTypeParams}`);
  }
  
  if (violations.length > 0) {
    console.error('❌ TYPE RATCHET VIOLATIONS:');
    violations.forEach(v => console.error(`  - ${v}`));
    if (update) {
      writeFileSync(BASELINE_PATH, JSON.stringify(current, null, 2));
      console.log('✅ Baseline updated (intentional relaxation)');
      return true;
    }
    return false;
  }
  
  console.log('✅ Type ratchet passed');
  if (update) {
    writeFileSync(BASELINE_PATH, JSON.stringify(current, null, 2));
    console.log('✅ Baseline updated (improvement)');
  }
  return true;
}

// CLI
const update = process.argv.includes('--update');
process.exit(checkRatchet(update) ? 0 : 1);
```

### Baseline Format (`etc/typecast-baseline.json`)
```json
{
  "anyCount": 42,
  "tsIgnoreCount": 3,
  "tsExpectErrorCount": 7,
  "implicitAnyErrors": 0,
  "unusedTypeParams": 0,
  "timestamp": "2026-12-03T15:30:00.000Z",
  "gitCommit": "abc1234"
}
```

---

## Test Evidence Path
`production/qa/evidence/ST-008/`

| Test File | Coverage |
|-----------|----------|
| `typecast-ratchet.test.ts` | Baseline pass, violation detection, update mode |

---

## Definition of Done

- [ ] `typecast-inventory.ts` and `typecast-ratchet.ts` implemented
- [ ] Baseline captured: `pnpm run ratchet:update` (initial)
- [ ] `pnpm run check:ratchet` passes (zero violations)
- [ ] `pnpm run check:agent-guardrails` includes ratchet check
- [ ] Documentation: `docs/engine-reference/arcadekernel-core.md` includes ratchet rules
- [ ] Code review: `/code-review` PASS

---

## Dependencies

| Requires | Story |
|----------|-------|
| Monorepo structure | ST-001 (ECS Core) |

---

## Notes

> **Ratchet only tightens** — `check:ratchet` fails if metrics worsen. `ratchet:update` (with `--update` flag) allows intentional relaxation but requires PR review.
>
> **Initial baseline** — Capture current state, then gradually reduce over sprints. Goal: `anyCount = 0`, `tsIgnoreCount = 0`.
>
> **@ts-expect-error** — Preferred over `@ts-ignore` — includes reason and fails if error disappears.
>
> **Per-package baselines** — Future: split baseline per package for granular tracking.