# Decision Paper: Flappy Bird Multiplayer (`TD-001-DEC`)

**Date:** 2026-12-24  
**Story:** `ST-025` (`TD-001-DEC`, Sprint `sprint-002-flappy-tech-debt`)  
**Status:** **Approved — Option B (Remove Room + Client Path)** (2026-12-24)  
**Scope Refs:** `server/src/FlappyBirdRoom.ts`, `src/app/flappybird/index.tsx`, `src/games/flappybird/FlappyBirdGame.ts`, `src/games/shared/netcode/__tests__/UpdateFromServerGoldenMaster.test.ts`

---

## 1. Context & Problem Statement

`TD-001` tracks a broken client/server contract on Flappy Bird multiplayer:

1. **Server stub (`server/src/FlappyBirdRoom.ts`):**
   - Defines `FlappyState` (`birds: MapSchema<Bird>` with `x`, `y`) and `FlappyBirdRoom extends BaseRoom<FlappyState>`.
   - `onCreate()` sets `this.allowedActions = ["jump"]` and registers `this.onMessage("jump", (_client: Client) => {})` (no-op).
   - `syncWorldToSchema()` is empty (`{}`); there is no ECS `World`, no pipe simulation, no gravity/flap physics, and no collision or scoring on the server.
2. **Client mismatch (`src/app/flappybird/index.tsx`):**
   - Calls `useMultiplayer("flappybird", playerName, isMulti && started)` (`:147`).
   - Calls `game.setMultiplayerMode(true)` (`:166`) and `game.updateFromServer(serverState)` (`:172`).
   - `handleInputState` sends `room.send("flap")` (`:178`) — rejected/ignored by the server's `allowedActions = ["jump"]` and schema expecting `jump`.
   - `handleRestart` sends `room?.send("start_game")` (`:187`), which has no handler in `FlappyBirdRoom`.
3. **Client game state (`src/games/flappybird/FlappyBirdGame.ts`):**
   - Registers `FlappyBirdMultiplayerMode` snapshot resource (`:102-103`), exposes `setMultiplayerMode(active)` (`:442`), and implements `updateFromServer(state, localSessionId)` (`:530`) to materialize `players` and `pipes` entities from server payloads.
   - `FlappyBirdInputSystem.ts:19` skips local input when `FlappyBirdMultiplayerMode` is truthy.

---

## 2. Current Surface Audit (Blast Radius)

| Area | File | Role |
|---|---|---|
| **Server Room** | `server/src/FlappyBirdRoom.ts` | Stub room (`Bird`, `FlappyState`, `FlappyBirdRoom`) |
| **Server Registry** | `server/src/index.ts:23` | `gameServer.define("flappybird", FlappyBirdRoom)` |
| **Server Tests** | `server/src/__tests__/FlappyBirdRoom.test.ts` | Tests stub init, join/leave, and `["jump"]` input |
| **Server Boundary Test** | `server/src/__tests__/ServerHeadlessBoundary.test.ts:14,20` | Imports `FlappyBirdRoom` and asserts `toBeDefined()` |
| **Client Screen** | `src/app/flappybird/index.tsx:147,164-191` | `useMultiplayer("flappybird", ...)`, sends `"flap"` / `"start_game"` |
| **Client Game** | `src/games/flappybird/FlappyBirdGame.ts:102-103,442,530` | `FlappyBirdMultiplayerMode`, `setMultiplayerMode`, `updateFromServer` |
| **Input System** | `src/games/flappybird/systems/FlappyBirdInputSystem.ts:19` | Early-return guard when `FlappyBirdMultiplayerMode` is true |
| **Golden Master Test** | `src/games/shared/netcode/__tests__/UpdateFromServerGoldenMaster.test.ts:10-45` | Snapshot test for `FlappyBirdGame.updateFromServer` (+ `.snap` lines 3–120) |
| **Shared Hook (DO NOT REMOVE)** | `src/hooks/useMultiplayerGame.ts` | Shared interface across `Pong`, `GeometryWars`, `SpaceInvaders`, `Asteroids` |

---

## 3. Options Evaluated

### Option A — Fund Authoritative Flappy Multiplayer
- **Scope (minimum shippable slice):**
  - Extract headless `FlappyBirdGame` simulation or share deterministic Flappy simulation with `server/src/FlappyBirdRoom.ts` (following `SpaceInvadersRoom` / `AsteroidsRoom` pattern without importing presentation/RN/Skia).
  - Unify action schema to `["flap", "glide"]` (or canonical `CanonicalInputState.actions`), wire `"start_game"`, sync `Bird` + `Pipe` + `FlappyState` (score, gameOver, seed) via `syncWorldToSchema()`, and wire client `updateFromServer` / `localSessionId` prediction/interpolation.
  - **Explicitly NOT built in MVP:** dynamic sector events, office-paper theme sync, or spectator/ranked matchmaking.
- **Reused pieces:** `BaseRoom`, `InputValidator` (per-room scoped, ADR-006), `useMultiplayer` / `useMultiplayerGame`, `FlappyBirdGame.updateFromServer`.
- **Effort:** **L (~5–7 dev-days)** (server simulation + boundary tests + client↔server contract tests + multi-client smoke test).
- **Risks:** Flappy Bird is timing-sensitive (200 ms flap cooldown, 1/60s gravity); latency without client-side prediction feels unresponsive, and adding server-side Flappy opens ongoing maintenance across `server/` and client.

### Option B — Remove `FlappyBirdRoom` + Client Multiplayer Path
- **Scope:**
  - Delete `server/src/FlappyBirdRoom.ts` and `server/src/__tests__/FlappyBirdRoom.test.ts`; remove `gameServer.define("flappybird", ...)` from `server/src/index.ts:23` and the `FlappyBirdRoom` assertion in `server/src/__tests__/ServerHeadlessBoundary.test.ts:14,20`; rebuild `server/dist/`.
  - Remove `useMultiplayer("flappybird", ...)` and multiplayer branches (`setMultiplayerMode`, `updateFromServer`, `room.send("flap"|"start_game")`) from `src/app/flappybird/index.tsx` (plus any Flappy multiplayer lobby entry if exposed).
  - Remove `FlappyBirdGame.updateFromServer` / `setMultiplayerMode` / `FlappyBirdMultiplayerMode` (or keep `FlappyBirdGame` single-player only) and update `UpdateFromServerGoldenMaster.test.ts` (+ `.snap`) to remove the Flappy case.
- **Shared-code blast radius:** `src/hooks/useMultiplayerGame.ts` and `packages/network*` are shared with `Pong`, `Asteroids`, `SpaceInvaders`, and `GeometryWars` — they remain **untouched**. Only `ServerHeadlessBoundary.test.ts` and `UpdateFromServerGoldenMaster.test.ts` (shared test files) require targeted removal of the Flappy assertions.
- **Effort:** **S (~1–1.5 dev-days)** including server rebuild, Golden Master snapshot update, and guardrails verification.
- **Risks:** Low technical risk; reversibility is high if Flappy multiplayer is ever prioritized later (git history + `BaseRoom` pattern remain intact).

### Option C — Keep As-Is (Not Recommended)
- **Cost:** Leaves a permanently broken multiplayer contract in production (`room.send("flap")` silently ignored by `allowedActions = ["jump"]`, birds frozen on join), creates false test confidence in `FlappyBirdRoom.test.ts`, and keeps dead/misleading wiring in `src/app/flappybird/index.tsx`.

---

## 4. Recommendation

**Recommend Option B — Remove `FlappyBirdRoom` and the Flappy client multiplayer path**, unless Flappy Bird multiplayer is an explicit near-term product commitment.

**Rationale:**
1. Single-player is the shipped, actively tested path for Flappy Bird (`ST-018`–`ST-023` all focus on single-player polish and determinism).
2. Flappy Bird's tight tap timing suffers disproportionately from authoritative-server latency without dedicated rollback/prediction tuning (~5–7 dev-days).
3. Option B eliminates a Critical (`TD-001`) broken contract in ~1–1.5 dev-days with zero impact on the shared multiplayer stack used by Pong, Asteroids, Space Invaders, and Geometry Wars.

---

## 5. Decision Record & Sign-Off

- **Chosen Option:** `[ ] Option A (Fund Authoritative Multiplayer)` / `[x] Option B (Remove Room + Client Path)`
- **Decision Owner (Product / Technical Director):** User (signed off in session)
- **Date:** 2026-12-24
- **Follow-up Story:** [ST-028-remove-flappy-multiplayer-path.md](file:///Users/javierrodriguez/React-Projects/ArcadeGames/production/stories/ST-028-remove-flappy-multiplayer-path.md) (drafted; not executed in `ST-025`).
