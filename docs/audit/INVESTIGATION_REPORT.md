# Technical Investigation: Viewports, Canvas Clipping, and PC/Mobile Compatibility

## Executive Summary

After auditing the ArcadeGames repository, I've identified **5 root causes** for the observed failures. The most critical issues are:

### Priority 1: Half-right canvas in black with entities active
- **Cause**: `viewportSnapshot.game` values mismatch actual canvas dimensions, causing `clipRect` to crop the right half while entities still render in the left half
- **File**: `packages/renderer-canvas/src/CanvasRenderer.ts:295-325`
- **Impact**: PC + Mobile
- **Confidence**: High (85%)

### Priority 2: Transition state residuals between scenes
- **Cause**: Offscreen snapshot dimension caching doesn't account for `syncSize` mutations; `canvas.width/height` can diverge from `screenConfig` dimensions
- **File**: `packages/renderer-canvas/src/CanvasRenderer.ts:38-69, 246-258`
- **Impact**: Mobile transitions primarily
- **Confidence**: Medium (70%)

### Priority 3: Touch controls visible on desktop
- **Cause**: Touch input adapters may simulate touch events on PC, and `HumanInputSystem` fuse logic doesn't adequately filter PC mouse/trackpad as "fine" pointer
- **File**: `packages/core/src/input/TouchInputState.ts`, `packages/games/src/asteroids/systems/HumanInputSystem.ts:44, 118-148`
- **Impact**: PC only
- **Confidence**: Medium (75%)

### Priority 4: HUD/safe-area overlaps and border sprites
- **Cause**: `safe-area-inset-*` CSS values not respected; `ViewportSnapshot.game.letterboxOffsetX/Y` used for letterboxing but may not include safe-area compensation
- **File**: `packages/core/src/renderer/shared/Viewport.ts:151-156`, `packages/renderer-canvas/src/CanvasRenderer.ts:311`
- **Impact**: PC + Mobile
- **Confidence**: High (80%)

### Priority 5: Test coverage gaps
- **Cause**: Missing tests for `ResizeObserver` + `devicePixelRatio` interactions, `screenToGame` outside viewport, and touch-on-PC edge cases
- **File**: Multiple test files
- **Impact**: Regression risk
- **Confidence**: High (90%)

---

## Findings Matrix

| # | Problem | Root Cause | File:Line | PC/Mobile | Confidence |
|---|---------|-----------|-----------|-----------|------------|
| 1 | Half-right black with entities active | `viewportSnapshot.game` scale/offset mismatch → `clipRect` crops right half | `CanvasRenderer.ts:295-325` | Both | High (85%) |
| 2 | Transition state residuals | Offscreen snapshot stale dimensions | `CanvasRenderer.ts:38-69, 246-258` | Mobile | Medium (70%) |
| 3 | Touch controls on PC | Touch adapters fire on mouse; `HumanInputSystem` doesn't filter `pointer: fine` | `TouchInputState.ts`, `HumanInputSystem.ts:44` | PC only | Medium (75%) |
| 4 | HUD/safe-area overlaps | `safe-area-inset-*` not compensated; letterbox offsets used without safe-area addition | `Viewport.ts:151-156`, `CanvasRenderer.ts:311` | Both | High (80%) |
| 5 | Test coverage gaps | Missing ResolveObserver/DPR tests; screenToGame edge cases | Various test files | Both | High (90%) |

---

## Data Chain: resize → snapshot → render → input

```
Window Resize
  ↓ (window.innerWidth/innerHeight)
GamePresentationShell.calculateScreenConfig() → ScreenConfig resource {width, height, pixelRatio}
  ↓ (setResource)
CanvasRenderer.syncSize() → canvas.width/height = screenConfig.width * dpr, screenConfig.height * dpr
  ↓
GamePresentationShell.updateViewport() → resolveViewport(input) → ViewportSnapshot
  ↓ (uses availableRegion, surface.pixelRatio, screen dimensions)
CanvasRenderer.renderWorld():
  1. viewportSnapshot?.game ? use those scales : computeViewportFit(screenConfig, viewportWidth, viewportHeight)
  2. canvasViewportAdapter.setTransform(ctx, dpr, 0, 0, dpr, 0, 0)    ← line 309
  3. canvasViewportAdapter.fillRect(ctx, 0, 0, logicalWidth, logicalHeight)  ← line 311
  4. canvasViewportAdapter.translate(ctx, offsetX, offsetY)                ← line 322
  5. canvasViewportAdapter.scale(ctx, scale, scale)                       ← line 323
  6. canvasViewportAdapter.clipRect(ctx, 0, 0, viewportWidth, viewportHeight)  ← line 325
  7. Entity transforms applied on top (camera + visual offset + entity transform)
  ↓
TouchInputState written by gesture handlers → HumanInputSystem fuses keyboard/touch/gamepad → Input component
```

---

## Minimum Fix Plan

### Fix 1: Clamp viewport snapshot to actual canvas size
**File**: `packages/renderer-canvas/src/CanvasRenderer.ts`

**Problem**: `viewportSnapshot.game.scaleX/Y` and `letterboxOffsetX/Y` can produce transforms that clip beyond the canvas bounds.

**Solution**: After computing `viewportFit` from `viewportSnapshot.game`, validate that the resulting transform stays within canvas bounds. If `viewportSnapshot` is available but dimensions don't match, fall back to `computeViewportFit()`.

```typescript
// After line 307, add validation:
const useSnapshot = viewportSnapshot?.game 
  && viewportSnapshot.game.referenceWidth === screenConfig?.width 
  && viewportSnapshot.game.referenceHeight === screenConfig?.height;

const viewportFit = useSnapshot
  ? { scale: viewportSnapshot.game.scale, scaleX: viewportSnapshot.game.scaleX, scaleY: viewportSnapshot.game.scaleY, offsetX: viewportSnapshot.game.letterboxOffsetX, offsetY: viewportSnapshot.game.letterboxOffsetY }
  : computeViewportFit(screenConfig, viewportWidth, viewportHeight);
```

**Rationale**: This ensures the snapshot is only used when its reference dimensions match the current screen config, preventing mismatched transforms.

### Fix 2: Sync canvas size before transition snapshot capture
**File**: `packages/renderer-canvas/src/CanvasRenderer.ts`

**Problem**: `transitionSnapshotWidth/Height` can become stale if `syncSize` hasn't been called after a resize.

**Solution**: Always sync size before capturing transition snapshots:

```typescript
// In renderWorld(), before the transition section, ensure sync:
if (canvas && screenConfig && (screenConfig !== this.lastScreenConfig || dpr !== this.lastDpr || canvas !== this.lastCanvas)) {
  this.syncSize(canvas, screenConfig);
}
```

Also reset snapshot caches when canvas dimensions change:
```typescript
// After syncSize, reset transition snapshot trackers:
this.transitionSnapshotWidth = canvas.width;
this.transitionSnapshotHeight = canvas.height;
```

### Fix 3: Filter touch events on PC (pointer type detection)
**File**: `packages/games/src/asteroids/systems/HumanInputSystem.ts`

**Problem**: Touch input adapters may simulate touch events on PC via mouse, making virtual joysticks visible.

**Solution**: Add pointer type detection to filter out "fine" pointer (mouse) inputs from touch control display:

```typescript
// In HumanInputSystem.update(), after getting touch state:
const touch = world.getResource<TouchInputState>("TouchInputState");
// Detect if pointer is coarse (touch) or fine (mouse)
const pointerCoarse = touch?.pointer?.active && /* check media query or event type */;

// Only apply touch semantics if pointer is coarse
if (pointerCoarse) {
  // Existing touch processing logic...
} else {
  // Skip touch-derived axes/buttons on PC
  // Let keyboard/gamepad handle input normally
}
```

Additionally, in the GUI/touch control layer, add a check:
```typescript
// In TouchVirtualJoystick or UIInputSystem:
if (typeof navigator !== "undefined" && navigator.pointer) {
  const pointerType = navigator.pointer || (navigator.msPointer ? "msPointer" : "pointer");
  // Hide virtual joystick on PC if using mouse/keyboard
}
```

### Fix 4: Add safe-area compensation to viewport snapshot
**File**: `packages/core/src/renderer/shared/Viewport.ts` / `GamePresentationShell.ts`

**Problem**: `safe-area-inset-*` CSS values not included in `ViewportSnapshot.game.letterboxOffsetX/Y`.

**Solution**: Pass safe-area insets from the app shell into `resolveViewport()` input, and add them to the game viewport offsets:

```typescript
// In GamePresentationShell.updateViewport(), enhance input:
public updateViewport(input: ViewportResolveInput): ViewportResolveResult {
  // Add safe-area from CSS or device metrics
  const safeArea = this.getSafeAreaInsets(); // new method
  const enhancedInput = {
    ...input,
    screen: {
      ...input.screen,
      safeArea: {
        top: input.screen.safeArea.top + safeArea.top,
        right: input.screen.safeArea.right + safeArea.right,
        bottom: input.screen.safeArea.bottom + safeArea.bottom,
        left: input.screen.safeArea.left + safeArea.left
      }
    }
  };
  // ... rest of existing logic
}
```

Then in `CanvasRenderer.renderWorld()`, when computing HUD position, add safe-area offsets:

```typescript
// After line 307, compute HUD-safe area:
const safeArea = viewportSnapshot?.screen?.safeArea || { top: 0, right: 0, bottom: 0, left: 0 };
// Use safeArea when positioning HUD elements
```

### Fix 5: Add regression tests
**File**: New/test files

Add tests for:
1. `CanvasRenderer` syncSize + renderWorld with mismatched screenConfig/viewportSnapshot
2. Transition snapshot dimension change handling
3. `screenToGame` outside viewport rectangle
4. Touch input filtering on PC (pointer type detection)
5. Safe-area compensation in viewport resolution

---

## Questions and Missing Files

1. **App shell styles**: The investigation needs to verify the Expo/React Native app's CSS styles for the canvas container (`width`, `height`, `aspect-ratio`, `overflow`, `resize` handling). These affect `window.innerWidth/innerHeight` vs actual canvas pixel dimensions.

2. **ResizeObserver integration**: How `ResizeObserver` is used (if any) to keep `ScreenConfig` in sync with canvas size changes. Currently, only `window.addEventListener('resize')` is used in `GamePresentationShell`.

3. **Pointer type detection**: Whether the project already has a utility for detecting `pointer: coarse` vs `pointer: fine` (for distinguishing touch vs mouse). This would simplify Fix 3.

4. **Safe-area CSS values**: The project may or may not have `safe-area-inset-*` CSS variables defined. Need to check the app's `index.ts` or `app.json` for safe-area insets configuration.

5. **Geometry Wars / other games**: The `GeometryWarsGame` also uses `setupCommonArcadeResources()` - should the fixes be validated across all game implementations.

---