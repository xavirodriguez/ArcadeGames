/**
 * ST-102A AC-02 — Vertical Shmup Results Screen (CAPTURED / TIMEOUT).
 *
 * Pure presentational component; all player-facing text comes from the
 * localization tables (en/es). Receives final run stats as props; reads no
 * simulation directly.
 */

import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { colors, neonTextGlow } from "@/theme";
import { SHMUP_COLOR_TOKENS, colorWithAlpha } from "../rendering/ShmupColorTokens";
import { hapticSelection } from "@/utils/haptics";
import { NeonButton } from "@/components/ui";

const C = SHMUP_COLOR_TOKENS;

export type ShmupStageResult = "CAPTURED" | "TIMEOUT";

export interface ShmupResultsStrings {
  stageClear: string;
  stageTimeout: string;
  finalScore: string;
  stage: string;
  continue: string;
  back: string;
}

interface ShmupResultsScreenProps {
  strings: ShmupResultsStrings;
  result: ShmupStageResult;
  score: number;
  stageId: string;
  extendsGranted: number;
  onContinueRanking: () => void;
  onBackToTitle: () => void;
}

export const ShmupResultsScreen: React.FC<ShmupResultsScreenProps> = ({
  strings: ts,
  result,
  score,
  stageId,
  extendsGranted,
  onContinueRanking,
  onBackToTitle,
}) => {
  const isCaptured = result === "CAPTURED";

  const press = (handler: () => void) => () => {
    hapticSelection();
    handler();
  };

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <View style={styles.resultBanner}>
          <Text style={[styles.resultText, isCaptured ? styles.resultCaptured : styles.resultTimeout]}>
            {isCaptured ? ts.stageClear : ts.stageTimeout}
          </Text>
        </View>

        <View style={styles.scoreCard}>
          <Text style={styles.label}>{ts.finalScore}</Text>
          <Text style={styles.scoreValue}>{String(score).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}</Text>
          {extendsGranted > 0 && (
            <View style={styles.extendsRow}>
              <Text style={styles.extendsLabel}>EXTEND ×{extendsGranted}</Text>
            </View>
          )}
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>{ts.stage}</Text>
          <Text style={styles.metaValue}>{stageId}</Text>
        </View>

        <View style={styles.buttonGroup}>
          <NeonButton
            variant="cyan"
            onPress={press(onContinueRanking)}
            accessibilityLabel={ts.continue}
          >
            {ts.continue}
          </NeonButton>
          <NeonButton
            variant="system"
            bordered
            onPress={press(onBackToTitle)}
            accessibilityLabel={ts.back}
          >
            {ts.back}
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
  content: {
    alignItems: "center",
    maxWidth: 560,
    width: "100%",
  },
  resultBanner: {
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 8,
    marginBottom: 24,
    alignItems: "center",
  },
  resultText: {
    color: colors.white,
    fontFamily: "monospace",
    fontSize: 26,
    fontWeight: "bold",
    letterSpacing: 2,
    ...neonTextGlow(colorWithAlpha(C.ui.ink, 0.6), 2, 1, 1),
  },
  resultCaptured: {
    color: C.player.primary,
    backgroundColor: colorWithAlpha(C.player.primary, 0.15),
    borderWidth: 1,
    borderColor: colorWithAlpha(C.player.primary, 0.4),
  },
  resultTimeout: {
    color: C.warning,
    backgroundColor: colorWithAlpha(C.warning, 0.15),
    borderWidth: 1,
    borderColor: colorWithAlpha(C.warning, 0.4),
  },
  scoreCard: {
    backgroundColor: C.ui.panel,
    borderWidth: 1,
    borderColor: colorWithAlpha(C.player.primary, 0.2),
    borderRadius: 12,
    padding: 22,
    marginBottom: 20,
    width: "100%",
    alignItems: "center",
  },
  label: {
    color: C.ui.label,
    fontFamily: "monospace",
    fontSize: 10,
    fontWeight: "bold",
    letterSpacing: 1.5,
    marginBottom: 6,
    textTransform: "uppercase",
  },
  scoreValue: {
    color: colors.white,
    fontFamily: "monospace",
    fontSize: 30,
    fontWeight: "bold",
    letterSpacing: 1,
  },
  extendsRow: {
    marginTop: 8,
  },
  extendsLabel: {
    color: C.player.primary,
    fontFamily: "monospace",
    fontSize: 11,
    fontWeight: "bold",
    letterSpacing: 1,
  },
  metaRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 24,
  },
  metaLabel: {
    color: C.ui.labelMuted,
    fontFamily: "monospace",
    fontSize: 11,
    fontWeight: "bold",
    letterSpacing: 1,
  },
  metaValue: {
    color: colors.white,
    fontFamily: "monospace",
    fontSize: 11,
    fontWeight: "bold",
    letterSpacing: 1,
  },
  buttonGroup: {
    width: "100%",
    alignItems: "center",
    gap: 12,
  },
});
