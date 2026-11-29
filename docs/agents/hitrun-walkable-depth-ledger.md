# Hit & Run — Walkable Depth Ledger

Updated: 2026-11-29 (world-space floor rework)

## Contract

- `walkableDepth.min/max` are inclusive world-space pixel coordinates on `Transform.y`.
- The authored level definition is the source of truth for new levels.
- `DEFAULT_BELT_MOVEMENT_CONFIG.depthMin/depthMax` remain a compatibility fallback only when a level omits `walkableDepth`.
- Invalid explicit ranges fail during config resolution instead of silently falling back.
- The walkable floor is WORLD geometry: it is drawn through the renderer's world-effect pass (`registerWorldEffect`), which applies the exact camera transform (position, zoom, camera `VisualOffset`) used for entities, BEFORE entities. Canvas and Skia floor drawers consume the same resolved `BeltMovementConfig` band and the same camera-derived world span.
- `HitRunTheme.renderBackdrop/renderBackdropSkia` are screen-space atmosphere only (sky, parallax, framing); they must NOT draw the walkable band. The band belongs to `renderWalkableFloor/renderWalkableFloorSkia`.
- `registerHitRunRenderers` fails loudly if the renderer lacks `registerWorldEffect` (no silent floor loss).

## Work ledger

| Unit | Status | Scope | Evidence / remaining work |
|---|---|---|---|
| U1 — Level data contract and gameplay resolution | implemented-unverified | Added `walkableDepth` to `level-01.json`; added a pure resolver; Hit & Run resolves the selected built-in/custom level before `registerBeltSystems`. | `src/games/hitandrun/levels/level-01.json`; `src/games/hitandrun/belt/BeltWalkableDepth.ts`; `src/games/hitandrun/HitAndRunGame.ts`. Unit/integration coverage in `belt/__tests__/BeltWalkableDepth.test.ts`. Focused test and typecheck not yet observed green in CI. |
| U2 — Floor as world geometry (reworked) | implemented-unverified | Replaced the screen-space band with a world-effect pass. Added `registerWorldEffect` to the `Renderer` contract and both backends; added `renderWalkableFloor(Skia)` to `HitRunTheme` and all themes; new `HitRunWalkableFloor.ts` drawers read the resolved band + camera span; backdrops no longer draw the band. | `packages/core/src/rendering/Renderer.ts`; `packages/renderer-canvas/src/CanvasRenderer.ts`; `packages/renderer-skia/src/SkiaRenderer.ts`; `rendering/HitRunWalkableFloor.ts`; theme files. Guards: `rendering/__tests__/HitRunFloorComposition.test.ts` (both backends, both themes, scroll + shake feet alignment), `HitRunBackdropDepth.test.ts` (identical resolved bounds + camera span), `packages/renderer-canvas/src/__tests__/CanvasRendererWorldEffects.test.ts` (pass transform/order). Visual parity on device still pending. |
| U3 — Debug visualization | implemented-unverified | Split `HitRunDebugOverlay` into screen-space metrics text and a world-space marker drawer registered through the world-effect pass, so gizmos align with entities under scroll + shake. | `rendering/HitRunDebugOverlay.ts`; `HitAndRunGame.ts` registration. Guard: `rendering/__tests__/HitRunDebugOverlay.test.ts` composed-renderer alignment (shake on/off). |
| U4 — Browser contract | pending | Extend `__hitAndRunDebug` and Playwright to assert the resolved limits and their rendered representation. | `e2e/hitandrun.spec.ts`; no browser assertion added yet. |
| U5 — Validation | pending | Run focused Jest tests, typecheck, Hit & Run E2E and relevant CI. | No green status is claimed until observed from Actions. |
| U6 — Camera/shake ownership hygiene | implemented-unverified | Removed the duplicate `ScreenShakeSystem` from `registerHitRunFeedback` (presentation owns it); `BeltCameraSystem` now owns both camera axes (Y fixed at 0); corrected stale `Camera2DSystem` priority comments in `HitRunCameraScrollSystem`. | Guard: `__tests__/HitRunScreenShakeRegistration.test.ts` (single instance + single decay per tick). |

## U1 implementation notes

- Built-in level 1 declares `{ min: 280, max: 520 }`, preserving the current gameplay behavior while moving authored ownership into level data.
- Custom `HitAndRunConfig.levelData` may declare its own `walkableDepth`.
- Legacy custom level data without the field receives a copy of the legacy defaults.
- The resolver preserves all non-depth movement tuning and rejects non-finite or inverted/equal bounds.

## World-space floor notes (U2 rework)

- Root cause of the original misalignment: the band was drawn by a background effect in screen coordinates while entities were drawn under the camera transform; during screen shake the camera `VisualOffset` moved actors but not the floor. Sharing the renderer's camera transform by construction removes the whole failure class (camera Y, zoom, shake).
- Renderer transform order is `translate(-cam)`, `scale(zoom)`, `translate(-vo)`: screen = `zoom * (world - vo) - cam`. The floor pass inherits it exactly; drawers must use world coordinates.
- The floor span overdraws the visible world range by 64 world px per side so shake never exposes a bare viewport edge.

## Status vocabulary

- `implemented-unverified`: code and tests are authored, but execution has not been observed.
- `pending`: not started.
- `verified`: required focused validation has run and passed.
- `blocked`: a concrete dependency prevents progress.