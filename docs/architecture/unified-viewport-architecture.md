# Unified Viewport Architecture

**Status:** Proposed architecture, repository-verified  
**Scope:** Shared presentation/rendering infrastructure for OutRun, Frogger, Tower Defense, and future games  
**Target:** Canvas 2D and React Native Skia  
**Decision type:** Architecture proposal; this document does not implement the runtime migration.

## 1. Executive decision

Introduce one renderer-agnostic viewport contract that separates:

1. physical render-surface measurements;
2. logical screen layout and safe areas;
3. the game-world viewport rectangle;
4. camera and game-specific projection transforms.

The repository already contains useful foundations: shared viewport-fit and logical-dimension utilities, shared camera-transform utilities, matching Canvas/Skia render passes, a screen-layout shell, and viewport/camera tests. The proposed work should extend and consolidate these foundations rather than create a parallel camera or renderer stack.

The principal gap is orchestration and ownership: screen dimensions, safe-area layout, game viewport dimensions, DPR handling, and per-game layout calculations are currently resolved in different layers. The renderers share important transform code, but they still independently orchestrate surface sizing, fitting, clipping, and screen-space passes.

## 2. Repository verification

The following findings were checked against `master` during preparation of this proposal.

| Area | Verified implementation | Consequence |
|---|---|---|
| Shared viewport math | `packages/core/src/renderer/shared/Viewport.ts` exports `computeViewportFit` and `computeLogicalDimensions`. | Reuse these pure functions; extend their policy model instead of duplicating them. |
| Shared camera math | `packages/core/src/renderer/shared/CameraTransform.ts` exports camera extraction, projection, apply, and unwind helpers. | Preserve the shared camera contract and avoid renderer-specific camera math. |
| Render-plan dimensions | `packages/core/src/rendering/RendererUtils.ts` resolves viewport dimensions from `GameConfig`, then `ScreenConfig`, then 800×600. | A render plan already has logical viewport dimensions, but it does not yet publish a complete screen/game viewport snapshot. |
| Presentation shell | `packages/core/src/runtime/GamePresentationShell.ts` calculates `ScreenConfig`, writes it to the World, and registers a window resize listener. | This is an existing lifecycle seam, but its current measurement policy is not sufficient for all host containers and safe areas. |
| Canvas surface | `packages/renderer-canvas/src/CanvasRenderer.ts` reads `window.devicePixelRatio`, sizes the canvas, calculates fit, clips, and applies camera transforms. | DPR and surface sizing are still backend-owned; move measurement/resolution upstream and pass a resolved surface description in. |
| Skia surface | `packages/renderer-skia/src/SkiaRenderer.ts` independently calculates fit, clipping, camera transforms, and screen/world effect passes. | Skia shares core math but repeats render orchestration. Align its input contract and pass semantics with Canvas. |
| Shared UI layout | `src/components/ui/GameLayoutShell.tsx` already combines safe-area insets, a field rectangle, HUD slots, controls, and overlays. | Reuse this as the screen-layout integration point; do not build a competing safe-area system. |
| Frogger layout | `src/app/frogger/index.tsx` reads `useWindowDimensions`; `src/games/frogger/presentation/FroggerLayout.ts` independently computes a centered contain-fit rectangle. | Frogger has screen and game layout calculations outside the shared viewport contract. |
| Tower Defense layout | `src/app/tower-defense/index.tsx` stores canvas dimensions and calls game-specific `fitContain` on container layout. | The game has a local fit calculation and touch-coordinate conversion that must migrate together. |
| OutRun presentation | OutRun has separate Canvas and Skia visual modules (`src/games/outrun/rendering/OutrunCanvasVisuals.ts`, `OutrunSkiaVisuals.ts`). | Both visual paths must receive the same resolved layout inputs; inspect their caller chain during implementation before changing their APIs. |
| Existing tests | `Viewport.test.ts`, `Camera2DSystemViewport.test.ts`, and renderer camera-transform contract tests exist. | Extend these suites; do not replace them with broad mocks or snapshot-only checks. |

### 2.1 Important evidence and limitations

- `calculateScreenConfig()` in `GamePresentationShell.ts` currently prefers `canvas.clientWidth/clientHeight` when a canvas is supplied, otherwise falls back to `window.innerWidth/innerHeight`; it also reads DPR in the window fallback path.
- `GameLayoutShell` calculates safe-area insets and a `fieldRect`, but the field rectangle is currently derived from window dimensions and reserved UI heights. The canvas slot fills the shell's canvas layer.
- Canvas and Skia both use `computeViewportFit`, then clip to the logical render-plan viewport. Both use the shared `extractCameraState` and `applyCameraTransform` utilities.
- Canvas has an explicit DPR-based backing-store resize path. The Skia renderer code inspected here consumes a Skia canvas and screen config but does not expose an equivalent surface-sizing operation in this renderer file; the host/canvas lifecycle must be traced before deciding where Skia surface dimensions are normalized.
- Canvas and Skia both distinguish screen-background effects, world/background effects, foreground effects, and screen-space post-process effects. Preserve these semantic categories.
- Current `computeViewportFit` implements uniform contain/fit only. It does not expose Cover or Stretch policies.
- Current tests prove fit math for representative dimensions and invalid inputs, and test camera viewport selection. They do not establish atomic resize snapshots, complete safe-area behavior, all target aspect ratios, or full cross-backend visual/geometry conformance.
- The checked files establish architecture and code paths, not runtime proof that every reported black region or crop is caused by one particular component. Validate the original OutRun/Frogger/Tower Defense captures against live builds during migration.

## 3. Terminology and coordinate spaces

Do not overload the word “physical” to mean React Native layout points. Use these explicit spaces:

### 3.1 PhysicalSurface

The actual backing surface dimensions in device pixels, owned by the platform/renderer boundary.

```ts
interface PhysicalSurface {
  readonly pixelWidth: number;
  readonly pixelHeight: number;
  readonly pixelRatio: number;
}
```

DPR is metadata for converting logical dimensions to backing-store dimensions. It must not be multiplied into world coordinates or touch coordinates a second time.

### 3.2 ScreenViewport

The host container's logical layout rectangle, expressed in platform-independent logical units (CSS pixels on web and React Native layout points on native). It includes the container origin and dimensions, plus safe-area insets expressed in the same logical unit system.

```ts
interface Insets {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

interface ScreenViewport {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly safeArea: Insets;
  readonly revision: number;
}
```

The ScreenViewport is the reference for HUD, menus, overlays, and touch controls. Safe areas are layout constraints, not a second implicit scale.

### 3.3 GameViewport

The exact logical rectangle into which the game world is composed, expressed in ScreenViewport logical units. It is the output of the selected aspect-ratio policy and game layout reservations.

```ts
interface GameViewport {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly scale: number;
  readonly letterboxOffsetX: number;
  readonly letterboxOffsetY: number;
  readonly revision: number;
}
```

The rectangle is relative to the ScreenViewport origin unless the API explicitly documents screen-absolute coordinates. Pick one convention and enforce it everywhere; this proposal chooses screen-relative coordinates.

All world render layers receive the same immutable GameViewport snapshot. They must not derive their own width/height from browser globals, canvas backing dimensions, React layout, or DPR.

### 3.4 World coordinates and camera

World coordinates remain game-defined. A camera maps world coordinates into the logical game viewport. The viewport determines the destination rectangle; the camera determines the view of the world.

Do not force all games into one projection model. Orthographic camera movement, OutRun road perspective, and Tower Defense isometric projection remain game-specific strategies composed through a common transform contract.

## 4. Aspect-ratio policy

The previous “Fill” wording is ambiguous. Implement three explicit policies:

| Policy | Definition | Cropping / distortion |
|---|---|---|
| `contain` | Uniform scale using the smaller axis ratio; show the complete design area. | No crop or distortion; may leave letterbox bands. |
| `cover` | Uniform scale using the larger axis ratio; fill the available rectangle. | May crop the logical design area; no distortion. |
| `stretch` | Independent X/Y scales to fill the rectangle. | No crop; proportions may distort. |

Each game must declare its policy and its design/reference dimensions. There must be no implicit default at the game layer. A documented engine default may exist only as a migration compatibility path and must emit diagnostics.

Letterbox fill color or decoration belongs to an explicit surface/background pass. Black is not a fallback for an unresolved viewport.

## 5. Proposed ownership and API

### 5.1 ViewportManager

Add a platform-neutral `ViewportManager` (or extend the current presentation-shell responsibility if the code audit shows that is the simpler fit). It owns the atomic resolution of:

- host logical screen rectangle;
- physical surface dimensions and DPR metadata;
- safe-area insets;
- game layout reservations;
- game reference dimensions;
- aspect-ratio policy;
- resolved GameViewport.

It publishes one immutable `ViewportSnapshot` per committed layout revision.

```ts
interface ViewportSnapshot {
  readonly revision: number;
  readonly screen: ScreenViewport;
  readonly surface: PhysicalSurface;
  readonly game: GameViewport;
}
```

Do not publish mutable objects or mutate a snapshot after a renderer has consumed it. Resize, orientation, container layout, safe-area, and DPR changes produce a new revision. A frame reads exactly one snapshot.

The manager should update on host layout/resize and relevant safe-area or surface changes. It should not recompute React layout every animation frame when inputs have not changed.

### 5.2 Game viewport configuration

```ts
type AspectRatioPolicy = "contain" | "cover" | "stretch";

interface GameViewportConfig {
  readonly referenceWidth: number;
  readonly referenceHeight: number;
  readonly aspectRatioPolicy: AspectRatioPolicy;
  readonly safeAreaPolicy: "respect" | "ignore";
}
```

The `safeAreaPolicy` applies to the game viewport only when a game explicitly opts in or out. Screen-space UI continues to use safe-area-aware layout.

Avoid putting camera position or projection into this configuration.

### 5.3 CameraTransform and projection

Retain the existing shared camera state extraction and transform utilities in `packages/core/src/renderer/shared/CameraTransform.ts`. Extend them only where the new viewport contract requires it.

Use a separate game projection interface for non-orthographic or specialized projections. A single affine 2D camera matrix is not sufficient to model OutRun's road perspective or every isometric projection. Those projections must receive the resolved GameViewport and return deterministic mapping data; they must not measure the screen.

### 5.4 RenderContext

```ts
interface RenderContext {
  readonly viewport: ViewportSnapshot;
  readonly camera: CameraTransform;
  readonly projection: GameProjection;
}
```

The exact generic types should match existing renderer contracts. This is a conceptual target, not a request to add these exact declarations without checking existing public API and package boundaries.

## 6. Coordinate conversion helpers

Provide shared, tested conversion helpers. The API should make source and destination spaces explicit:

- `worldToScreen(point, snapshot, camera, projection)`
- `screenToWorld(point, snapshot, camera, projection)`
- `screenToGame(point, snapshot)`
- `gameToScreen(point, snapshot)`
- `getSafeAreaRect(snapshot)`
- `getGameBounds(snapshot)`
- `containsPoint(rect, point)`

Conversions must account for the GameViewport origin, scale, letterbox offsets, camera, and game projection exactly once. Pointer/touch input must use the inverse mapping of the same transform used for rendering.

For non-invertible projections or points outside a valid projection domain, return an explicit failure result rather than silently returning a plausible coordinate.

## 7. Render-pass and clipping contract

Preserve the existing effect semantics, but formalize the coordinate space of each pass:

| Pass | Coordinate space | Clipping |
|---|---|---|
| Surface/screen background | ScreenViewport | Screen bounds |
| World background effects | GameViewport, before camera when appropriate | GameViewport |
| World entities and world effects | GameViewport + active camera/projection | GameViewport |
| Foreground world effects | GameViewport + active camera/projection | GameViewport |
| Screen-space HUD and controls | ScreenViewport | Screen/safe-area layout bounds |
| Screen-space post-process | Explicitly declared screen or game space | Corresponding declared bounds |

A vignette or bloom is not automatically full-screen: its registration must declare whether it is game-space or screen-space. Do not exempt an effect from clipping merely because it is called post-processing.

Apply the viewport transform and GameViewport clip in one shared render-pass contract. Apply camera/projection only to world-space passes. Restore state symmetrically with structured save/restore scopes or equivalent adapter methods. Tests must prove that a failed drawer cannot leak a transform or clip into subsequent passes.

Canvas and Skia adapters may implement different native APIs, but they must consume the same resolved snapshot and pass descriptors.

## 8. Canvas and Skia parity

The shared core owns all geometry decisions:

- snapshot resolution;
- aspect-ratio calculation;
- logical-to-surface mapping;
- camera/projection data;
- coordinate conversions;
- clipping rectangle and pass-space declaration.

Backend adapters own only native surface configuration and drawing primitives. They must not independently choose Fit/Fill, safe areas, world viewport dimensions, or camera semantics.

Parity has two levels:

1. **Geometric parity (strict):** same snapshot revision, logical viewport bounds, transform inputs, projection outputs, clipping bounds, and coordinate-conversion results. Compare numeric values with a documented floating-point tolerance.
2. **Raster parity (tolerant):** allow known antialiasing, text shaping, shader, and pixel-rounding differences. Use image comparisons with explicit per-renderer tolerances rather than requiring byte-identical images.

Skia-only shader features remain allowed, provided they do not alter the shared viewport geometry.

## 9. Resize and orientation lifecycle

A layout update is committed atomically:

1. Host reports logical container bounds.
2. Platform adapter reports backing-surface dimensions and DPR.
3. Safe-area provider reports insets.
4. Game layout supplies reserved UI regions and game viewport configuration.
5. ViewportManager resolves ScreenViewport and GameViewport.
6. Manager publishes one immutable snapshot with an incremented revision.
7. Renderers and input conversion consume that same revision.

No renderer may combine a new screen size with an old game viewport or vice versa. A frame must finish using the snapshot it started with; the next frame may consume the next revision.

Support 16:9, 16:10, 21:9, 4:3, portrait mobile, and landscape mobile. These are test fixtures, not a hardcoded allowlist. Any positive finite dimensions should resolve deterministically.

## 10. Architecture guardrails

After migration, prohibit local viewport measurement in world-rendering code. Enforce with targeted static checks or architecture tests against:

- `window.innerWidth` / `window.innerHeight`;
- `canvas.width` / `canvas.height` as logical world dimensions;
- `container.clientWidth` / `container.clientHeight`;
- direct DPR multiplication in game geometry;
- local Fit/Contain/Cover implementations outside the shared viewport module.

Allowed boundaries must be explicit:
- platform surface adapters may read backing dimensions and DPR;
- host layout components may read container layout and safe-area insets;
- debug/diagnostic tooling may inspect raw dimensions;
- game-specific projection code may transform world geometry but may not measure the screen.

Static checks must target production world-rendering modules, not ban legitimate platform-boundary access globally.

## 11. Game migration requirements

### OutRun — first migration

- Replace any per-layer width/height inference with the resolved snapshot.
- Ensure sky, sun, mountains, horizon, terrain, road, roadside objects, vehicle, and VFX share one GameViewport origin and clipping boundary.
- Keep road perspective and parallax as explicit game projection/layer transforms derived from the same viewport.
- Keep HUD and touch controls in ScreenViewport/safe-area layout.
- Verify Canvas and Skia visual modules consume equivalent geometry.

### Frogger — second migration

- Remove duplicated contain-fit calculations from game presentation and diagnostics.
- Make board/grid layout derive from GameViewport.
- Convert touch/pointer positions through the inverse viewport mapping before resolving rows/columns.
- Keep HUD and controls in ScreenViewport.
- Preserve the existing HUD/control reservation intent in GameLayoutShell.

### Tower Defense — third migration

- Replace local `fitContain` and canvas layout state with the shared GameViewport.
- Derive isometric board projection from GameViewport without changing game-space grid semantics.
- Convert touch positions through the same projection inverse used for drawing.
- Keep HUD and controls in ScreenViewport.
- Verify board clipping and selected-cell mapping at all supported aspect ratios.

## 12. Acceptance criteria

### Geometry and layout

- Every world layer receives the same snapshot revision.
- Every world pass clips to the same resolved GameViewport bounds.
- No accidental black region appears inside the intended game composition.
- Contain, Cover, and Stretch produce the documented outcomes without mixed policies.
- Main subjects are not unintentionally cropped; intentional Cover cropping is documented per game.
- HUD, menus, overlays, and touch controls remain anchored to ScreenViewport/safe-area coordinates and do not drift when GameViewport changes.

### Lifecycle

- Resize, orientation, safe-area, and DPR changes publish a complete new snapshot.
- No frame mixes snapshot revisions.
- Repeated identical layout input does not cause unnecessary revision churn or backing-surface reallocation.

### Renderer parity

- Canvas and Skia produce matching logical viewport, transform, projection, and clip values.
- Input conversion matches rendered geometry.
- Save/restore or equivalent state scopes remain balanced, including drawer failure paths.

### Test matrix

| Dimension | Required cases |
|---|---|
| Aspect ratios | 16:9, 16:10, 21:9, 4:3 |
| Orientation | portrait, landscape, orientation transition |
| DPR | 1, 1.5, 2, 3 |
| Safe area | zero insets; top/bottom; asymmetric left/right |
| Policies | contain, cover, stretch |
| Renderers | Canvas, Skia |
| Lifecycle | initial layout, resize, repeated layout, DPR change |
| Passes | screen background, world background, entities, foreground, screen/game post-process |
| Input | center, corners, letterbox edge, safe-area edge, inverse projection |
| Games | OutRun, Frogger, Tower Defense |

### Game-specific checks

- **OutRun:** road, horizon, sky, mountains, terrain, roadside props, and vehicle share viewport bounds; parallax does not create unpainted gaps; HUD and controls remain screen-anchored.
- **Frogger:** grid rows/columns, rendered board, and pointer/touch cell selection remain aligned after resize and orientation changes.
- **Tower Defense:** isometric board bounds, cell centers, selection, and touch-to-cell conversion remain aligned after resize and orientation changes.

## 13. Implementation plan

1. **Characterize current behavior:** trace producers/consumers of ScreenConfig, GameConfig, render-plan viewport dimensions, safe areas, DPR, camera transforms, touch conversion, and both renderer lifecycles. Capture baseline screenshots and geometry for all three games.
2. **Finalize public contracts:** confirm existing exported types and package boundaries; define ScreenViewport, PhysicalSurface, GameViewport, ViewportSnapshot, policy configuration, and projection contracts without duplicating existing types.
3. **Implement shared resolver:** add contain/cover/stretch math, safe-area and reservation inputs, immutable snapshots, revisions, and coordinate conversion helpers.
4. **Integrate host layout:** connect GameLayoutShell and platform surface measurement to the resolver. Remove window-sized fallback from game-world measurement when a host container is available.
5. **Unify renderer inputs:** pass one snapshot to Canvas and Skia; centralize fit/clip/pass descriptors and keep backend adapters limited to native operations.
6. **Migrate OutRun:** migrate layer geometry and validate both visual backends.
7. **Migrate Frogger:** unify board layout, diagnostics, and input mapping.
8. **Migrate Tower Defense:** unify board fit, isometric projection, and input mapping.
9. **Add architecture/conformance gates:** enforce boundary rules and run shared geometric tests against both renderers.
10. **Remove compatibility paths:** delete superseded local fit and viewport calculations only after all consumers migrate.
11. **Visual polish:** only after geometry and renderer parity pass, improve depth, textures, and speed feedback.

## 14. Verification and delivery rules

This proposal is documentation-only. It does not claim the viewport system has been implemented or that runtime acceptance criteria already pass.

Implementation must follow the repository's `AGENTS.md` and `docs/agents/OPERATING_CONTRACT.md`: inspect relevant ledgers, trace producers and consumers, add regression tests/architecture guards, and report checks actually executed. Do not introduce `any`, silent fallbacks, skipped tests, or weakened thresholds to make the migration pass.

## 15. Source files reviewed

- `AGENTS.md`
- `docs/agents/OPERATING_CONTRACT.md`
- `packages/core/src/renderer/shared/Viewport.ts`
- `packages/core/src/renderer/shared/CameraTransform.ts`
- `packages/core/src/rendering/RendererUtils.ts`
- `packages/core/src/runtime/GamePresentationShell.ts`
- `packages/renderer-canvas/src/CanvasRenderer.ts`
- `packages/renderer-canvas/src/CanvasAdapter.ts`
- `packages/renderer-skia/src/SkiaRenderer.ts`
- `packages/renderer-skia/src/SkiaAdapter.ts`
- `src/components/ui/GameLayoutShell.tsx`
- `src/app/frogger/index.tsx`
- `src/app/tower-defense/index.tsx`
- `src/games/frogger/presentation/FroggerLayout.ts`
- `src/games/outrun/rendering/OutrunCanvasVisuals.ts`
- `src/games/outrun/rendering/OutrunSkiaVisuals.ts`
- `packages/core/src/renderer/shared/__tests__/Viewport.test.ts`
- `packages/core/src/rendering/__tests__/Camera2DSystemViewport.test.ts`
- `docs/engine-reference/tiny-aster-renderer-canvas.md`
- `docs/engine-reference/tiny-aster-renderer-skia.md`
