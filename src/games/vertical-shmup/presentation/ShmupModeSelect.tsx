/**
 * ST-102A AC-02 — Vertical Shmup Mode Select (Arcade / Practice).
 *
 * Pure presentational component; all player-facing text comes from the
 * localization tables (en/es). Practice modes never write to the ranking store.
 */

import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { colors } from "@/theme";
import { SHMUP_COLOR_TOKENS, colorWithAlpha } from "../rendering/ShmupColorTokens";
import { hapticSelection } from "@/utils/haptics";
import { NeonButton } from "@/components/ui";

const C = SHMUP_COLOR_TOKENS;

export type ShmupPracticeMode = "arcade" | "training";

export interface ShmupModeSelectStrings {
  practiceTitle: string;
  arcade: string;
  training: string;
  practiceArcadeSub: string;
  practiceTrainingSub: string;
  start: string;
  score: string;
  rankings: string;
  back: string;
}

interface ShmupModeSelectProps {
  strings: ShmupModeSelectStrings;
  onStartArcade: () => void;
  onStartPractice: (mode: ShmupPracticeMode) => void;
  onBack: () => void;
}

interface ModeOption {
  mode: ShmupPracticeMode | "arcade";
  labelKey: "arcade" | "training";
  subKey: "practiceArcadeSub" | "practiceTrainingSub";
  variant: "cyan" | "warning";
  bordered: boolean;
}

const MODE_OPTIONS: ModeOption[] = [
  {
    mode: "training",
    labelKey: "training",
    subKey: "practiceTrainingSub",
    variant: "warning",
    bordered: true,
  },
  {
    mode: "arcade",
    labelKey: "arcade",
    subKey: "practiceArcadeSub",
    variant: "cyan",
    bordered: false,
  },
];

export const ShmupModeSelect: React.FC<ShmupModeSelectProps> = ({
  strings: ts,
  onStartArcade,
  onStartPractice,
  onBack,
}) => {
  const press = (handler: () => void) => () => {
    hapticSelection();
    handler();
  };

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.kicker}>{ts.practiceTitle}</Text>
        <View style={styles.modeCards}>
          {MODE_OPTIONS.map((opt) => (
            <TouchableOpacity
              key={opt.mode}
              style={[styles.modeCard, opt.bordered && styles.modeCardBordered]}
              onPress={press(() => onStartPractice(opt.mode))}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={`${ts[opt.labelKey]} - ${ts[opt.subKey]}`}
            >
              <Text style={styles.modeLabel}>{ts[opt.labelKey]}</Text>
              <Text style={styles.modeSub}>{ts[opt.subKey]}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            style={[styles.modeCard, styles.modeCardArcade]}
            onPress={press(onStartArcade)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={ts.start}
          >
            <Text style={styles.modeLabel}>{ts.start}</Text>
            <Text style={styles.modeSub}>
              {ts.score} · {ts.rankings}
            </Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          style={styles.backButton}
          onPress={press(onBack)}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={ts.back}
        >
          <Text style={styles.backText}>{ts.back}</Text>
        </TouchableOpacity>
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
    marginBottom: 20,
    textTransform: "uppercase",
  },
  modeCards: {
    gap: 12,
    width: "100%",
    alignItems: "center",
  },
  modeCard: {
    width: "100%",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderRadius: 12,
    backgroundColor: C.ui.panel,
    borderWidth: 1,
    borderColor: colorWithAlpha(C.player.primary, 0.15),
  },
  modeCardBordered: {
    borderColor: colorWithAlpha(C.warning, 0.35),
  },
  modeCardArcade: {
    backgroundColor: colorWithAlpha(C.player.primary, 0.1),
    borderColor: colorWithAlpha(C.player.primary, 0.35),
  },
  modeLabel: {
    color: colors.white,
    fontFamily: "monospace",
    fontSize: 17,
    fontWeight: "bold",
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  modeSub: {
    color: C.ui.labelMuted,
    fontFamily: "monospace",
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 0.8,
    textAlign: "center",
    lineHeight: 15,
  },
  backButton: {
    marginTop: 26,
    alignItems: "center",
  },
  backText: {
    color: C.ui.labelMuted,
    fontFamily: "monospace",
    fontSize: 12,
    fontWeight: "bold",
    letterSpacing: 1,
  },
});
