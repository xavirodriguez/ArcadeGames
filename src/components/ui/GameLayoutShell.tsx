import React, { useMemo } from "react";
import { LayoutChangeEvent, StyleSheet, View, ViewStyle, StyleProp, useWindowDimensions } from "react-native";
import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Layer } from "./Layer";
import { OrientationGuard } from "./OrientationGuard";
import { HudAlertRail } from "./hud/HudAlertRail";

export interface GameLayoutShellProps {
  /** Top left slot (e.g., BackButton or lives counter) */
  topLeftSlot?: React.ReactNode;
  /** Top right slot (e.g., Pause button) */
  topRightSlot?: React.ReactNode;
  /** Center HUD slot (e.g., Score, High Score, Combo) */
  centerHudSlot?: React.ReactNode;
  /** Complete custom HUD slot (e.g., GameUI or SpaceInvadersUI) */
  hudSlot?: React.ReactNode;
  /** Main canvas rendering area (CanvasRenderer) */
  canvasSlot?: React.ReactNode;
  /** In-game touch controls layer (VirtualJoystick, action buttons) */
  controlsSlot?: React.ReactNode;
  /** Optional reserved height (px) for the bottom controls strip (defaults to 130) */
  controlsReservedHeight?: number;
  /** Overlay layer (Pause overlay, Game Over, Daily Results, Comms) */
  overlaySlot?: React.ReactNode;
  /** Engine debug overlay slot */
  debugSlot?: React.ReactNode;
  /** Optional background element (e.g. RadialBackground) */
  backgroundSlot?: React.ReactNode;
  /** Mission notification slot (below center HUD) */
  missionSlot?: React.ReactNode;
  /** Keyboard hints slot (web only, bottom center) */
  hintsSlot?: React.ReactNode;
  /** Style override for the root container */
  style?: StyleProp<ViewStyle>;
  /** Fallback children rendered inside the inset container when used as a context provider. */
  children?: React.ReactNode;
}

/**
 * Insets context - provides safe area insets computed once by the shell.
 * Consumers should use this instead of calling useSafeAreaInsets directly.
 */
export interface GameLayoutShellInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export const GameLayoutShellInsetsContext = React.createContext<GameLayoutShellInsets | null>(null);

/**
 * Field rectangle in inset-container-local coordinates.
 * Safe-area insets have already been applied by the parent inset container and
 * must not be added again to this rectangle.
 */
export interface FieldRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const GameLayoutShellFieldRectContext = React.createContext<FieldRect | null>(null);

/**
 * Hook to access safe area insets computed by GameLayoutShell.
 * Throws if used outside GameLayoutShell.
 */
export function useGameLayoutInsets(): GameLayoutShellInsets {
  const ctx = React.useContext(GameLayoutShellInsetsContext);
  if (!ctx) {
    throw new Error("useGameLayoutInsets must be used within GameLayoutShell");
  }
  return ctx;
}

/**
 * Hook to access the field rectangle computed by GameLayoutShell.
 * Throws if used outside GameLayoutShell.
 */
export function useFieldRect(): FieldRect {
  const ctx = React.useContext(GameLayoutShellFieldRectContext);
  if (!ctx) {
    throw new Error("useFieldRect must be used within GameLayoutShell");
  }
  return ctx;
}

type HudProfile = "compact" | "regular";

interface GameLayoutShellContextValue {
  insets: GameLayoutShellInsets;
  fieldRect: FieldRect;
  hudProfile: HudProfile;
  isCompact: boolean;
}

const GameLayoutShellContext = React.createContext<GameLayoutShellContextValue | null>(null);

export function useGameLayoutShell(): GameLayoutShellContextValue {
  const ctx = React.useContext(GameLayoutShellContext);
  if (!ctx) {
    throw new Error("useGameLayoutShell must be used within GameLayoutShell");
  }
  return ctx;
}

/**
 * Optional variant returning null outside GameLayoutShell so standalone HUD tests keep working.
 */
export function useOptionalGameLayoutShell(): GameLayoutShellContextValue | null {
  return React.useContext(GameLayoutShellContext);
}

/**
 * Parses a CSS safe-area inset value ("16px", "0", ...) into a finite,
 * non-negative number. Missing, empty, non-numeric ("auto") or negative values
 * resolve to 0 so they can never propagate NaN into fieldRect geometry.
 */
export function parseSafeAreaInset(value: string | null | undefined): number {
  const parsed = parseFloat(value ?? "");
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

const COMPACT_THRESHOLD = 500;
const HYSTERESIS = 20;
const HEADER_HORIZONTAL_PADDING = 32;
const HEADER_MIN_GAP = 16;
const HEADER_MIN_CENTER_WIDTH = 120;
const DEFAULT_BOTTOM_SLOT_HEIGHT = 130;

/**
 * Resolves the bottom controls strip height, falling back to the default 130px
 * when a game does not provide a finite non-negative token.
 */
export function resolveBottomSlotHeight(controlsReservedHeight?: number): number {
  if (
    typeof controlsReservedHeight === "number" &&
    Number.isFinite(controlsReservedHeight) &&
    controlsReservedHeight >= 0
  ) {
    return controlsReservedHeight;
  }
  return DEFAULT_BOTTOM_SLOT_HEIGHT;
}

function computeHudProfile(height: number, currentProfile: HudProfile): HudProfile {
  if (currentProfile === "compact") {
    return height > COMPACT_THRESHOLD + HYSTERESIS ? "regular" : "compact";
  }
  return height < COMPACT_THRESHOLD - HYSTERESIS ? "compact" : "regular";
}

/**
 * Determines if the top header row has insufficient horizontal room for its active slots,
 * applying hysteresis to avoid compact/regular flickering on borderline widths.
 */
export function resolveHeaderOverflowCompact(
  rowWidth: number,
  leftWidth: number,
  centerSlotWidth: number,
  rightWidth: number,
  hasCenterSlot: boolean,
  currentOverflow: boolean
): boolean {
  if (rowWidth <= 0) {
    return currentOverflow;
  }
  const usableWidth = Math.max(0, rowWidth - HEADER_HORIZONTAL_PADDING);
  const centerReserve = hasCenterSlot ? HEADER_MIN_CENTER_WIDTH : 0;
  const requiredWidth = leftWidth + rightWidth + centerReserve + HEADER_MIN_GAP;

  if (!currentOverflow) {
    return requiredWidth > usableWidth || (hasCenterSlot && centerSlotWidth > 0 && centerSlotWidth < HEADER_MIN_CENTER_WIDTH);
  }
  return requiredWidth + HEADER_MIN_GAP > usableWidth || (hasCenterSlot && centerSlotWidth > 0 && centerSlotWidth < HEADER_MIN_CENTER_WIDTH + HEADER_MIN_GAP);
}

/**
 * GameLayoutShell unifies HUD slots, controls, canvas, and overlays across arcade screens
 * while enforcing declarative layer ordering through <Layer level={...}>.
 * Computes safe area insets (native + web CSS env fallback), fieldRect, and HUD profile once.
 */
export const GameLayoutShell: React.FC<GameLayoutShellProps> = ({
  topLeftSlot,
  topRightSlot,
  centerHudSlot,
  hudSlot,
  canvasSlot,
  controlsSlot,
  controlsReservedHeight,
  overlaySlot,
  debugSlot,
  backgroundSlot,
  missionSlot,
  hintsSlot,
  style,
  children,
}) => {
  const windowDimensions = useWindowDimensions();
  const nativeInsets = useSafeAreaInsets();

  // Web CSS env() fallback for safe area insets.
  // Re-read on every window dimension change: device rotation, browser chrome
  // showing/hiding, or a window resize can move or change the safe area, and a
  // mount-only read would keep stale insets forever.
  const webInsets = useMemo(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") {
      return { top: 0, right: 0, bottom: 0, left: 0 };
    }
    try {
      const style = getComputedStyle(document.documentElement);
      return {
        top: parseSafeAreaInset(style.getPropertyValue("--safe-area-inset-top")),
        right: parseSafeAreaInset(style.getPropertyValue("--safe-area-inset-right")),
        bottom: parseSafeAreaInset(style.getPropertyValue("--safe-area-inset-bottom")),
        left: parseSafeAreaInset(style.getPropertyValue("--safe-area-inset-left")),
      };
    } catch {
      return { top: 0, right: 0, bottom: 0, left: 0 };
    }
  }, [windowDimensions.width, windowDimensions.height]);

  // Merge insets: native takes precedence, web fills gaps
  const insets = useMemo<GameLayoutShellInsets>(() => ({
    top: nativeInsets.top || webInsets.top,
    right: nativeInsets.right || webInsets.right,
    bottom: nativeInsets.bottom || webInsets.bottom,
    left: nativeInsets.left || webInsets.left,
  }), [nativeInsets, webInsets]);

  // HUD profile state with hysteresis
  const [hudProfile, setHudProfile] = React.useState<HudProfile>("regular");
  const [headerWidths, setHeaderWidths] = React.useState<{
    row: number;
    left: number;
    center: number;
    right: number;
  }>({ row: 0, left: 0, center: 0, right: 0 });
  const [headerOverflowCompact, setHeaderOverflowCompact] = React.useState<boolean>(false);

  // Update profile when fieldRect height changes (after first render)
  const fieldRectHeightRef = React.useRef<number>(0);

  const handleRowLayout = React.useCallback((e: LayoutChangeEvent) => {
    const nextWidth = e.nativeEvent.layout.width;
    setHeaderWidths((prev) => (Math.abs(prev.row - nextWidth) < 1 ? prev : { ...prev, row: nextWidth }));
  }, []);

  const handleLeftLayout = React.useCallback((e: LayoutChangeEvent) => {
    const nextWidth = e.nativeEvent.layout.width;
    setHeaderWidths((prev) => (Math.abs(prev.left - nextWidth) < 1 ? prev : { ...prev, left: nextWidth }));
  }, []);

  const handleCenterLayout = React.useCallback((e: LayoutChangeEvent) => {
    const nextWidth = e.nativeEvent.layout.width;
    setHeaderWidths((prev) => (Math.abs(prev.center - nextWidth) < 1 ? prev : { ...prev, center: nextWidth }));
  }, []);

  const handleRightLayout = React.useCallback((e: LayoutChangeEvent) => {
    const nextWidth = e.nativeEvent.layout.width;
    setHeaderWidths((prev) => (Math.abs(prev.right - nextWidth) < 1 ? prev : { ...prev, right: nextWidth }));
  }, []);

  React.useEffect(() => {
    const nextOverflow = resolveHeaderOverflowCompact(
      headerWidths.row,
      headerWidths.left,
      headerWidths.center,
      headerWidths.right,
      Boolean(centerHudSlot),
      headerOverflowCompact
    );
    if (nextOverflow !== headerOverflowCompact) {
      setHeaderOverflowCompact(nextOverflow);
    }
  }, [headerWidths, centerHudSlot, headerOverflowCompact]);

  const isCompact = hudProfile === "compact" || headerOverflowCompact;
  
  // Compute slot heights based on profile
  const topSlotHeight = hudProfile === "compact" ? 36 : 44;
  const hasControlsSlot = Boolean(controlsSlot);
  const bottomSlotHeight =
    !hasControlsSlot && controlsReservedHeight === undefined
      ? 0
      : resolveBottomSlotHeight(controlsReservedHeight);

  // insetContainer has already applied all safe-area insets. Keep fieldRect
  // local to that parent; only the header band remains as a local offset.
  const fieldRect = useMemo<FieldRect>(() => {
    const x = 0;
    const y = topSlotHeight;
    const width = windowDimensions.width - insets.left - insets.right;
    const height = windowDimensions.height - insets.top - insets.bottom - topSlotHeight - bottomSlotHeight;
    const rect = { x, y, width: Math.max(0, width), height: Math.max(0, height) };
    fieldRectHeightRef.current = rect.height;
    return rect;
  }, [insets, windowDimensions.width, windowDimensions.height, topSlotHeight, bottomSlotHeight]);

  // Update profile based on fieldRect height (with hysteresis).
  // Depend on the rendered height value, not a ref: refs do not participate in
  // dependency comparison and hide real dependencies from readers and linters.
  React.useEffect(() => {
    const newProfile = computeHudProfile(fieldRect.height, hudProfile);
    if (newProfile !== hudProfile) {
      setHudProfile(newProfile);
    }
  }, [fieldRect.height, hudProfile]);

  // Initial profile calculation on mount
  React.useEffect(() => {
    const initialProfile = fieldRectHeightRef.current < COMPACT_THRESHOLD ? "compact" : "regular";
    if (initialProfile !== hudProfile) {
      setHudProfile(initialProfile);
    }
  }, []);

  const contextValue = useMemo<GameLayoutShellContextValue>(
    () => ({ insets, fieldRect, hudProfile, isCompact }),
    [insets, fieldRect, hudProfile, isCompact]
  );

  return (
    <GameLayoutShellInsetsContext.Provider value={insets}>
    <GameLayoutShellFieldRectContext.Provider value={fieldRect}>
    <GameLayoutShellContext.Provider value={contextValue}>
    <OrientationGuard>
      <View style={[styles.container, style]}>
        {backgroundSlot}

        {/* Apply insets ONCE - single container for all slots */}
        <View
          testID="shell-inset-container"
          style={[
            styles.insetContainer,
            {
              top: insets.top,
              left: insets.left,
              right: insets.right,
              bottom: insets.bottom,
            } as ViewStyle,
          ]}
        >
          {/* Canvas rendering layer - fills fieldRect */}
          {canvasSlot && (
            <Layer testID="shell-canvas-layer" level="CANVAS" style={styles.layerFill} pointerEvents="auto">
              <View testID="slot-canvas" style={styles.layerFill} pointerEvents="box-none">
                {canvasSlot}
              </View>
            </Layer>
          )}

          {/* Custom HUD Surface - fills fieldRect */}
          {hudSlot && (
            <Layer level="HUD_SURFACE" style={styles.hudSurfaceLayer} pointerEvents="box-none">
              {hudSlot}
            </Layer>
          )}

          {/* Flow header column: top row (top-left, center, top-right) + contextual alert rail */}
          {(topLeftSlot || topRightSlot || centerHudSlot || missionSlot) && (
            <Layer
              testID="shell-header-layer"
              level="HUD_INTERACTIVES"
              style={styles.headerColumnLayer}
              pointerEvents="box-none"
            >
              {(topLeftSlot || topRightSlot || centerHudSlot) && (
                <View
                  style={[styles.headerTopRow, { minHeight: topSlotHeight }]}
                  pointerEvents="box-none"
                  onLayout={handleRowLayout}
                >
                  <View
                    testID="slot-top-left"
                    style={styles.topLeftSlotContainer}
                    pointerEvents="box-none"
                    onLayout={handleLeftLayout}
                  >
                    {topLeftSlot}
                  </View>
                  <View
                    testID="slot-center"
                    style={styles.centerSlotContainer}
                    pointerEvents="none"
                    onLayout={handleCenterLayout}
                  >
                    {centerHudSlot}
                  </View>
                  <View
                    testID="slot-top-right"
                    style={styles.topRightSlotContainer}
                    pointerEvents="box-none"
                    onLayout={handleRightLayout}
                  >
                    {topRightSlot}
                  </View>
                </View>
              )}

              {missionSlot && (
                <View
                  testID="shell-mission-layer"
                  style={styles.missionSlotLayer}
                  pointerEvents="box-none"
                >
                  <HudAlertRail
                    testID="slot-mission"
                    compact={isCompact}
                    maxVisible={isCompact ? 1 : 2}
                    style={styles.missionRail}
                  >
                    {missionSlot}
                  </HudAlertRail>
                </View>
              )}
            </Layer>
          )}

          {/* Touch controls layer - anchored to bottom of fieldRect */}
          {controlsSlot && (
            <Layer
              testID="shell-controls-layer"
              level="CONTROLS"
              style={[
                styles.controlsLayer,
                { height: bottomSlotHeight },
              ]}
              pointerEvents="box-none"
            >
              <View testID="slot-controls" style={styles.layerFill} pointerEvents="box-none">
                {controlsSlot}
              </View>
            </Layer>
          )}

          {/* Keyboard hints slot (web only) - bottom center */}
          {hintsSlot && Platform.OS === "web" && (
            <Layer level="HUD_INTERACTIVES" style={styles.hintsSlotLayer} pointerEvents="none">
              {hintsSlot}
            </Layer>
          )}

          {/* Overlays layer (Pause, Game Over, Modals) - full fieldRect */}
          {overlaySlot && (
            <Layer level="MODAL_OVERLAY" style={styles.layerFill} pointerEvents="box-none">
              {overlaySlot}
            </Layer>
          )}

          {/* Debug Overlay layer - full fieldRect */}
          {debugSlot && (
            <Layer level="DEBUG_OVERLAY" style={styles.layerFill} pointerEvents="box-none">
              {debugSlot}
            </Layer>
          )}

          {/* Fallback children (context-provider usage without slots) */}
          {children}
        </View>
      </View>
    </OrientationGuard>
    </GameLayoutShellContext.Provider>
    </GameLayoutShellFieldRectContext.Provider>
    </GameLayoutShellInsetsContext.Provider>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    position: "relative",
    width: "100%",
    height: "100%",
  },
  insetContainer: {
    position: "absolute",
    // top, left, right, bottom set inline from insets
  },
  layerFill: {
    ...StyleSheet.absoluteFill,
  },
  hudSurfaceLayer: {
    ...StyleSheet.absoluteFill,
  },
  headerColumnLayer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "column",
    alignItems: "stretch",
  },
  headerTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingHorizontal: 16,
    // minHeight set inline from profile
  },
  topLeftSlotContainer: {
    alignItems: "flex-start",
    flexShrink: 0,
  },
  centerSlotContainer: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
  },
  topRightSlotContainer: {
    alignItems: "flex-end",
    flexShrink: 0,
  },
  missionSlotLayer: {
    width: "100%",
    paddingHorizontal: 16,
    alignItems: "center",
  },
  missionRail: {
    marginTop: 8,
  },
  controlsLayer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    // height set inline from bottomSlotHeight
  },
  hintsSlotLayer: {
    position: "absolute",
    bottom: 12,
    left: 0,
    right: 0,
    alignItems: "center",
  },
});

export type { HudProfile };