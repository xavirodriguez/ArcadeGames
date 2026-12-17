# ADR-010 — Close the `RenderCommand` discriminated union

**Date:** 2026-12-17
**Status:** Accepted (Phase 1, Wave 2 — P1)

## Context

`RenderCommand` (`packages/core/src/rendering/RenderTypes.ts`) is declared as a
discriminated union of four commands (`DrawSprite`, `DrawCircle`, `DrawLine`,
`DrawText`) plus a fallback member:

```ts
| { type: string; data: Record<string, unknown> | unknown };
```

Because `type: string` and `data: unknown` accept everything, the fallback
absorbs the four explicit members: any object with a `type` field type-checks,
so the union provides no real discrimination. The fallback was intended for
forward compatibility, but no producer in the repository emits custom command
types (verified by grep across `packages/`, `src/`, `server/`), and no renderer
consumes `RenderCommand` with a switch today.

## Decision

1. **Closed union.** Remove the fallback member. `RenderCommand` is exactly the
   four typed commands.
2. **Keep the const-driven discriminants.** Preserve `RenderCommandType` and the
   existing payload interfaces; the redundant `typeof X | "X"` literal
   duplication may be simplified to the const references, but the resulting
   literals must stay identical.
3. **No speculative extension.** A custom-command extension (e.g. `custom:*`
   names with a documented payload contract) will be added only when a real
   consumer exists. Until then, YAGNI.
4. **Type-level regression guard.** Add a test that proves unknown command types
   are rejected (`@ts-expect-error` on `{ type: "Custom", data: {} }`) and that
   each of the four commands still type-checks. The existing buffer/pipeline
   tests drop their `as any` casts.
5. **Documented behavior.** JSDoc states that unsupported command types are a
   compile-time error, not a runtime fallback.

## Consequences

- Positive: the union discriminates again; typos and unsupported commands fail
  at compile time; renderer consumers can switch exhaustively in the future.
- Negative: any out-of-repo producer of custom commands breaks at compile time
  (none exist in this repository); extension requires a future ADR.

## Alternatives Considered

- **Option B — explicit `custom:*` extension:** rejected for now (no consumer);
  documented as the path to follow when one appears.
- **Replace with `data: unknown` only:** rejected — simplifies the expression
  but keeps the union useless.

## Acceptance Criteria

- `RenderCommand` has no `{ type: string; data: … }` member.
- No `as any` casts remain on render-command construction in tests.
- `@ts-expect-error` guard rejects unknown command types; four known commands
  compile.
- `check:agent-guardrails`, `typecheck:core`, RN/server typechecks, `build:core`,
  affected Jest suites and `docs:build` pass; `pnpm run ci` fails only on the
  known pre-existing unrelated `typecheck:app` errors.