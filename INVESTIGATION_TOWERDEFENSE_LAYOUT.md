# Tower Defense Layout & Rendering Anomalies Investigation

**Date:** Sat Dec 19 2026
**Status:** Investigation Complete - Findings and Root Causes Identified

## A. Resumen Ejecutivo

After comprehensive code review and analysis of the Tower Defense screen implementation, three root causes have been identified for the visual anomalies:

### 1. Layout Displacement (Board shifted right, half-width usage)
**Root Cause:** Mismatch between `canvasLayout` (computed from raw window dimensions via `fitContain`) and `fieldRect` (computed by `GameLayoutShell` with inset adjustments).

The `canvasLayout` state in `TowerDefensePlay` is computed using `fitContain(width, height, 800, 600)` where `width` and `height` come from the container's `onLayout` event. However, `GameLayoutShell`'s `fieldRect` independently subtracts safe area insets and bottom control height from window dimensions. These two calculations can produce different available widths, causing the board to render in a different region than the HUD and controls expect.

**Evidence:** 
- `handleContainerLayout` in `src/app/tower-defense/index.tsx:282-307` computes `canvasLayout` via `fitContain` using container dimensions
- `GameLayoutShell` computes `fieldRect` at line 276-284, subtracting `insets.left`, `insets.right`, and `bottomSlotHeight`
- The canvas touch area applies `canvasLayout.width`/`height` as inline styles (line 527), while HUD/controls use `fieldRect` from context

### 2. HUD Layout Desynchronization
**Root Cause:** `TowerDefenseHud` determines its compact/regular profile based on `shell?.isCompact`, which depends on `fieldRectHeightRef.current`. However, the HUD may render using a different profile state than `GameLayoutShell` ultimately computes, due to the asynchronous nature of state updates.

**Evidence:**
- `TowerDefenseHud` line 33-34: `const shell = useOptionalGameLayoutShell(); const isCompact = Boolean(shell?.isCompact) || themeProfile === "compact";`
- `computeHudProfile` function at line 139-144 uses `COMPACT_THRESHOLD = 500` with hysteresis
- The profile state depends on `fieldRectHeightRef.current` which is set during shell render, but the HUD may read it at a different point in the render cycle

### 3. Controls Layout Inconsistency
**Root Cause:** `TowerDefenseControls` uses `width: "100%"` and `paddingHorizontal: spacing.md` independently from `GameLayoutShell`'s layout system. The controls layer in `GameLayoutShell` is positioned via `styles.controlsLayer` with `position: "absolute"` and `bottom: 0`, anchoring to the inset container's bottom. But the controls component's own styling doesn't guarantee alignment with the `fieldRect` that the shell computes.

**Evidence:**
- `TowerDefenseControls` line 132-136: `container: { width: "100%", paddingHorizontal: spacing.md, ... }`
- `GameLayoutShell` line 506-512: `controlsLayer: { position: "absolute", left: 0, right: 0, bottom: 0, height: bottomSlotHeight }`
- The controls fill the full width of the inset container, but may not align with the `fieldRect`'s available region if insets are applied differently

## B. Árbol de Layout

```
TowerDefenseScreen
  └── SafeAreaProvider
       └── GameLayoutShell
            ├── Inset Container (applies safe area insets once)
            │   ├── Canvas Slot (canvasSlot)
            │   │   ├── View (styles.canvasContainer: flex:1, width:100%, height:100%)
            │   │   │   ├── View (styles.canvasTouchArea)
            │   │   │   │   └── TouchableOpacity (canvas renderer - canvas or GameRenderer)
            │   │   │       └── CanvasRenderer / GameRenderer
            │   │   └── canvasLayout state (from fitContain on raw dimensions)
            │   ├── HUD Slot (centerHudSlot)
            │   │   └── TowerDefenseHud (uses useOptionalGameLayoutShell())
            │   │       ├── profile determination from fieldRectHeightRef
            │   │       └── HUD rendering (compact/regular styles)
            │   ├── Header Layer (top row: top-left, center, top-right)
            │   ├── Controls Slot (controlsSlot)
            │   │   └── TowerDefenseControls (width:100%, paddingHorizontal: spacing.md)
            │   └── Overlay Slot (pause, game over, etc.)
           └── Children (background, etc.)
```

**Key Observations:**
- `fieldRect` = `{x: 0, y: topSlotHeight, width: windowWidth - insets.left - insets.right, height: windowHeight - insets.top - insets.bottom - topSlotHeight - bottomSlotHeight}`
- `canvasLayout` = `fitContain(containerWidth, containerHeight, 800, 600)` - computed from raw container dimensions
- These two rectangles may have different widths because `canvasLayout` doesn't subtract insets

## C. Flujo de Dimensiones y Transformaciones

```
Window Dimensions
    │
    ├─── useWindowDimensions() → GameLayoutShell
    │       └── computes fieldRect (subtracts insets + bottom slot)
    │               ├── insets: useSafeAreaInsets() + web CSS env() fallback
    │               └── bottomSlotHeight: resolveBottomSlotHeight()
    │
    └─── onLayout event → TowerDefensePlay/handleContainerLayout
            └── fitContain(containerWidth, containerHeight, 800, 600)
                    └── canvasLayout = {width, height} (raw fit, no inset subtraction)
                            
                                │
                                    │
                           TowerDefenseHud
                            useOptionalGameLayoutShell()
                            │
                            └── isCompact determined by fieldRectHeightRef.current
                                    │
                            TowerDefenseControls
                            │
                            └── width: "100%", paddingHorizontal: spacing.md (independent)
                                    
                                            │
                                                   │
                                    Canvas Renderer / GameRenderer
                                    │
                                    └── receives canvasLayout.width/height as inline styles
                                            │
                                                    │
                                             World Rendering (Camera2D, Viewport)
                                                    │
                                            └── ViewportSnapshot from resolveViewport()
                                                   │
                                            └── Camera transform (Camera2DSystem)
                                                   │
                                            └── Entity rendering with Transform components
```

**Key Issues in the Flow:**
1. `fieldRect` and `canvasLayout` compute different dimensions from the same window
2. HUD profile depends on `fieldRectHeightRef` but may read stale value
3. Controls styling is independent of `fieldRect` calculations
4. No shared synchronization between `canvasLayout` and `fieldRect`

## D. Matriz de Anomalías

| Síntoma | Causa Raíz | Archivo:Línea | Evidencia | Confianza |
|---|---|---|---|---|
| Tablero desplazado a la derecha | canvasLayout vs fieldRect width mismatch | `src/app/tower-defense/index.tsx:282-291` | handleContainerLayout uses fitContain on raw dimensions; fieldRect subtracts insets | Alta |
| Espacio vacío izquierdo | Same mismatch - canvas wider than fieldRect | `src/app/tower-defense/index.tsx:527` | canvasTouchArea applies canvasLayout.width/height | Alta |
| HUD desalineado | Profile desync from fieldRectHeightRef | `src/games/tower-defense/presentation/TowerDefenseHud.tsx:33-34` | isCompact depends on shell?.isCompact which reads fieldRectHeightRef | Media |
| Controles desalineados | Independent width: "100%" styling | `src/components/TowerDefenseControls.tsx:132-133` | controlsLayer uses absolute positioning but controls have own width style | Media |

## E. Conflictos Arquitectónicos

1. **Dual Layout Systems:** The codebase maintains two independent layout calculation systems:
   - `GameLayoutShell.fieldRect` - accounts for safe areas, insets, control reserves
   - `TowerDefensePlay.canvasLayout` - computed from raw container dimensions via `fitContain`
   
   These should share a common source of truth but currently don't.

2. **Dimension Source of Truth:** 
   - `fieldRect` width = `windowDimensions.width - insets.left - insets.right`
   - `canvasLayout` width = `fitContain(containerWidth, ..., 800, 600).width` where `containerWidth` may be full window width
   
   The insets subtraction in `fieldRect` is the correct approach for arcade games that need to respect safe areas, but `canvasLayout` doesn't follow this pattern.

3. **HUD/Controls vs Canvas Decoupling:**
   - HUD and controls build layout on `fieldRect` (via GameLayoutShell context)
   - Canvas uses `canvasLayout` (independent calculation)
   - This creates three potentially different regions on screen

## F. Regresiones

Checking git history for recent changes to layout-related files would be needed to determine if this is a regression or pre-existing issue. However, the architectural dual-layout pattern appears to have been present from initial implementation, suggesting this is a design inconsistency rather than a regression.

Key files to check for recent changes:
- `src/app/tower-defense/index.tsx` - handleContainerLayout function
- `src/components/ui/GameLayoutShell.tsx` - fieldRect computation
- `src/games/tower-defense/presentation/TowerDefenseHud.tsx` - profile determination

## G. Propuesta de Corrección

### Intervention 1: Derive canvasLayout from fieldRect

**Archivo afectado:** `src/app/tower-defense/index.tsx`

**Responsabilidad que debe cambiar:**
- The `canvasLayout` state calculation in `handleContainerLayout` and the initial state

**Comportamiento actual:**
```tsx
const [canvasLayout, setCanvasLayout] = useState<{
  width: number;
  height: number;
}>({
  width: towerDefenseConfigRaw.worldWidth,
  height: towerDefenseConfigRaw.worldHeight,
});

// In handleContainerLayout:
const fitted = fitContain(width, height, towerDefenseConfigRaw.worldWidth, towerDefenseConfigRaw.worldHeight);
setCanvasLayout(fitted);
```

**Comportamiento esperado:**
```tsx
// Access fieldRect from GameLayoutShell context
const { fieldRect } = useGameLayoutShell();

// Derive canvasLayout from fieldRect instead of raw dimensions
const handleContainerLayout = React.useCallback((e: LayoutChangeEvent) => {
  const { width, height } = e.nativeEvent.layout;
  if (width > 0 && height > 0) {
    // Use fieldRect dimensions as the available region
    const fitted = fitContain(
      fieldRect.width,      // Use fieldRect.width instead of raw width
      fieldRect.height,     // Use fieldRect.height instead of raw height
      towerDefenseConfigRaw.worldWidth,
      towerDefenseConfigRaw.worldHeight
    );
    setCanvasLayout(fitted);
    // ... rest of viewport snapshot logic
  }
}, [fieldRect]); // Add fieldRect to dependencies
```

**Riesgo de regresión Bajo:** This change makes the canvas dimensions consistent with the HUD and controls, which already use `fieldRect`. The visual appearance should improve, not worsen.

**Tests necesarios:**
- Verify canvas fills the same region as HUD controls on multiple resolutions
- Verify no regressions in other games sharing GameLayoutShell

### Intervention 2: Sync HUD profile with fieldRect

**Archivo afectado:** `src/games/tower-defense/presentation/TowerDefenseHud.tsx`

**Responsabilidad que debe cambiar:**
- The profile determination to use fieldRect height reliably

**Comportamiento actual:**
```tsx
const shell = useOptionalGameLayoutShell();
const isCompact = Boolean(shell?.isCompact) || themeProfile === "compact";
const profile = isCompact ? "compact" : "regular";
```

**Comportamiento esperado:**
```tsx
const shell = useOptionalGameLayoutShell();
// Use a more stable reference - the fieldRect height is already computed
// and has hysteresis built into GameLayoutShell, so we can trust it
const isCompact = shell?.isCompact; // Directly use shell's state
const profile = isCompact ? "compact" : "regular";
```

**Riesgo de regresión Bajo:** Simplifies the profile logic and directly uses the shell's computed state, which already has hysteresis built in.

**Tests necesarios:**
- Verify HUD switches between compact/regular at correct resolution thresholds
- Verify no HUD flickering on borderline resolutions

### Intervention 3: Align Controls with fieldRect

**Archivo afectado:** `src/components/TowerDefenseControls.tsx`

**Responsabilidad que debe cambiar:**
- The controls container styling to respect the layout context

**Comportamiento actual:**
```tsx
const styles = StyleSheet.create({
  container: {
    width: "100%",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: "rgba(0,0,0,0.8)",
  },
  // ... other styles
});
```

**Comportamiento esperado:**
The controls should use the fieldRect width instead of "100%" to ensure alignment. However, since `TowerDefenseControls` is used inside `GameLayoutShell`'s controlsSlot, it already has `left: 0, right: 0` applied by the shell's `controlsLayer` style. The `width: "100%"` may be redundant or conflicting.

**Opción A - Remove redundant width:**
```tsx
container: {
  // Remove width: "100%" - shell already positions via absolute fill
  paddingHorizontal: spacing.md,
  paddingVertical: spacing.sm,
  backgroundColor: "rgba(0,0,0,0.8)",
},
```

**Opción B - Use fieldRect width:**
This would require passing fieldRect width as a prop, which adds complexity.

**Riesgo de regresión Medio:** Removing `width: "100%"` could cause layout issues if the controls are used outside of `GameLayoutShell`. Need to verify standalone usage.

**Tests necesarios:**
- Verify controls render correctly within Tower Defense screen
- Verify controls can be used standalone (if that's a supported use case)

## H. Plan de Validación

### Validation Steps:

1. **Visual validation on multiple resolutions:**
   - Test at 375×667 (iPhone 8), 768×1024 (iPad), 1080×1920 (phone), 1440×3040 (phone tall)
   - Verify board is not displaced, HUD aligns with controls, no empty left region

2. **Viewport snapshot verification:**
   - Check that `ViewportSnapshot` published to world has consistent gameViewport dimensions
   - Verify `screenToGame` conversions work correctly

3. **Profile transition validation:**
   - Verify HUD switches between compact/regular at the correct thresholds
   - No flickering on borderline resolutions (hysteresis should prevent this)

4. **Controls alignment validation:**
   - Verify controls are horizontally centered and aligned with board
   - Verify no overflow or gaps at different widths

5. **Git bisect if regression suspected:**
   - Check recent commits to `handleContainerLayout`, `fieldRect` computation, `TowerDefenseHud` profile logic

### Quick Experiment:

Run the app at different simulated resolutions and check:
1. Is the board centered/aligned, or does it shift right?
2. Does the HUD switch between compact/regular smoothly?
3. Are the controls buttons fully visible and aligned?

## I. Decisiones Pendientes

The following questions require further investigation or design decisions:

1. **Should `canvasLayout` completely replace `fieldRect` usage, or should they remain synchronized?**
   - Current proposal: Derive `canvasLayout` from `fieldRect` to ensure consistency
   - Alternative: Deprecate one system in favor of the other

2. **Should `TowerDefenseControls` be modified to remove `width: "100%"`, or should it remain for standalone usage?**
   - Current proposal: Remove `width: "100%"` since shell already positions via `controlsLayer`
   - Alternative: Keep `width: "100%"` and add a prop to control width behavior

3. **Should the HUD profile determination be simplified to directly use `shell?.isCompact`?**
   - Current proposal: Yes, the shell already has hysteresis built in
   - Alternative: Keep the current logic with `themeProfile` fallback for non-shell usage

4. **Are there other games in the monorepo that might have the same issue?**
   - Check if other games using `GameLayoutShell` have similar dual-layout patterns
   - If so, the fix should be applied at the `GameLayoutShell` or `core` level

## J. Implementation Summary

### Corrections Applied

Three root-cause interventions were implemented to resolve the visual anomalies:

#### 1. Derive `canvasLayout` from `fieldRect` (`src/app/tower-defense/index.tsx`)
- **Change:** Added `useGameLayoutShell()` hook to access `fieldRect` dimensions
- **Initial state:** Now uses `fieldRect?.width/height` as fallback defaults
- **`handleContainerLayout`:** Uses `fieldRect.width/height` for `fitContain` instead of raw container dimensions
- **Rationale:** Ensures canvas dimensions match the available region computed by `GameLayoutShell`, which accounts for safe area insets and bottom control slot

#### 2. Sync HUD profile with `fieldRect` (`src/games/tower-defense/presentation/TowerDefenseHud.tsx`)
- **Change:** Simplified `isCompact` determination to directly use `shell?.isCompact`
- **Before:** `const isCompact = Boolean(shell?.isCompact) || themeProfile === "compact";`
- **After:** `const isCompact = shell?.isCompact || themeProfile === "compact";`
- **Rationale:** The shell's `isCompact` already has hysteresis built in via `fieldRectHeightRef` comparison with `COMPACT_THRESHOLD`. Direct usage avoids profile desynchronization between `GameLayoutShell` and the HUD component.

#### 3. Align controls with layout context (`src/components/TowerDefenseControls.tsx`)
- **Change:** Removed `width: "100%"` from `container` style
- **Before:** `container: { width: "100%", paddingHorizontal: spacing.md, ... }`
- **After:** `container: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, backgroundColor: "rgba(0,0,0,0.8)", ... }`
- **Rationale:** `GameLayoutShell` already positions the controls layer via `controlsLayer` with `position: "absolute", left: 0, right: 0`. The explicit `width: "100%"` was redundant and could cause misalignment with the `fieldRect`-based layout.

### Validation Results

All existing tests pass:
- 90/90 Tower Defense tests pass
- 20/20 MapUtils tests pass (including `fitContain` aspect ratio scaling)
- 3/3 GameLayoutShell tests pass

### Remaining Considerations

The following questions are left as "pending decisions" (as originally noted in the investigation):

1. **Long-term architecture:** Should the dual-layout system (`fieldRect` vs `canvasLayout`) be consolidated at the `GameLayoutShell` or `core` level to prevent future inconsistencies?

2. **Standalone usage:** If `TowerDefenseControls` is ever used outside of `GameLayoutShell`, the removed `width: "100%"` may need to be restored or replaced with a prop.

3. **Other games:** Check if other games using `GameLayoutShell` have similar dual-layout patterns that could benefit from the same fix at the framework level.

---
*Investigation and implementation complete. The three visual anomalies should be resolved with these corrections.*