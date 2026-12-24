# ST-025 Evidence — Flappy Multiplayer Decision Paper (`TD-001-DEC`)

**Date:** 2026-12-24  
**Story:** `production/stories/ST-025-flappy-multiplayer-decision-paper.md`  
**Decision Paper:** `docs/specs/flappy-multiplayer-decision.md`

## Audited References
- `server/src/FlappyBirdRoom.ts` (`allowedActions = ["jump"]`, no-op handler, empty `syncWorldToSchema()`)
- `server/src/index.ts:23` (`gameServer.define("flappybird", FlappyBirdRoom)`)
- `server/src/__tests__/FlappyBirdRoom.test.ts`
- `server/src/__tests__/ServerHeadlessBoundary.test.ts:14,20`
- `src/app/flappybird/index.tsx:147,164-191` (`useMultiplayer("flappybird", ...)`, `room.send("flap")`, `room?.send("start_game")`)
- `src/games/flappybird/FlappyBirdGame.ts:102-103,442,530` (`FlappyBirdMultiplayerMode`, `setMultiplayerMode`, `updateFromServer`)
- `src/games/flappybird/systems/FlappyBirdInputSystem.ts:19`
- `src/games/shared/netcode/__tests__/UpdateFromServerGoldenMaster.test.ts:10-45` (+ `.snap`)

## Status
- Paper authored with Options A, B, and C, exact blast radius, and recommendation (Option B: remove room + client path).
- **Signed off (2026-12-24):** Option B selected by user.
- Follow-up story drafted (not executed): `production/stories/ST-028-remove-flappy-multiplayer-path.md`.
- No production, server, or test files modified.
