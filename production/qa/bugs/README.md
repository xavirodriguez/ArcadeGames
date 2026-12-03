# Bug Reports

> Created by `/bug-report` skill, managed by `/bug-triage`

## Structure
```
production/qa/bugs/
├── BUG-001-memory-leak-renderer.md
├── BUG-002-desync-multiplayer.md
├── ...
└── triage-YYYY-MM-DD.md (output of /bug-triage)
```

## Bug Template
- **Severity**: `CRITICAL` | `HIGH` | `MEDIUM` | `LOW`
- **Priority**: `P0` (block release) | `P1` (next sprint) | `P2` (backlog) | `P3` (wontfix)
- **Repro Steps**: Minimal deterministic sequence
- **Expected vs Actual**: Clear delta
- **Root Cause**: Analysis (filled during triage)
- **Fix Commit**: Link when resolved
- **Regression Test**: Path to test added
