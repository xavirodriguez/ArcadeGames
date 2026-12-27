# fix/3games — PR-A contractual diagnosis

**Date:** 2026-12-12  
**Branch:** `fix/3games`  
**Base:** `master`  
**Scope:** diagnosis only; no production code changed in PR-A.

## Executive summary

The branch already contains a substantial shared rendering contract. The first implementation step should therefore be a focused correction at the integration boundary, not a new camera service or a generic Skia compatibility adapter.

Two high-confidence findings emerge from source inspection:

1. **Onboarding projection is not equivalent to the renderer transform.** The renderer applies viewport fit (uniform scale and letterbox offsets), then the shared camera transform (camera position, zoom, camera `VisualOffset`), then per-entity transforms (including entity `VisualOffset`). `OnboardingHintOverlay` currently computes only `(world - camera) * zoom + viewport/2`. It does not account for the viewport-fit scale/offset or camera visual offset. This is a confirmed source-level contract mismatch; the exact visible failure still needs a runtime reproduction.
2. **The native Skia path is not lifecycle-equivalent to the web Canvas path.** `components/CanvasRenderer.tsx` initializes and calls `onInitialize` only in the web effect. The native effect constructs `SkiaRenderer`, subscribes to render frames to update `ScreenConfig` and interpolation alpha, but does not invoke `onInitialize`. The Skia canvas callback calls `render` only when the ref is already populated. Whether that produces a first-frame race must be verified on device; the missing initialization callback is directly visible in source.

The repository already has the right low-level abstractions: `computeViewportFit`, `extractCameraState`, `applyCameraTransform`, `computeEntityTransform`, `applyEntityTransform`, and parallel Canvas/Skia renderer passes. Reuse these contracts or extract a narrowly scoped pure projection helper from them only if the existing exported helpers cannot express the required composition.

## Evidence inspected

| Area | Source evidence | Finding |
|---|---|---|
| Branch scope | `master...fix/3games`: 6 commits ahead, 0 behind; 14 changed files | Branch is based directly on current master at the compared merge base. |
| App renderer integration | `components/CanvasRenderer.tsx` | Web Canvas and native Skia have separate effects and initialization paths. |
| Skia renderer | `packages/renderer-skia/src/SkiaRenderer.ts` | Skia renderer already consumes shared viewport/camera/entity transform functions and has world/foreground/post-process effect passes. |
| Skia adapter | `packages/renderer-skia/src/SkiaAdapter.ts` | Platform adapter implements Canvas save/restore/translate/scale/rotate/clip operations; no second camera implementation is needed. |
| Canvas renderer | `packages/renderer-canvas/src/CanvasRenderer.ts` | Canvas renderer uses the same shared transform functions and effect-pass architecture. |
| Canonical viewport | `packages/core/src/renderer/shared/Viewport.ts` | `computeViewportFit` returns uniform fit scale and centering offsets. |
| Canonical camera | `packages/core/src/renderer/shared/CameraTransform.ts` | Camera transform applies camera translation, zoom, and camera visual offset. Entity transform includes entity visual offset and visual scale. |
| Onboarding overlay | `src/components/platformer/OnboardingHud.tsx` | Local projection formula omits viewport fit and camera visual offset. |
| Platformer wiring | `src/app/platformer/index.tsx` | Reads camera x/y/zoom from the main Camera2D and passes field dimensions; no camera VisualOffset is read in this projection path. |
| Release manifest | `production/release/release-targets.json` | Platformer GDD path exists and points to `design/gdds/GDD-PLATFORMER.md`, while status remains pending and version/date are null. This is not automatically contradictory: file existence and formal approval are separate states. |

## Finding A — onboarding world-to-screen projection

### Canonical renderer composition

Both renderer backends use the same core utilities:

1. `computeViewportFit(screenConfig, viewportWidth, viewportHeight)` calculates a uniform scale plus `offsetX`/`offsetY` for letterboxing.
2. The viewport transform applies that scale and offset.
3. `extractCameraState(mainCamera)` captures camera x/y/zoom and camera visual offset.
4. `applyCameraTransform` applies camera translation, zoom, and visual offset.
5. `computeEntityTransform` / `applyEntityTransform` apply entity world position and entity `VisualOffset`.

### Current onboarding projection

```ts
const screenX = (worldX - cameraX) * cameraZoom + viewportWidth / 2;
const screenY = (worldY - cameraY) * cameraZoom + viewportHeight / 2;
```

This formula is a simplified camera-centred projection. It is not equivalent to the renderer composition when:
- the logical viewport is letterboxed/pillarboxed relative to `ScreenConfig`;
- the camera has a non-zero `VisualOffset` (e.g. screen shake);
- the overlay's coordinate origin differs from the renderer's field origin.

**Confirmed:** the current formula does not consume viewport-fit offsets/scale or camera visual offset.  
**Not yet confirmed:** which of these conditions is present in the failing reproduction, and whether `fieldRect`/slot layout adds any further translation.  
**Not assumed:** that every onboarding target should inherit an entity's `VisualOffset`; that depends on whether the hint should track the physical entity or its presentation displacement. This must be specified explicitly.

### PR-B acceptance contract

- One pure projection contract maps world coordinates into the same field-local screen coordinates used by both renderers.
- Inputs explicitly distinguish logical viewport dimensions, screen/field dimensions, viewport fit, camera state, and optional target visual offset.
- Tests cover: no camera; translated camera; zoom; non-zero camera visual offset; portrait/landscape aspect ratios; letterbox and pillarbox; non-zero field origin; and the agreed hint-target offset policy.
- Tests compare the projected point against the renderer's composed transform, rather than asserting only the helper's own formula.
- No new global camera service and no second hand-maintained projection formula.

## Finding B — native Skia lifecycle

### Confirmed source facts

- `onInitialize` is typed to receive `EngineCanvasRenderer` and is called in the web Canvas effect.
- The native effect constructs `SkiaRendererClass` and subscribes to `gameLoop.subscribeRender`.
- The native subscription updates the world's `ScreenConfig` and the shared-value interpolation alpha.
- The native path does not call `onInitialize`.
- The Skia canvas callback obtains the active world and invokes `skiaRendererRef.current?.render(...)`.
- The native path uses `any` for the dynamically loaded renderer/component and callback canvas, plus a style cast. These are existing integration escape hatches, not evidence that the underlying Skia API itself is untyped.
- Root dependency is pinned to `@shopify/react-native-skia: 2.6.2`; `@arcadekernel/renderer-skia` also declares 2.6.2.

### Open questions requiring runtime/type evidence

- Does the installed Skia 2.6.2 Canvas callback receive the expected `SkCanvas` instance in this integration?
- Does the callback reliably run after the native effect has assigned `skiaRendererRef.current`, including initial mount and world/gameLoop replacement?
- Are native renderer registrations (custom drawers/effects/assets) performed elsewhere, or are they currently dependent on the web-only `onInitialize` callback?
- Does the native canvas surface use logical dimensions as intended, with DPR handled by Skia's surface implementation?
- What cleanup is required by the actual Skia 2.6.2 API? Do not invent a dispose method; inspect installed declarations.

### PR-C acceptance contract

- Verify the exact installed 2.6.2 declarations for `Canvas`, its children callback, `SkCanvas`, and lifecycle behavior.
- Define one explicit initialization contract for each backend without pretending a Skia renderer is an `EngineCanvasRenderer`.
- Prove first frame, repeated frames, game/world replacement, unmount, and subscription cleanup.
- Add a native integration test or the narrowest executable harness supported by the repo; supplement with a real iOS/Android smoke run.
- Remove only casts that can be replaced with verified dependency types. Do not add `any`, broad catches, or silent render fallbacks.

## Existing architecture to reuse

- `packages/core/src/renderer/shared/Viewport.ts`
- `packages/core/src/renderer/shared/CameraTransform.ts`
- `packages/core/src/renderer/shared/VisualOffset.ts`
- `packages/renderer-canvas/src/CanvasRenderer.ts`
- `packages/renderer-skia/src/SkiaRenderer.ts`
- `packages/renderer-canvas/src/CanvasAdapter.ts`
- `packages/renderer-skia/src/SkiaAdapter.ts`

The two renderer packages already provide adapters around the shared transforms. Adding a third adapter at the app layer before proving an API gap would duplicate ownership.

## Release-manifest note

The correct path is `production/release/release-targets.json`, not a root-level `release-targets.json`. It references the newly added `design/gdds/GDD-PLATFORMER.md`, but labels its approval status as pending with no version/date. Preserve that distinction until the GDD's approval is explicitly established; do not mark it approved merely because the file exists.

## Next steps

### PR-A (this PR)
- [x] Inspect branch diff and changed-file inventory.
- [x] Read repository agent contract.
- [x] Trace Canvas and Skia renderer transform composition.
- [x] Trace onboarding projection inputs and formula.
- [x] Identify manifest path/status and GDD existence.
- [ ] Run focused tests and runtime reproductions in a local checkout.
- [ ] Verify installed Skia 2.6.2 type declarations and device lifecycle.
- [ ] Record exact failing tests/screenshots/device matrix before production changes.

### PR-B — coordinate projection
Proceed only after a failing reproduction is captured. Prefer a shared pure helper and parity tests; do not alter camera ownership.

### PR-C — Skia lifecycle
Proceed only after dependency declarations and native runtime behavior are verified. Preserve backend isolation and existing public package contracts.

## Verification status

**Static source inspection only.** No local checkout, emulator, device, Jest process, or CI workflow was executed as part of this PR-A investigation. Therefore no test or runtime check is marked PASS.

Required local/CI verification before closing PR-A:
- `pnpm --filter=@arcadekernel/renderer-skia typecheck`
- `pnpm --filter=@arcadekernel/renderer-canvas typecheck`
- focused renderer and onboarding Jest suites identified from the repository's actual test tree
- native iOS/Android smoke test for the Skia callback/lifecycle
- `pnpm run check:agent-guardrails`
- `pnpm run ci`
- `pnpm run test:ci`

