# CI affected-target selection (F2)

This module is an observation-ready classifier. It does not change required CI
checks or replace the current full regression workflow.

## Local usage

```sh
pnpm exec tsx --test scripts/ci/affected-targets.test.ts
pnpm exec tsx scripts/ci/affected-targets.ts origin/master HEAD
```

The classifier discovers workspace package names from package manifests and
workspace dependants from declared dependencies. Game targets are discovered
from `src/games/*`; `shared` changes select every game.

Repository configuration, CI workflows, scripts, application-wide source,
unrecognized paths, and unknown targets force full regression. Documentation
changes retain `docs:check`. An empty or invalid selection cannot produce a
zero-test green result.

F2 only computes and tests selections. Workflow integration and observation
reporting are intentionally deferred to F2.1, where full CI remains authoritative.
