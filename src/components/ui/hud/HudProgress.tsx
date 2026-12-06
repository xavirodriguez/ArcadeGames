import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, Animated } from "react-native";
import { useGameTheme, useHudProfile, useReduceMotion } from "@/hooks";
import { HUD_SURFACE_TOKENS } from "@/theme";

export type HudProgressVariant = "linear" | "segmented";

export interface HudProgressProps {
  /** Current value (0 to max) */
  value: number;
  /** Maximum value */
  max: number;
  /** Visual variant */
  variant: HudProgressVariant;
  /** Base color for the progress fill */
  color: string;
  /** Optional label text */
  label?: string;
  /** Width for linear variant (default 120) */
  width?: number;
  /** Number of segments for segmented variant (default 10) */
  segments?: number;
  /** Critical threshold (0-1, default from tokens 0.25) */
  criticalThreshold?: number;
  /** Accessibility label override */
  accessibilityLabel?: string;
}

const DEFAULT_WIDTH = 120;
const DEFAULT_SEGMENTS = 10;
const INTERPOLATION_DURATION = 100; // ms

export const HudProgress: React.FC<HudProgressProps> = ({
  value,
  max,
  variant,
  color,
  label,
  width = DEFAULT_WIDTH,
  segments = DEFAULT_SEGMENTS,
  criticalThreshold,
  accessibilityLabel,
}) => {
  const { tokens, reduceMotion: themeReduceMotion } = useGameTheme();
  const profile = useHudProfile();
  const reduceMotion = useReduceMotion() || themeReduceMotion;

  const threshold = criticalThreshold ?? tokens.hud.criticalThreshold;
  const clampedRatio = Math.max(0, Math.min(1, max > 0 ? value / max : 0));
  const isCritical = clampedRatio <= threshold && clampedRatio > 0;

  // Interpolated display ratio for smooth transitions
  const [displayPercentage, setDisplayPercentage] = useState(Math.round(clampedRatio * 100));
  const animatedValue = React.useRef(new Animated.Value(clampedRatio)).current;

  useEffect(() => {
    const targetPercentage = Math.round(clampedRatio * 100);
    if (reduceMotion) {
      animatedValue.setValue(clampedRatio);
      setDisplayPercentage(targetPercentage);
      return;
    }
    Animated.timing(animatedValue, {
      toValue: clampedRatio,
      duration: INTERPOLATION_DURATION,
      easing: (t) => t, // linear
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (finished) {
        setDisplayPercentage(targetPercentage);
      }
    });
  }, [clampedRatio, reduceMotion, animatedValue]);

  const percentage = displayPercentage;

  const accessibilityValue = { min: 0, max: 100, now: percentage };
  const a11yLabel = accessibilityLabel ?? (label ? `${label} ${percentage}%` : `${percentage}%`);

  if (variant === "linear") {
    return (
      <View style={styles.linearContainer} accessibilityRole="progressbar" accessibilityValue={accessibilityValue} accessibilityLabel={a11yLabel}>
        {label && <Text style={[styles.label, { fontSize: tokens.hud.typography.micro[profile], color: tokens.colors.textSecondary }]}>{label}</Text>}
        <View style={[styles.track, { width }]}>
          <Animated.View
            style={[
              styles.fill,
              {
                width: `${percentage}%`,
                backgroundColor: isCritical ? tokens.hud.surfaces.criticalBackground : color,
              },
            ]}
          />
        </View>
        {isCritical && !reduceMotion && <CriticalPulse color={color} />}
      </View>
    );
  }

  // Segmented variant
  const segmentWidth = (width - (segments - 1) * 2) / segments;
  const displayRatioForSegments = percentage / 100;

  return (
    <View style={styles.segmentedContainer} accessibilityRole="progressbar" accessibilityValue={accessibilityValue} accessibilityLabel={a11yLabel}>
      {label && <Text style={[styles.label, { fontSize: tokens.hud.typography.micro[profile], color: tokens.colors.textSecondary }]}>{label}</Text>}
      <View style={styles.segments}>
        {Array.from({ length: segments }, (_, i) => {
          const segmentThreshold = (i + 1) / segments;
          const isFilled = displayRatioForSegments >= segmentThreshold;
          const isCriticalSegment = !isFilled && segmentThreshold <= threshold;
          return (
            <View
              key={i}
              style={[
                styles.segment,
                { width: segmentWidth },
                isFilled
                  ? { backgroundColor: color }
                  : isCriticalSegment
                  ? { backgroundColor: HUD_SURFACE_TOKENS.overlayWhite08, borderColor: tokens.hud.glow.warning, borderWidth: 1 }
                  : { backgroundColor: HUD_SURFACE_TOKENS.overlayWhite10 },
              ]}
            />
          );
        })}
      </View>
    </View>
  );
};

/** Subtle pulse animation for critical state */
function CriticalPulse({ color }: { color: string }) {
  const scale = React.useRef(new Animated.Value(1)).current;
  const opacity = React.useRef(new Animated.Value(0.5)).current;

  React.useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(scale, { toValue: 1.05, duration: 800, easing: (t) => t, useNativeDriver: false }),
          Animated.timing(opacity, { toValue: 1, duration: 800, easing: (t) => t, useNativeDriver: false }),
        ]),
        Animated.parallel([
          Animated.timing(scale, { toValue: 1, duration: 800, easing: (t) => t, useNativeDriver: false }),
          Animated.timing(opacity, { toValue: 0.5, duration: 800, easing: (t) => t, useNativeDriver: false }),
        ]),
      ])
    ).start();
  }, [scale, opacity]);

  return (
    <Animated.View
      style={[
        styles.criticalPulse,
        {
          transform: [{ scale }],
          opacity,
          borderColor: color,
        },
      ]}
      pointerEvents="none"
    />
  );
}

const styles = StyleSheet.create({
  linearContainer: {
    alignItems: "flex-start",
  },
  label: {
    marginBottom: 2,
  },
  track: {
    height: 4,
    borderRadius: 2,
    backgroundColor: HUD_SURFACE_TOKENS.overlayWhite10,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: 2,
  },
  criticalPulse: {
    position: "absolute",
    top: -2,
    left: -2,
    right: -2,
    bottom: -2,
    borderRadius: 4,
    borderWidth: 1,
    pointerEvents: "none",
  },
  segmentedContainer: {
    alignItems: "flex-start",
  },
  segments: {
    flexDirection: "row",
    gap: 2,
  },
  segment: {
    height: 6,
    borderRadius: 1,
  },
});