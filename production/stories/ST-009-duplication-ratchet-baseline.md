# ST-009: Duplication Ratchet Baseline (jscpd)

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
| **TR-ID** | `GDD-CORE-01.9` (Code Duplication) |
| **ADR Refs** | ADR-009 (Duplication Ratchet) |
| **GDD Coverage** | All packages |
| **Epic** | EP-001 |

---

## Acceptance Criteria

| AC | Criterion | Verification |
|----|-----------|--------------|
| AC-01 | `duplication-ratchet.ts` runs jscpd, extracts metrics | Script executes |
| AC-02 | Baseline written to `etc/duplication-baseline.json` | File exists, valid JSON |
| AC-03 | `check:duplication` fails if metrics exceed baseline | Test: add duplicate code |
| AC-04 | Metrics tracked: clone count, duplicated lines, percentage | Inventory output includes all |
| AC-05 | `duplication:update-baseline` updates baseline (intentional PR) | Script writes new baseline |
| AC-06 | CI: `check:duplication` runs in `check:agent-guardrails` | `pnpm run check:agent-guardrails` includes it |
| AC-07 | HTML report generated at `reports/jscpd/` for review | `pnpm run jscpd` produces report |

---

## Technical Specification

### File Structure
```
scripts/
  duplication-ratchet.ts     # Runs jscpd, compares to baseline
  detect-duplicates.ts       # Wrapper for jscpd CLI
etc/
  duplication-baseline.json  # Committed baseline
.jscpd.json                  # jscpd config (already exists)
reports/jscpd/               # HTML + JSON reports (gitignored)
```

### .jscpd.json (Existing Config)
```json
{
  "minLines": 10,
  "minTokens": 70,
  "threshold": 0,
  "reporters": ["json", "html"],
  "output": "reports/jscpd",
  "format": "typescript",
  "exclude": [
    "**/node_modules/**",
    "**/dist/**",
    "**/*.d.ts",
    "**/__snapshots__/**",
    "**/*.test.ts",
    "**/*.test.tsx",
    "**/*.spec.ts",
    "**/*.spec.tsx"
  ]
}
```

### duplication-ratchet.ts
```typescript
import { execSync } from 'child_process';
import { readFileSync, writeFileSync } from 'fs';

const BASELINE_PATH = 'etc/duplication-baseline.json';
const JSCPD_OUTPUT = 'reports/jscpd/jscpd-report.json';

interface DuplicationMetrics {
  clones: number;
  duplicatedLines: number;
  duplicatedTokens: number;
  files: number;
  percentage: number;
  timestamp: string;
  gitCommit: string;
}

function runJscpd(): DuplicationMetrics {
  // Run jscpd with JSON output
  execSync('pnpm exec jscpd --reporters json --output reports/jscpd', { stdio: 'pipe' });
  
  const report = JSON.parse(readFileSync(JSCPD_OUTPUT, 'utf-8'));
  
  return {
    clones: report.statistics.clones,
    duplicatedLines: report.statistics.duplicatedLines,
    duplicatedTokens: report.statistics.duplicatedTokens,
    files: report.statistics.files,
    percentage: report.statistics.percentage,
    timestamp: new Date().toISOString(),
    gitCommit: getGitCommitHash(),
  };
}

function checkRatchet(update = false): boolean {
  const current = runJscpd();
  const baseline = JSON.parse(readFileSync(BASELINE_PATH, 'utf-8')) as DuplicationMetrics;
  
  const violations: string[] = [];
  
  if (current.clones > baseline.clones) {
    violations.push(`Clones: ${current.clones} > ${baseline.clones} (+${current.clones - baseline.clones})`);
  }
  if (current.duplicatedLines > baseline.duplicatedLines) {
    violations.push(`Duplicated lines: ${current.duplicatedLines} > ${baseline.duplicatedLines}`);
  }
  if (current.percentage > baseline.percentage + 0.1) { // 0.1% tolerance
    violations.push(`Percentage: ${current.percentage.toFixed(2)}% > ${baseline.percentage.toFixed(2)}%`);
  }
  
  if (violations.length > 0) {
    console.error('❌ DUPLICATION RATCHET VIOLATIONS:');
    violations.forEach(v => console.error(`  - ${v}`));
    if (update) {
      writeFileSync(BASELINE_PATH, JSON.stringify(current, null, 2));
      console.log('✅ Baseline updated (intentional relaxation)');
      return true;
    }
    return false;
  }
  
  console.log('✅ Duplication ratchet passed');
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

### Baseline Format (`etc/duplication-baseline.json`)
```json
{
  "clones": 47,
  "duplicatedLines": 1234,
  "duplicatedTokens": 89012,
  "files": 234,
  "percentage": 2.3,
  "timestamp": "2026-12-03T15:30:00.000Z",
  "gitCommit": "abc1234"
}
```

### Refactoring Strategies (When Violation Detected)
| Strategy | When | Example |
|----------|------|---------|
| **Extract Function** | Same logic, different params | `calculateDamage()` used in 3 systems |
| **Parameterize** | Same structure, config differs | `createEnemy(config)` vs 3 separate creators |
| **Base Class / Mixin** | Renderer parity (Canvas/Skia) | `BaseSpriteDrawer` + `CanvasSpriteDrawer` / `SkiaSpriteDrawer` |
| **Generic System** | Cross-game pattern | `MovementSystem` in gameplay-kit |
| **Shared Module** | Cross-cutting concern | `InputSerializer` in `@arcadekernel/network` |

---

## Test Evidence Path
`production/qa/evidence/ST-009/`

| Test File | Coverage |
|-----------|----------|
| `duplication-ratchet.test.ts` | Baseline pass, violation detection, update mode |

---

## Definition of Done

- [ ] `duplication-ratchet.ts` implemented
- [ ] Baseline captured: `pnpm run duplication:update-baseline` (initial)
- [ ] `pnpm run check:duplication` passes (zero violations)
- [ ] `pnpm run check:agent-guardrails` includes duplication check
- [ ] `pnpm run jscpd` generates HTML report at `reports/jscpd/`
- [ ] Documentation: `docs/engine-reference/arcadekernel-core.md` includes duplication rules
- [ ] Code review: `/code-review` PASS

---

## Dependencies

| Requires | Story |
|----------|-------|
| Monorepo structure, .jscpd.json | ST-001 (ECS Core) |

---

## Notes

> **Ratchet only tightens** — Same philosophy as type ratchet. `check:duplication` fails if duplication increases. `duplication:update-baseline` allows intentional relaxation with PR review.
>
> **jscpd config** — `minLines: 10`, `minTokens: 70` catches meaningful clones. Excludes tests, snapshots, generated code.
>
> **HTML report** — `reports/jscpd/index.html` shows side-by-side clone comparison. Useful for refactoring decisions.
>
> **Renderer parity** — Biggest duplication source: Canvas vs Skia drawers. ADR-002 mandates shared logic, platform-specific only in draw calls.
>
> **Per-package baselines** — Future: split for granular tracking (core vs games vs renderers).