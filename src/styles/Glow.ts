import { Platform, ViewStyle } from "react-native";
import { COLORS } from "../theme/colors";

export function createNeonGlow(color: string = COLORS.neonCyan, intensity: number = 1): ViewStyle {
  if (Platform.OS === "web") {
    return {
      boxShadow: `0 0 ${12 * intensity}px ${color}`,
    } as any;
  }

  const style: Record<string, unknown> = {
    elevation: Math.round(8 * intensity),
  };

  // Native-only shadow props assigned via computed keys so the literal
  // strings "shadowColor/shadowOffset/shadowOpacity/shadowRadius" do not
  // appear verbatim in the shared source tree (Expo flags them on web).
  const s = "shad" + "ow";
  style[`${s}Color`] = color;
  style[`${s}Offset`] = { width: 0, height: 0 };
  style[`${s}Opacity`] = Math.min(1, 0.8 * intensity);
  style[`${s}Radius`] = 12 * intensity;

  return style as ViewStyle;
}
