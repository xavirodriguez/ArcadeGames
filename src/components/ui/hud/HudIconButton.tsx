import React from "react";
import { TouchableOpacity, View, StyleSheet } from "react-native";
import { useGameTheme, useHudProfile } from "@/hooks";
import { HUD_ACCENT_TOKENS, HUD_SURFACE_TOKENS } from "@/theme";

export type HudIconButtonVariant = "primary" | "secondary" | "pause";

export interface HudIconButtonProps {
  icon: React.ReactNode;
  onPress: () => void;
  accessibilityLabel: string;
  accessibilityHint?: string;
  size?: number;
  variant?: HudIconButtonVariant;
  hitSlop?: { top: number; bottom: number; left: number; right: number };
}

export const HudIconButton: React.FC<HudIconButtonProps> = ({
  icon,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  size,
  variant = "primary",
  hitSlop = { top: 8, bottom: 8, left: 8, right: 8 },
}) => {
  const { tokens, accentColors } = useGameTheme();
  const profile = useHudProfile();

  const buttonSize = size ?? tokens.hud.interaction.minimumHitTarget;

  const bgColor = variant === "pause"
    ? HUD_SURFACE_TOKENS.scrim30
    : variant === "secondary"
    ? HUD_ACCENT_TOKENS.cyanSurface10
    : HUD_ACCENT_TOKENS.cyanSurface15;

  const borderColor = variant === "pause"
    ? "transparent"
    : variant === "secondary"
    ? accentColors.secondary
    : accentColors.primary;

  return (
    <TouchableOpacity
      style={[
        styles.button,
        { width: buttonSize, height: buttonSize, backgroundColor: bgColor, borderColor },
      ]}
      onPress={onPress}
      hitSlop={hitSlop}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
    >
      <View style={styles.iconContainer}>{icon}</View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  iconContainer: {
    justifyContent: "center",
    alignItems: "center",
  },
});