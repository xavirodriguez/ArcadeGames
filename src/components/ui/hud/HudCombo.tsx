import React, { useEffect } from "react";
import { View, Text, StyleSheet, Animated } from "react-native";
import { useGameTheme, useHudProfile, useReduceMotion } from "@/hooks";
import { withSpring, withSequence } from "react-native-reanimated";

export interface HudComboProps {
  /** Current combo multiplier */
  multiplier: number;
  /** Tier thresholds for color changes */
  tiers: number[];
  /** Maximum tier (default 16) */
  maxTier?: number;
  /** Accessibility label override */
  accessibilityLabel?: string;
}

export const HudCombo: React.FC<HudComboProps> = ({
  multiplier,
  tiers,
  maxTier = 16,
  accessibilityLabel,
}) => {
  const { tokens, reduceMotion: themeReduceMotion } = useGameTheme();
  const profile = useHudProfile();
  const reduceMotion = useReduceMotion() || themeReduceMotion;

  const scale = React.useRef(new Animated.Value(1)).current;
  const tierIndex = tiers.findIndex(t => multiplier < t);
  const currentTier = tierIndex >= 0 ? tiers[tierIndex] : maxTier;

  useEffect(() => {
    if (reduceMotion || multiplier <= 1) return;
    Animated.sequence([
      Animated.spring(scale, { toValue: 1.3, damping: 5, stiffness: 200, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, damping: 8, stiffness: 150, useNativeDriver: true }),
    ]).start();
  }, [multiplier, reduceMotion, scale]);

  if (multiplier <= 1) return null;

  const getTierColor = (tier: number): string => {
    if (tier >= 16) return "#FF006E"; // pink
    if (tier >= 8) return "#FFD700";  // gold
    if (tier >= 4) return "#F97316";  // orange
    return "#00D9FF"; // cyan
  };

  return (
    <Animated.View
      style={{ transform: [{ scale }] }}
      accessibilityRole="text"
      accessibilityLabel={accessibilityLabel ?? `${multiplier}x combo`}
    >
      <View style={styles.container}>
        <Text style={[styles.multiplier, { color: getTierColor(currentTier) }]}>{multiplier}x</Text>
        <Text style={styles.label}>COMBO</Text>
      </View>
      <TierIndicator tiers={tiers} activeTier={tierIndex >= 0 ? tierIndex : tiers.length} maxTier={maxTier} />
    </Animated.View>
  );
};

function TierIndicator({ tiers, activeTier, maxTier }: { tiers: number[]; activeTier: number; maxTier: number }) {
  const { tokens } = useGameTheme();

  return (
    <View style={styles.tierRow}>
      {tiers.map((tier, index) => (
        <View
          key={tier}
          style={[
            styles.tierSegment,
            index < activeTier
              ? { backgroundColor: getTierColor(tier) }
              : { backgroundColor: "rgba(255,255,255,0.1)" },
          ]}
        />
      ))}
      {/* Max tier indicator */}
      {activeTier >= tiers.length && (
        <View style={[styles.tierSegment, { backgroundColor: getTierColor(maxTier) }]} />
      )}
    </View>
  );
}

function getTierColor(tier: number): string {
  if (tier >= 16) return "#FF006E";
  if (tier >= 8) return "#FFD700";
  if (tier >= 4) return "#F97316";
  return "#00D9FF";
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  multiplier: {
    fontFamily: "monospace",
    fontSize: 18,
    fontWeight: "800",
    includeFontPadding: false,
  },
  label: {
    fontFamily: "monospace",
    fontSize: 8,
    fontWeight: "700",
    opacity: 0.7,
    includeFontPadding: false,
  },
  tierRow: {
    flexDirection: "row",
    gap: 2,
    marginLeft: 4,
  },
  tierSegment: {
    width: 6,
    height: 6,
    borderRadius: 1,
  },
});