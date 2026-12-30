/**
 * ST-102A AC-02 — Vertical Shmup Title Screen.
 *
 * Pure presentational component; all player-facing text comes from the
 * localization tables (en/es). No simulation is touched here.
 */

import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { colors, neonTextGlow } from "@/theme";
import { SHMUP_COLOR_TOKENS, colorWithAlpha } from "../rendering/ShmupColorTokens";
import { hapticSelection } from "@/utils/haptics";
import { NeonButton } from "@/components/ui";

const C = SHMUP_COLOR_TOKENS;

export interface ShmupTitleStrings {
  title: string;
  start: string;
  practice: string;
  rankings: string;
  settings: string;
}

interface ShmupTitleScreenProps {
  menuTitle: string;
  strings: ShmupTitleStrings;
  onStartArcade: () => void;
  onOpenPractice: () => void;
  onOpenRankings: () => void;
  onOpenSettings: () => void;
}

export const ShmupTitleScreen: React.FC<ShmupTitleScreenProps> = ({
  menuTitle,
  strings: ts,
  onStartArcade,
  onOpenPractice,
  onOpenRankings,
  onOpenSettings,
}) => {
  const press = (handler: () => void) => () => {
    hapticSelection();
    handler();
  };

  return (
    <View style={styles.container}>
      <View style={styles.scanlines} />
      <View style={styles.content}>
        <Text style={styles.kicker}>{menuTitle}</Text>
        <View style={styles.titleContainer}>
          <Text style={styles.title}>{ts.title}</Text>
        </View>
        <View style={styles.buttonGroup}>
          <NeonButton
            variant="cyan"
            onPress={press(onStartArcade)}
            accessibilityLabel={ts.start}
          >
            {ts.start}
          </NeonButton>
          <NeonButton
            variant="warning"
            bordered
            onPress={press(onOpenPractice)}
            accessibilityLabel={ts.practice}
          >
            {ts.practice}
          </NeonButton>
          <NeonButton
            variant="white"
            bordered
            onPress={press(onOpenRankings)}
            accessibilityLabel={ts.rankings}
          >
            {ts.rankings}
          </NeonButton>
          <NeonButton
            variant="system"
            bordered
            onPress={press(onOpenSettings)}
            accessibilityLabel={ts.settings}
          >
            {ts.settings}
          </NeonButton>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    backgroundColor: C.ui.surface,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  scanlines: {
    ...StyleSheet.absoluteFill,
    backgroundColor: C.ui.scanline,
    borderWidth: 1,
    borderColor: C.ui.scanlineBorder,
  },
  content: {
    alignItems: "center",
    maxWidth: 560,
    width: "100%",
  },
  kicker: {
    color: C.player.primary,
    fontFamily: "monospace",
    fontSize: 11,
    fontWeight: "bold",
    letterSpacing: 2,
    marginBottom: 16,
    textTransform: "uppercase",
  },
  titleContainer: {
    alignItems: "center",
    marginBottom: 28,
  },
  title: {
    color: colors.white,
    fontFamily: "monospace",
    fontSize: 34,
    fontWeight: "bold",
    letterSpacing: 2.5,
    ...neonTextGlow(colorWithAlpha(C.player.primary, 0.35), 10),
  },
  buttonGroup: {
    width: "100%",
    alignItems: "center",
    gap: 12,
  },
});
