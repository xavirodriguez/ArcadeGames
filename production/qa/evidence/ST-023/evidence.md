# ST-023 Evidence — Per-world JuiceOrchestrator rebind (`TD-005`)

**Date:** 2026-12-24  
**Story:** `production/stories/ST-023-juice-orchestrator-world-rebind.md`

## Code Changes
- `src/games/flappybird/systems/FlappyBirdInputSystem.ts`: Replaced `private juice?: JuiceOrchestrator<FlappyBirdComponentRegistry>` with `private readonly juiceByWorld = new WeakMap<World<FlappyBirdComponentRegistry>, JuiceOrchestrator<FlappyBirdComponentRegistry>>()` and `getJuice(world)`. Preserved `FlappyBirdMultiplayerMode` world resource read (`:19`) and `world.isReSimulating` guard.
- `src/games/flappybird/__tests__/FlappyRestartWorld.test.ts`: Added 8 tests covering:
  1. `FlappyBirdGame.restart()` world swap (`BaseGame.ts:1008,1033`) routes `bird:flap` juice to new world only.
  2. Reusing a single `FlappyBirdInputSystem` instance across `worldA` -> `worldB` isolates `JuiceOrchestrator` per world.
  3. Restart while `pixelfx_flap_gust` TTL is active.
  4. Restart with armed `flapBufferRemaining > 0`.
  5. Two simultaneous worlds with a shared system keep isolated orchestrators.
  6. Re-simulation tick suppresses `bird:flap` juice.
  7. `FlappyBirdMultiplayerMode` resource skips local input and juice.
  8. System instance exposes no mutable `juice` or `isMultiplayer` field.

## Test Verification
- `pnpm exec jest --config src/games/flappybird/jest.config.cjs --runInBand`: **PASS** — 21 suites / 149 tests passed (including 8/8 in `FlappyRestartWorld.test.ts`).
- Note: `git diff --stat` could not be executed in the macOS sandbox (`xcode-select: error: unable to read data link at '/var/db/xcode_select_link'`).
