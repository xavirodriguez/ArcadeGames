# ST-025: Decision paper — authoritative Flappy multiplayer vs remove room+client path (TD-001-DEC)

> **Epic:** EP-003 (Network Stack) — Flappy Bird debt (TD-001 decision)
> **Status:** READY_FOR_DEV (decision pending; paper only — no implementation)
> **Type:** decision / documentation (Config/Data)
> **Priority:** P3
> **Estimate:** 0.5 day
> **Assignee:** producer
> **Reviewer:** technical-director
> **Sprint:** sprint-002-flappy-tech-debt
> **Created:** 2026-12-18

---

## Traceability

| Field | Value |
|-------|-------|
| **Debt ID** | `TD-001` (`docs/tech-debt-register.md`) — blocked on product decision |
| **Scope refs** | `server/src/FlappyBirdRoom.ts`; client wiring in `src/app/flappybird/index.tsx`; schema/`jump` vs `flap` mismatch described in register |
| **QA plan** | `production/qa/qa-plan-sprint-002-flappy-tech-debt-2026-12-16.md` § TD-001-DEC |
| **Sprint** | `production/sprints/sprint-002-flappy-tech-debt.md` |

---

## Current State (audited 2026-12-18)

- `server/src/FlappyBirdRoom.ts` is a stub: no simulation, `jump` handler is a no-op, only allows `jump` while the client sends `flap` with schema `["flap","glide"]`.
- There is no authoritative Flappy simulation on the server and no client↔server state sync wired for it.
- The register keeps TD-001 blocked on a product decision: fund authoritative Flappy multiplayer, or remove the room + client path.

## Acceptance Criteria

| AC | Criterion (binary) | Verification / evidence file |
|----|--------------------|------------------------------|
| AC-01 | Decision paper exists (path: `docs/specs/flappy-multiplayer-decision.md` or a dated file under `production/`) and covers: option A — fund authoritative Flappy multiplayer (scope, reused Colyseus stack pieces, effort estimate, risks, impact on core/network packages); option B — remove the room + client multiplayer path (files deleted/disabled, cleanup effort, risk of breaking shared code); option C — keep as-is (not recommended; cost of broken contract) | Doc in evidence folder |
| AC-02 | Paper states a clear recommendation with rationale and a decision-owner sign-off line (product/technical director) | Doc |
| AC-03 | `docs/tech-debt-register.md` TD-001 row updated with the recorded outcome (chosen option + link to paper). If the decision is to implement or remove, a follow-up story is drafted (not executed) | Register diff + follow-up draft |
| AC-04 | No production code, server code or tests changed by this story | `git diff --stat` restricted to docs/production |

## Technical Specification

1. Audit the current surface: list every file/export/test touching `FlappyBirdRoom`, the Flappy client multiplayer path, and the room/schema definitions; estimate deletion vs implementation effort from that list.
2. Write the paper: context, options with effort/risk/impact, recommendation, decision record. Keep it decision-focused (no design doc for the chosen option).
3. Update register row and (if applicable) draft the follow-up story for the next planning cycle.

## Edge Cases

- If removing the path touches shared networking code used by other games (Pong/Asteroids), call out the blast radius explicitly in option B.
- If the decision is "fund", state the minimum shippable multiplayer slice and what must NOT be built.

## Test Evidence Path

`production/qa/evidence/ST-025/` (paper link/copy, register diff, grep results of touched references).

## Definition of Done

- [ ] AC-01…AC-04 verified
- [ ] Decision recorded in register; TD-001 no longer "Blocked: product decision"
- [ ] Story status updated via `/story-done`

## Out of Scope / Dependencies

- No implementation of either option in this story.
- Requires a real decision from the user/product owner — if the decision is not made during the sprint, the story ends as a paper with a recommendation awaiting sign-off (recorded as such, not silently closed).
