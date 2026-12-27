# Technical Preferences

<!-- Populated for ArcadeKernel / ArcadeGames. Referenced by /asset-spec, /art-generate, /code-review, and QA skills. -->

## Engine & Language

- **Engine**: ArcadeKernel ECS (`@arcadekernel/core`) + Expo / React Native (`0.86.3`)
- **Language**: TypeScript (`strict: true`, `noImplicitAny: true`)
- **Rendering**: Dual-backend parity — Web Canvas2D (`@arcadekernel/renderer-canvas`) and Native/WebGPU Skia (`@shopify/react-native-skia` via `@arcadekernel/renderer-skia`)
- **Physics**: Deterministic fixed-timestep `1/60s` (`GameLoop`), BroadPhase Sweep & Prune + NarrowPhase SAT (`CollisionSystem2D`), seeded RNG (`world.gameplayRandom` vs `world.renderRandom`)
- **Audio**: `@arcadekernel/arcade-sound-kit` procedural WAV recipes + `WebAudioPlayer` / `IAudioPlayer`

## Input & Platform

- **Target Platforms**: Mobile (iOS, Android via Expo) and Web (`react-native-web`)
- **Input Methods**: Mixed — Keyboard, Gamepad, and zero-`setState` Touch Controls (`TouchInputState` + `react-native-gesture-handler`)
- **Primary Input**: Touch (Mobile) / Keyboard + Gamepad (Web/Desktop) via `CanonicalInputState`
- **Gamepad Support**: Full
- **Touch Support**: Full (`TouchVirtualJoystick`, `TouchActionButton`, `TouchHoldButton`, `TouchDragZone`, `TouchTapZone`)
- **Platform Notes**: Simulation code in `packages/core`, `packages/gameplay-kit`, `packages/network`, and `server` must remain strictly platform-agnostic with zero React Native, Skia, or UI imports.

## Naming Conventions

- **Classes**: `PascalCase` (e.g., `FlappyBirdGame`, `SpriteAnimatorSystem`)
- **Variables / Functions**: `camelCase` (e.g., `drawFlappyBird`, `resolveLibreSpriteBinary`)
- **Signals / Events**: `domain:action` lowercase colon-separated (e.g., `pipe:passed`, `wave:completed`, `story:beat_reached`)
- **Files**: `PascalCase.ts` for classes/systems/visual modules; `kebab-case.md` for design/spec docs; `snake_case` for sprite source directories and IDs (`flappybird_bird`, `oni_red`)
- **Scenes / Prefabs**: Blueprint IDs in `snake_case` or `camelCase` registered on `BlueprintRegistry`
- **Constants**: `UPPER_SNAKE_CASE` (e.g., `SPRITE_SHEET_CATALOG`, `DEFAULT_FLAPPY_BIRD_CONFIG`)

## Performance Budgets

- **Target Framerate**: 60 FPS (`16.67 ms` total frame budget)
- **Frame Budget**: Fixed simulation step `1/60s` (deterministic rollback compatible)
- **Draw Calls / Atlases**: Max atlas `2048×2048` px, standard sprite frame max `256×256` px; batch sprite sheets and offscreen glow/shader caches (`CanvasGlowCache`, `skiaShaderCache`)
- **Memory Ceiling**: Pooled objects (`ObjectPool` / `PrefabPool`), no per-frame allocations in hot render paths

## Testing

- **Framework**: Jest (`pnpm run test:ci`, `pnpm run test:games:ci`), Node test runner (`--test`), Playwright (`pnpm run test:e2e`)
- **Minimum Coverage**: Regression test or executable guard for every defect; both Canvas and Skia backends verified for rendering changes
- **Required Tests**: Determinism & rollback tests, boundary linters (`pnpm run check:agent-guardrails`), sprite catalog & artifact validation (`pnpm run sprites:ci`)

## Forbidden Patterns

- Calling `Math.random()` inside deterministic gameplay simulation (`world.gameplayRandom` only)
- Storing mutable gameplay state inside `System` instance fields
- Importing React Native, Expo, or Skia inside `packages/core`, `packages/network`, or `server`
- Using `as any`, `as unknown`, or `as never` to silence type mismatches (`check:ratchet`)
- Dynamic `require()` paths for sprite assets (use `SpritePipeline.ts` static `require()` generation)

## Allowed Libraries / Addons

- `@arcadekernel/*` monorepo packages, `@shopify/react-native-skia`, `react-native-reanimated`, `react-native-gesture-handler`, `zod`, `colyseus`, `LibreSprite 1.3` CLI (`pnpm run sprites:export`)

## Architecture Decisions Log

- Canonical architecture & operating rules: `AGENTS.md` and `docs/agents/OPERATING_CONTRACT.md`
- Sprite pipeline: `scripts/sprites/README.md` and `src/games/shared/sprites/README.md`

## Engine Specialists

- **Primary**: `gameplay-programmer` (TypeScript + ArcadeKernel ECS)
- **Language/Code Specialist**: `gameplay-programmer`
- **Shader Specialist**: `technical-artist` (Skia shaders + Canvas/Skia drawers)
- **UI Specialist**: `ui-programmer` (React Native + Reanimated + Touch Controls)
- **Additional Specialists**: `network-engineer` (Colyseus + rollback determinism)
- **Routing Notes**: All rendering changes must verify dual-backend Canvas2D + Skia parity.

### File Extension Routing

| File Extension / Type | Specialist to Spawn |
|---|---|
| `.ts` / `.tsx` (ECS & gameplay) | `gameplay-programmer` |
| `.ts` (Canvas2D / Skia drawers & shaders) | `technical-artist` |
| `.tsx` (HUD, overlays, touch controls) | `ui-programmer` |
| `.aseprite` / `.png` / `.json` (sprites) | `technical-artist` |
| General architecture review | `gameplay-programmer` |
