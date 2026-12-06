import React, { useEffect } from "react";
import { View, Text, StyleSheet, Animated, Platform } from "react-native";
import { MissionHudViewModel } from "@/games/shared/rendering/SharedMissionHUD";
import { useGameTheme, useReduceMotion } from "@/hooks";
import { HUD_SURFACE_TOKENS } from "@/theme";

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
  const { tokens, reduceMotion: themeReduceMotion } = useGameTheme();
  const reduceMotion = useReduceMotion() || themeReduceMotion;

  const translateY = React.useRef(new Animated.Value(-60)).current;
  const opacity = React.useRef(new Animated.Value(0)).current;
  const mounted = React.useRef(true);

  useEffect(() => {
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

  return (
    <Animated.View style={[styles.container, animatedStyle]} pointerEvents="box-none" accessibilityLiveRegion="polite" accessibilityRole="summary">
      <View style={[styles.card, { borderColor: model.statusColor }]}>
        <View style={styles.row}>
          <Text style={[styles.icon, { color: model.statusColor }]}>{statusIcon}</Text>
          <Text style={[styles.title, { color: model.statusColor }]}>{model.statusText}</Text>
        </View>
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
    shadowColor: HUD_SURFACE_TOKENS.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  icon: {
    fontSize: 18,
  },
  title: {
    fontFamily: "monospace",
    fontSize: 13,
    fontWeight: "700",
    flex: 1,
    flexWrap: "wrap",
  },
  progressContainer: {
    marginTop: 8,
    gap: 4,
  },
  progressText: {
    fontFamily: "monospace",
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