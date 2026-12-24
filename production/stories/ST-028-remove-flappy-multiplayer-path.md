# ST-028: Remove FlappyBirdRoom + Flappy Client Multiplayer Path (TD-001)

> **Epic:** EP-003 (Network Stack) — Flappy Bird debt (`TD-001`, Option B signed off 2026-12-24)
> **Status:** DRAFT (created 2026-12-24 from `ST-025` decision paper; not yet scheduled)
> **Type:** tech-debt / cleanup
> **Priority:** P1 (Critical broken contract removal)
> **Estimate:** 1–1.5 days
> **Governing Decision:** `docs/specs/flappy-multiplayer-decision.md`

---

## Scope

Execute Option B from `docs/specs/flappy-multiplayer-decision.md`:
1. Delete `server/src/FlappyBirdRoom.ts` and `server/src/__tests__/FlappyBirdRoom.test.ts`; remove `gameServer.define("flappybird", FlappyBirdRoom)` from `server/src/index.ts:23` and `FlappyBirdRoom` assertions from `server/src/__tests__/ServerHeadlessBoundary.test.ts:14,20`; rebuild `server/dist/`.
2. Remove `useMultiplayer("flappybird", ...)` and multiplayer branches (`setMultiplayerMode`, `updateFromServer`, `room.send("flap"|"start_game")`) from `src/app/flappybird/index.tsx:147,164-191`.
3. Remove `FlappyBirdGame.updateFromServer` / `setMultiplayerMode` / `FlappyBirdMultiplayerMode` (`src/games/flappybird/FlappyBirdGame.ts:102-103,442,530`, `FlappyBirdInputSystem.ts:19`), and update `src/games/shared/netcode/__tests__/UpdateFromServerGoldenMaster.test.ts:10-45` (+ `.snap`) to remove the Flappy case.
4. Keep `src/hooks/useMultiplayerGame.ts` and `packages/network*` untouched (shared with Pong, Asteroids, Space Invaders, Geometry Wars).
5. Run `pnpm run check:agent-guardrails`, `pnpm run ci`, `pnpm --filter asteroides-server test`, and Flappy Jest suite.
