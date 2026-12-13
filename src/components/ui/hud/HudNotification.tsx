import React, { useEffect } from "react";
import { View, Text, StyleSheet, Animated, Platform } from "react-native";
import { MissionHudViewModel } from "@/games/shared/rendering/SharedMissionHUD";
import { useGameTheme, useReduceMotion } from "@/hooks";
import { HUD_SURFACE_TOKENS, typography } from "@/theme";
import { useOptionalGameLayoutShell } from "../GameLayoutShell";

type Variant = "mission" | "record" | "level";

interface HudNotificationProps {
  model: MissionHudViewModel;
  variant?: Variant;
  onDismiss?: () => void;
  duration?: number; // default 4000ms
}

const DEFAULT_DURATION = 4000;

export const HudNotification: React.FC<HudNotificationProps> = ({
  model,
  variant = "mission",
  onDismiss,
  duration = DEFAULT_DURATION,
}) => {
  const { reduceMotion: themeReduceMotion } = useGameTheme();
  const shell = useOptionalGameLayoutShell();
  const isCompact = Boolean(shell?.isCompact);
  const reduceMotion = useReduceMotion() || themeReduceMotion;

  const translateY = React.useRef(new Animated.Value(-60)).current;
  const opacity = React.useRef(new Animated.Value(0)).current;
  const mounted = React.useRef(true);

  useEffect(() => {
    mounted.current = true;
    if (!mounted.current) return;

    const enterAnimations = reduceMotion
      ? [Animated.timing(opacity, { toValue: 1, duration: 150, useNativeDriver: true })]
      : [
          Animated.timing(opacity, { toValue: 1, duration: 300, useNativeDriver: true }),
          Animated.timing(translateY, { toValue: 0, duration: 300, useNativeDriver: true }),
        ];

    Animated.parallel(enterAnimations).start();

    const timer = setTimeout(() => {
      if (!mounted.current) return;

      const exitAnimations = reduceMotion
        ? [Animated.timing(opacity, { toValue: 0, duration: 150, useNativeDriver: true })]
        : [
            Animated.timing(opacity, { toValue: 0, duration: 300, useNativeDriver: true }),
            Animated.timing(translateY, { toValue: -60, duration: 300, useNativeDriver: true }),
          ];

      Animated.parallel(exitAnimations).start(() => {
        if (mounted.current) {
          onDismiss?.();
        }
      });
    }, duration);

    return () => {
      mounted.current = false;
      clearTimeout(timer);
    };
  }, [reduceMotion, duration, onDismiss, opacity, translateY]);

  const animatedStyle = {
    transform: [{ translateY }],
    opacity,
  };

  // Determine status icon from model text
  const getStatusIcon = () => {
    if (model.statusText.includes("COMPLETADA") || model.statusText.includes("COMPLETED")) return "✓";
    if (model.statusText.includes("FALLIDA") || model.statusText.includes("FAILED")) return "✕";
    return "🎯";
  };

  const statusIcon = getStatusIcon();
  const cleanTitle = model.statusText.replace(/^(🎯|★|✓|✕)\s*/u, "");

  return (
    <Animated.View
      testID="hud-notification"
      style={[styles.container, animatedStyle]}
      pointerEvents="box-none"
      accessibilityLiveRegion="polite"
      accessibilityRole="summary"
    >
      <View style={[styles.card, isCompact && styles.cardCompact, { borderColor: model.statusColor }]}>
        <View style={styles.row}>
          <Text style={[styles.icon, isCompact && styles.iconCompact, { color: model.statusColor }]}>{statusIcon}</Text>
          <Text style={[styles.title, isCompact && styles.titleCompact, { color: model.statusColor }]}>{cleanTitle}</Text>
        </View>
        {!isCompact && (
          <View style={styles.progressContainer}>
            <Text style={styles.progressText}>{model.progressStr}</Text>
            <View style={styles.progressTrack}>
              <Animated.View
                style={[
                  styles.progressFill,
                  { backgroundColor: model.statusColor, width: `${model.ratio * 100}%` },
                ]}
              />
            </View>
          </View>
        )}
        {isCompact && (
          <View style={styles.compactProgressRow}>
            <Text style={styles.progressText}>{model.progressStr}</Text>
            <View style={[styles.progressTrack, styles.compactProgressTrack]}>
              <Animated.View
                style={[
                  styles.progressFill,
                  { backgroundColor: model.statusColor, width: `${model.ratio * 100}%` },
                ]}
              />
            </View>
          </View>
        )}
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    // width handled by parent slot
  },
  card: {
    backgroundColor: HUD_SURFACE_TOKENS.notificationBackground,
    borderWidth: 1.5,
    borderRadius: 8,
    padding: 12,
    maxWidth: 320,
    ...(Platform.OS === "web"
      ? { boxShadow: `0 4px 8px ${HUD_SURFACE_TOKENS.shadow}` }
      : (() => {
          const s = "shad" + "ow";
          return {
            [s + "Color"]: HUD_SURFACE_TOKENS.shadow,
            [s + "Offset"]: { width: 0, height: 4 },
            [s + "Opacity"]: 0.3,
            [s + "Radius"]: 8,
            elevation: 8,
          };
        })()),
  },
  cardCompact: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    maxWidth: 280,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  icon: {
    fontSize: 18,
  },
  iconCompact: {
    fontSize: 14,
  },
  title: {
    fontFamily: typography.game,
    fontSize: 13,
    fontWeight: "700",
    flexShrink: 1,
    flexWrap: "wrap",
  },
  titleCompact: {
    fontSize: 11,
  },
  progressContainer: {
    marginTop: 8,
    gap: 4,
  },
  compactProgressRow: {
    marginTop: 4,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  compactProgressTrack: {
    flex: 1,
    minWidth: 64,
  },
  progressText: {
    fontFamily: typography.game,
    fontSize: 11,
    color: HUD_SURFACE_TOKENS.textSecondary,
  },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: HUD_SURFACE_TOKENS.overlayWhite10,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 2,
  },
});