import React from "react";
import { TouchableOpacity, Text, StyleSheet, StyleProp, ViewStyle } from "react-native";
import { router } from "expo-router";
import { colors, typography, radius, COLORS, HUD_ACCENT_TOKENS, DEFAULT_HUD_TOKENS } from "@/theme";
import { hapticSelection } from "@/utils/haptics";
import { useTranslation } from "@/hooks/useTranslation";
import { usePressedButton } from "@/hooks/usePressedButton";

interface BackButtonProps {
  label?: string;
  onPress?: () => void;
  accessibilityHint?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export const BackButton: React.FC<BackButtonProps> = ({
  label,
  onPress,
  accessibilityHint,
  accessibilityLabel,
  style,
}) => {
  const { t } = useTranslation();
  const displayLabel = label || t?.common?.menu || "Menu";
  const defaultHint = accessibilityHint || t?.accessibility?.close_button_hint || "Returns to the previous screen";
  const defaultLabel = accessibilityLabel || `${t?.common?.back || "Back"} - ${displayLabel}`;

  const handlePress = () => {
    hapticSelection();
    if (onPress) {
      onPress();
    } else {
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace("/");
      }
    }
  };

  const { pressProps, pressedStyle } = usePressedButton(COLORS.neonCyan);

  return (
    <TouchableOpacity
      {...pressProps} dataSet={{ hudItem: "back-button" }}
      style={[styles.backButton, pressedStyle, style]}
      onPress={handlePress}
      activeOpacity={0.7}
      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      accessibilityRole="button"
      accessibilityLabel={defaultLabel}
      accessibilityHint={defaultHint}
    >
      <Text style={styles.backButtonText}>←</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  backButton: {
    width: DEFAULT_HUD_TOKENS.interaction.minimumHitTarget,
    height: DEFAULT_HUD_TOKENS.interaction.minimumHitTarget,
    borderRadius: radius.round,
    borderWidth: 1.5,
    borderColor: colors.cyan,
    backgroundColor: HUD_ACCENT_TOKENS.cyanSurface15,
    justifyContent: "center",
    alignItems: "center",
    userSelect: "none",
  },
  backButtonText: {
    color: colors.cyan,
    fontSize: typography.sizes.lg,
    fontFamily: typography.game,
    fontWeight: typography.weights.bold,
    lineHeight: typography.sizes.xl,
    userSelect: "none",
  },
});
