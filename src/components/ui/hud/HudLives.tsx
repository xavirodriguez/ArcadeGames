import React from "react";
import { View, Text, StyleSheet, Platform } from "react-native";
import { useGameTheme, useHudProfile } from "@/hooks";

export interface HudLivesProps {
  /** Current number of lives */
  lives: number;
  /** Maximum possible lives (for inactive icons) */
  maxLives: number;
  /** Maximum visible icons before showing overflow (default from tokens) */
  maxVisible?: number;
  /** Custom icon component for each life */
  icon: React.ReactNode;
  /** Opacity for inactive life icons (default 0.25) */
  inactiveOpacity?: number;
  /** Accessibility label override */
  accessibilityLabel?: string;
}

const DEFAULT_MAX_VISIBLE = 3;
const DEFAULT_INACTIVE_OPACITY = 0.25;

export const HudLives: React.FC<HudLivesProps> = ({
  lives,
  maxLives,
  maxVisible = DEFAULT_MAX_VISIBLE,
  icon,
  inactiveOpacity = DEFAULT_INACTIVE_OPACITY,
  accessibilityLabel,
}) => {
  const { tokens, accentColors } = useGameTheme();
  const profile = useHudProfile();

  const safeLives = Math.max(0, Math.min(lives, maxLives));
  const visibleCount = Math.min(maxVisible, Math.max(safeLives, Math.min(maxLives, maxVisible)));
  const overflow = safeLives > maxVisible;

  const iconSize = tokens.hud.iconSizes[profile];
  const iconGap = tokens.hud.spacing[profile];

  return (
    <View
      style={[
        styles.container,
        { gap: iconGap },
      ]}
      accessible
      accessibilityRole="text"
      accessibilityLabel={accessibilityLabel ?? `${safeLives} lives remaining of ${maxLives}`}
    >
      <View style={styles.icons}>
        {Array.from({ length: visibleCount }, (_, i) => (
          <View
            key={i}
            style={[
              styles.iconWrapper,
              { width: iconSize, height: iconSize },
              i >= safeLives && { opacity: inactiveOpacity },
            ]}
          >
            {icon}
          </View>
        ))}
        {overflow && (
          <Text
            style={[
              styles.overflow,
              { fontSize: tokens.hud.typography.micro[profile], color: accentColors.primary },
            ]}
          >
            ×{safeLives}
          </Text>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
  },
  icons: {
    flexDirection: "row",
    alignItems: "center",
  },
  iconWrapper: {
    justifyContent: "center",
    alignItems: "center",
  },
  overflow: {
    fontWeight: "700",
    marginLeft: 2,
    includeFontPadding: false,
  },
});