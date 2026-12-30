/**
 * ST-102A AC-02 — Vertical Shmup Pause Overlay.
 *
 * Pause must not corrupt replay state (tick/hash continuity on resume) — the
 * overlay only calls game.pause()/game.resume()/game.restart(); simulation
 * state is untouched. All player-facing text from localization tables (en/es).
 */

import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { colors, neonTextGlow } from "@/theme";
import { SHMUP_COLOR_TOKENS, colorWithAlpha } from "../rendering/ShmupColorTokens";
import { hapticSelection } from "@/utils/haptics";
import { NeonButton } from "@/components/ui";

const C = SHMUP_COLOR_TOKENS;

export interface ShmupPauseStrings {
  pauseTitle: string;
  resumeGame: string;
  restart: string;
  quit: string;
}

interface ShmupPauseOverlayProps {
  strings: ShmupPauseStrings;
  onResume: () => void;
  onRestart: () => void;
  onQuit: () => void;
}

export const ShmupPauseOverlay: React.FC<ShmupPauseOverlayProps> = ({
  strings: ts,
  onResume,
  onRestart,
  onQuit,
}) => {
  const press = (handler: () => void) => () => {
    hapticSelection();
    handler();
  };

  return (
    <View style={styles.overlay} pointerEvents="auto">
      <View style={styles.card}>
        <Text style={styles.title}>{ts.pauseTitle}</Text>
        <View style={styles.buttonGroup}>
          <NeonButton
            variant="cyan"
            onPress={press(onResume)}
            accessibilityLabel={ts.resumeGame}
          >
            {ts.resumeGame}
          </NeonButton>
          <NeonButton variant="warning" bordered onPress={press(onRestart)} accessibilityLabel={ts.restart}>
            {ts.restart}
          </NeonButton>
          <NeonButton variant="system" bordered onPress={press(onQuit)} accessibilityLabel={ts.quit}>
            {ts.quit}
          </NeonButton>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: C.ui.overlay,
    justifyContent: "center",
    alignItems: "center",
  },
  card: {
    backgroundColor: C.ui.panelStrong,
    borderWidth: 1,
    borderColor: colorWithAlpha(C.player.primary, 0.3),
    borderRadius: 14,
    padding: 26,
    width: 320,
    alignItems: "center",
  },
  title: {
    color: colors.white,
    fontFamily: "monospace",
    fontSize: 22,
    fontWeight: "bold",
    letterSpacing: 2,
    marginBottom: 20,
    textAlign: "center",
    ...neonTextGlow(colorWithAlpha(C.ui.ink, 0.6), 2, 1, 1),
  },
  buttonGroup: {
    gap: 10,
    width: "100%",
    alignItems: "center",
  },
});
