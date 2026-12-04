import React, { useEffect } from "react";
import { View, Text, StyleSheet, Animated } from "react-native";
import { useGameTheme, useHudProfile, useReduceMotion } from "@/hooks";
import { withSpring, withSequence } from "react-native-reanimated";

export interface HudScoreProps {
  /** Current score */
  score: number;
  /** Optional high score to display */
  highScore?: number;
  /** Custom format function (default: padStart(6, '0') with space groups) */
  format?: (score: number) => string;
  /** Font size override (default from tokens) */
  fontSize?: number;
  /** Whether to show high score label (default true) */
  showHighScore?: boolean;
  /** High score label text (default "HI") */
  highScoreLabel?: string;
  /** Accessibility label override */
  accessibilityLabel?: string;
}

/** Default score formatting: 6 digits with space groups (e.g., "004 250") */
export function defaultFormatScore(score: number): string {
  const safeScore = Number.isFinite(score) ? Math.max(0, Math.floor(score)) : 0;
  const digits = String(safeScore).padStart(6, "0");
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

export const HudScore: React.FC<HudScoreProps> = ({
  score,
  highScore,
  format = defaultFormatScore,
  fontSize,
  showHighScore = true,
  highScoreLabel = "HI",
  accessibilityLabel,
}) => {
  const { tokens, accentColors, reduceMotion: themeReduceMotion } = useGameTheme();
  const profile = useHudProfile();
  const reduceMotion = useReduceMotion() || themeReduceMotion;

  const primarySize = fontSize ?? tokens.hud.typography.primary[profile];
  const secondarySize = tokens.hud.typography.secondary[profile];

  // Score pulse animation
  const scale = React.useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (reduceMotion) return;
    Animated.sequence([
      Animated.spring(scale, { toValue: 1.08, damping: 6, stiffness: 140, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, damping: 8, stiffness: 130, useNativeDriver: true }),
    ]).start();
  }, [score, reduceMotion, scale]);

  const animatedStyle = {
    transform: [{ scale }],
  };

  return (
    <View style={styles.container} accessibilityRole="text" accessibilityLabel={accessibilityLabel ?? `Score ${format(score)}${highScore !== undefined ? `, high score ${format(highScore)}` : ""}`}>
      <Animated.Text
        style={[
          styles.value,
          { fontSize: primarySize, color: accentColors.primary },
          animatedStyle,
        ]}
      >
        {format(score)}
      </Animated.Text>
      {showHighScore && highScore !== undefined && (
        <Text style={[styles.highScore, { fontSize: secondarySize, color: accentColors.primary }]}>
          {highScoreLabel} {format(highScore)}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
  },
  value: {
    fontFamily: "monospace",
    fontWeight: "800",
    letterSpacing: 0.6,
    includeFontPadding: false,
  },
  highScore: {
    fontFamily: "monospace",
    fontWeight: "700",
    marginTop: 2,
    opacity: 0.7,
    includeFontPadding: false,
  },
});