import React, { useMemo } from "react";
import { StyleSheet, View, ViewStyle, StyleProp, useWindowDimensions } from "react-native";
import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Layer } from "./Layer";
import { OrientationGuard } from "./OrientationGuard";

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
 * Field rectangle context - the gameplay area after insets, HUD bands, and controls.
 * This is the single source of truth for renderers and layout calculations.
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
}

const GameLayoutShellContext = React.createContext<GameLayoutShellContextValue | null>(null);

export function useGameLayoutShell(): GameLayoutShellContextValue {
  const ctx = React.useContext(GameLayoutShellContext);
  if (!ctx) {
    throw new Error("useGameLayoutShell must be used within GameLayoutShell");
  }
  return ctx;
}

const COMPACT_THRESHOLD = 500;
const HYSTERESIS = 20;

function computeHudProfile(height: number, currentProfile: HudProfile): HudProfile {
  if (currentProfile === "compact") {
    return height > COMPACT_THRESHOLD + HYSTERESIS ? "regular" : "compact";
  }
  return height < COMPACT_THRESHOLD - HYSTERESIS ? "compact" : "regular";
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
  overlaySlot,
  debugSlot,
  backgroundSlot,
  missionSlot,
  hintsSlot,
  style,
}) => {
  const windowDimensions = useWindowDimensions();
  const nativeInsets = useSafeAreaInsets();

  // Web CSS env() fallback for safe area insets
  const webInsets = useMemo(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") {
      return { top: 0, right: 0, bottom: 0, left: 0 };
    }
    try {
      const style = getComputedStyle(document.documentElement);
      return {
        top: parseInt(style.getPropertyValue("--safe-area-inset-top") || "0", 10),
        right: parseInt(style.getPropertyValue("--safe-area-inset-right") || "0", 10),
        bottom: parseInt(style.getPropertyValue("--safe-area-inset-bottom") || "0", 10),
        left: parseInt(style.getPropertyValue("--safe-area-inset-left") || "0", 10),
      };
    } catch {
      return { top: 0, right: 0, bottom: 0, left: 0 };
    }
  }, []);

  // Merge insets: native takes precedence, web fills gaps
  const insets = useMemo<GameLayoutShellInsets>(() => ({
    top: nativeInsets.top || webInsets.top,
    right: nativeInsets.right || webInsets.right,
    bottom: nativeInsets.bottom || webInsets.bottom,
    left: nativeInsets.left || webInsets.left,
  }), [nativeInsets, webInsets]);

  // HUD profile state with hysteresis
  const [hudProfile, setHudProfile] = React.useState<HudProfile>("regular");

  // Update profile when fieldRect height changes (after first render)
  const fieldRectHeightRef = React.useRef<number>(0);
  
  // Compute slot heights based on profile
  const topSlotHeight = hudProfile === "compact" ? 36 : 44;
  const bottomSlotHeight = 130; // TODO: Phase 2 - measure from controlsSlot or use game token

  // Compute fieldRect
  const fieldRect = useMemo<FieldRect>(() => {
    const x = insets.left;
    const y = insets.top + topSlotHeight;
    const width = windowDimensions.width - insets.left - insets.right;
    const height = windowDimensions.height - insets.top - insets.bottom - topSlotHeight - bottomSlotHeight;
    const rect = { x, y, width: Math.max(0, width), height: Math.max(0, height) };
    fieldRectHeightRef.current = rect.height;
    return rect;
  }, [insets, windowDimensions.width, windowDimensions.height, topSlotHeight, bottomSlotHeight]);

  // Update profile based on fieldRect height (with hysteresis)
  React.useEffect(() => {
    const newProfile = computeHudProfile(fieldRectHeightRef.current, hudProfile);
    if (newProfile !== hudProfile) {
      setHudProfile(newProfile);
    }
  }, [fieldRectHeightRef.current, hudProfile]);

  // Initial profile calculation on mount
  React.useEffect(() => {
    const initialProfile = fieldRectHeightRef.current < COMPACT_THRESHOLD ? "compact" : "regular";
    if (initialProfile !== hudProfile) {
      setHudProfile(initialProfile);
    }
  }, []);

  const contextValue = useMemo<GameLayoutShellContextValue>(
    () => ({ insets, fieldRect, hudProfile }),
    [insets, fieldRect, hudProfile]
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

          {/* Standard top slots (top-left, center, top-right) */}
          {(topLeftSlot || topRightSlot || centerHudSlot) && (
            <Layer
              testID="shell-header-layer"
              level="HUD_INTERACTIVES"
              style={[
                styles.headerSlotsLayer,
                { height: topSlotHeight },
              ]}
              pointerEvents="box-none"
            >
              <View testID="slot-top-left" style={styles.topLeftSlotContainer} pointerEvents="box-none">
                {topLeftSlot}
              </View>
              <View testID="slot-center" style={styles.centerSlotContainer} pointerEvents="none">
                {centerHudSlot}
              </View>
              <View testID="slot-top-right" style={styles.topRightSlotContainer} pointerEvents="box-none">
                {topRightSlot}
              </View>
            </Layer>
          )}

          {/* Mission notification slot - below top slots */}
          {missionSlot && (
            <Layer
              testID="shell-mission-layer"
              level="HUD_INTERACTIVES"
              style={[
                styles.missionSlotLayer,
                { top: topSlotHeight + 8 },
              ]}
              pointerEvents="box-none"
            >
              <View testID="slot-mission" pointerEvents="box-none">
                {missionSlot}
              </View>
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
  headerSlotsLayer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingHorizontal: 16,
    // height set inline from profile
  },
  topLeftSlotContainer: {
    alignItems: "flex-start",
  },
  centerSlotContainer: {
    flex: 1,
    alignItems: "center",
  },
  topRightSlotContainer: {
    alignItems: "flex-end",
  },
  missionSlotLayer: {
    position: "absolute",
    left: 16,
    right: 16,
    // top set inline (topSlotHeight + 8)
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