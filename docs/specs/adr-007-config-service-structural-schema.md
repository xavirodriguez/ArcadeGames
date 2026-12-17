# ADR-007 — ConfigService.load requires a structural schema contract

**Date:** 2026-12-17
**Status:** Accepted (Phase 1, Wave 1 — P0)

## Context

`ConfigService.load` (`packages/core/src/config/ConfigService.ts`) accepts
`schema: unknown`, duck-types for `safeParse`, and — when absent — silently
returns `rawConfig as T`. Configuration can therefore reach games completely
unvalidated while typed as correctly validated. Many call sites across
`src/games/`, `packages/games/src/`, and tests rely on this method.

Two existing tests deliberately cover the pass-through behavior and must be
treated as an intentional contract change, not collateral damage:

- `packages/core/tests/ConfigService.test.ts:57` — passes a non-Zod schema.
- `packages/core/tests/utilsAndNetwork.test.ts:537` — passes `{}` as schema.

There are two config helper trees (`src/games/shared/configHelper.ts` and
`packages/games/src/shared/configHelper.ts`) that must both be audited during
migration.

## Decision

1. **Structural schema contract.** Replace `schema: unknown` with:

   ```ts
   interface ConfigSchema<T> {
     parse(input: unknown): T;
   }
   ```

   Zod schemas satisfy this structurally; no Zod-specific typing remains.
2. **No silent fallback.** A schema without `parse` is a programming error and
   throws; there is no path that returns unvalidated data as validated.
3. **Descriptive failure.** Validation errors throw
   `Configuration validation failed for game "<gameId>"` with the original error
   as `cause`.
4. **Tests rewritten, not weakened.** The two pass-through tests are rewritten to
   assert the new behavior (non-parseable schema throws; parseable schema
   validates). New tests cover defaults, Zod transformations, and output types.
5. **Caller audit.** Both `configHelper` trees and all `ConfigService.load`
   callers are updated in the same PR.

## Consequences

- Positive: eliminates the unvalidated-config path; contract is visible in the
  signature; error messages carry cause chains.
- Negative: intentional breaking change to tested pass-through behavior; any
  out-of-tree caller passing a non-parseable schema now fails loudly (desired).

## Alternatives Considered

- **Keep duck-typing with a warning:** rejected — warnings do not stop the
  unvalidated path in production builds.
- **Zod-typed parameter (`z.ZodSchema`):** rejected — couples core to Zod's type
  surface and blocks alternative schema libraries.

## Acceptance Criteria

- `ConfigService.load` has no code path returning unvalidated data as `T`.
- Rewritten tests assert throw-on-invalid-schema; defaults/transformations covered.
- Both config helper trees compile and validate.
- `pnpm run check:agent-guardrails`, `pnpm run ci`, and affected Jest suites pass.