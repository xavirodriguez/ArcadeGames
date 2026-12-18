# ADR-006 — Input validation scoped per room

**Date:** 2026-12-17
**Status:** Accepted (Phase 1, Wave 1 — P0)

## Context

`InputValidator` (`packages/core/src/network/InputValidator.ts`) exposes
`public static validActions: Set<string>`. Five Colyseus rooms reassign that
static set when their rooms initialize:

- `server/src/PongRoom.ts`
- `server/src/FlappyBirdRoom.ts`
- `server/src/GeometryWarsRoom.ts`
- `server/src/AsteroidsRoom.ts`
- `server/src/SpaceInvadersRoom.ts`

The set is process-global shared state. The last room to initialize wins for
every room: two simultaneous rooms with different `allowedActions` validate
inputs against the wrong set. This is a correctness defect in the authoritative
input-validation path, not a style issue. It also completes the F0 audit arc:
`InputValidator` was orphaned (0 callers) at F0 and is now wired into room
initialization, but with shared global state.

## Decision

1. **Remove the mutable static global.** `InputValidator.validActions` as a
   static `Set` is deleted, not frozen.
2. **Allowed actions are per-room configuration.** Each room supplies its own
   allowed-action set, either as a `ReadonlySet<string>` passed to the validator
   or through a dedicated `InputValidator` instance owned by the room.
3. **Validation is instance-scoped.** Input validation reads the room's set,
   never process-global state.
4. **Regression guard.** A test proves two concurrent rooms with different
   `allowedActions` validate independently. A static rule or validator bans the
   reintroduction of a mutable static action set on `InputValidator`.

## Consequences

- Positive: room isolation for authoritative input validation; deterministic,
  testable behavior; no cross-room interference.
- Negative: five room files and `InputValidator` change; any external consumer
  (none found in-repo) relying on the static set breaks.
- Performance: none expected; set lookups are equivalent.

## Alternatives Considered

- **Freeze the static set:** rejected — freezes the wrong thing and does not
  solve cross-room interference; `Object.freeze` on a `Set` does not prevent
  `add`/`delete` anyway.
- **Keep static but merge sets:** rejected — union semantics would allow actions
  one room never declared.

## Acceptance Criteria

- Two rooms with different `allowedActions` validate inputs independently (test).
- No `static validActions` mutable set remains; guard prevents regression.
- `pnpm run check:agent-guardrails`, `pnpm run ci`, and affected Jest suites pass.