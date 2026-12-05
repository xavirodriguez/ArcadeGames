import React from "react";
import { View, Text, StyleSheet, Animated } from "react-native";
import { useGameTheme } from "@/hooks";
import { semanticColors, HUD_SURFACE_TOKENS } from "@/theme";

interface LevelUpOverlayProps {
  text: string;
}

export const LevelUpOverlay: React.FC<LevelUpOverlayProps> = ({ text }) => {
  const { tokens } = useGameTheme();

  return (
    <Animated.View style={styles.levelUpOverlay} pointerEvents="none">
      <Text style={styles.levelUpKicker}>NAVIGATION UPDATE</Text>
      <Text style={styles.levelUpText}>{text}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  levelUpOverlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "transparent",
  },
  levelUpKicker: {
    color: HUD_SURFACE_TOKENS.textSecondary,
    fontFamily: "monospace",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 2,
    marginBottom: 6,
  },
  levelUpText: {
    color: semanticColors.system,
    fontFamily: "sans-serif-condensed",
    fontSize: 48,
    fontWeight: "900",
    letterSpacing: 4,
  },
});

export default LevelUpOverlay;