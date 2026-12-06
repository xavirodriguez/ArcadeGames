import React from "react";
import { View, Text, TouchableOpacity, StyleSheet, Animated } from "react-native";
import { useTranslation } from "@/hooks/useTranslation";
import { useGameTheme, useReduceMotion } from "@/hooks";
import { colors, semanticColors, HUD_SURFACE_TOKENS, OVERLAY_TOKENS } from "@/theme";

interface DialogueOverlayProps {
  dialogueText: string;
  onAdvanceDialogue?: () => void;
}

export const DialogueOverlay: React.FC<DialogueOverlayProps> = ({ dialogueText, onAdvanceDialogue }) => {
  const { t } = useTranslation();
  const { reduceMotion: themeReduceMotion } = useGameTheme();
  const reduceMotion = useReduceMotion() || themeReduceMotion;

  const pressScale = React.useRef(new Animated.Value(1)).current;

  const handlePress = () => {
    if (!reduceMotion) {
      pressScale.setValue(0.95);
      Animated.timing(pressScale, { toValue: 1, duration: 100, useNativeDriver: true }).start();
    }
    if (onAdvanceDialogue) onAdvanceDialogue();
  };

  const animatedStyle = {
    transform: [{ scale: pressScale }],
  };

  return (
    <Animated.View style={styles.dialogueOverlay}>
      <TouchableOpacity
        activeOpacity={0.9}
        style={[styles.dialogueBox, animatedStyle]}
        onPress={handlePress}
        accessibilityRole="button"
        accessibilityLabel={`ODISEA-7 COMMS: ${dialogueText}`}
        accessibilityHint="Tap to advance"
      >
        <Text style={styles.dialogueSpeaker}>ODISEA-7 COMMS</Text>
        <Text style={styles.dialogueContent}>{dialogueText}</Text>
        <Text style={styles.dialoguePrompt}>CLICK TO ADVANCE ▼</Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  dialogueOverlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: "flex-end",
    alignItems: "center",
    paddingBottom: 80,
    paddingHorizontal: 20,
  },
  dialogueBox: {
    backgroundColor: OVERLAY_TOKENS.panelStrong95,
    borderWidth: 1,
    borderColor: OVERLAY_TOKENS.accentBorder30,
    borderRadius: 8,
    padding: 20,
    maxWidth: "90%",
    width: "100%",
  },
  dialogueSpeaker: {
    color: semanticColors.system,
    fontFamily: "monospace",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  dialogueContent: {
    color: colors.white,
    fontFamily: "monospace",
    fontSize: 16,
    lineHeight: 24,
    marginBottom: 12,
  },
  dialoguePrompt: {
    color: HUD_SURFACE_TOKENS.textSecondary,
    fontFamily: "monospace",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
    textAlign: "right",
  },
});

export default DialogueOverlay;