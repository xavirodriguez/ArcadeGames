/**
 * ST-102A AC-02 — Vertical Shmup Settings Screen.
 *
 * Toggles: auto-fire, haptics, reduced motion. Values are held in component
 * state (presentation-only); persistence of these preferences is a settings
 * layer concern and does not touch the simulation.
 *
 * All player-facing text from localization tables (en/es).
 */

import React, { useCallback, useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Switch } from "react-native";
import { colors } from "@/theme";
import { SHMUP_COLOR_TOKENS, colorWithAlpha } from "../rendering/ShmupColorTokens";
import { hapticSelection } from "@/utils/haptics";
import { NeonButton } from "@/components/ui";

const C = SHMUP_COLOR_TOKENS;

export interface ShmupSettingsStrings {
  settingsTitle: string;
  autoFire: string;
  autoFireSub: string;
  haptics: string;
  hapticsSub: string;
  reducedMotion: string;
  reducedMotionSub: string;
  back: string;
}

interface ShmupSettingsScreenProps {
  strings: ShmupSettingsStrings;
  autoFire: boolean;
  haptics: boolean;
  reducedMotion: boolean;
  onToggleAutoFire: (value: boolean) => void;
  onToggleHaptics: (value: boolean) => void;
  onToggleReducedMotion: (value: boolean) => void;
  onBack: () => void;
}

export const ShmupSettingsScreen: React.FC<ShmupSettingsScreenProps> = ({
  strings: ts,
  autoFire,
  haptics,
  reducedMotion,
  onToggleAutoFire,
  onToggleHaptics,
  onToggleReducedMotion,
  onBack,
}) => {
  const toggle = (handler: (value: boolean) => void, current: boolean) => () => {
    hapticSelection();
    handler(!current);
  };

  const press = (handler: () => void) => () => {
    hapticSelection();
    handler();
  };

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.kicker}>{ts.settingsTitle}</Text>

        <View style={styles.settingsCard}>
          <View style={styles.settingRow}>
            <View style={styles.settingLabelCol}>
              <Text style={styles.settingLabel}>{ts.autoFire}</Text>
              <Text style={styles.settingSub}>{ts.autoFireSub}</Text>
            </View>
            <Switch
              style={styles.switch}
              value={autoFire}
              onValueChange={toggle(onToggleAutoFire, autoFire)}
              accessibilityLabel={ts.autoFire}
            />
          </View>
          <View style={styles.settingRow}>
            <View style={styles.settingLabelCol}>
              <Text style={styles.settingLabel}>{ts.haptics}</Text>
              <Text style={styles.settingSub}>{ts.hapticsSub}</Text>
            </View>
            <Switch
              style={styles.switch}
              value={haptics}
              onValueChange={toggle(onToggleHaptics, haptics)}
              accessibilityLabel={ts.haptics}
            />
          </View>
          <View style={styles.settingRow}>
            <View style={styles.settingLabelCol}>
              <Text style={styles.settingLabel}>{ts.reducedMotion}</Text>
              <Text style={styles.settingSub}>{ts.reducedMotionSub}</Text>
            </View>
            <Switch
              style={styles.switch}
              value={reducedMotion}
              onValueChange={toggle(onToggleReducedMotion, reducedMotion)}
              accessibilityLabel={ts.reducedMotion}
            />
          </View>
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
    textAlign: "center",
  },
  settingsCard: {
    backgroundColor: C.ui.panel,
    borderWidth: 1,
    borderColor: colorWithAlpha(C.player.primary, 0.2),
    borderRadius: 14,
    padding: 18,
    width: "100%",
  },
  settingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderColor: colorWithAlpha(C.player.primary, 0.08),
  },
  settingLabelCol: {
    flex: 1,
  },
  settingLabel: {
    color: colors.white,
    fontFamily: "monospace",
    fontSize: 13,
    fontWeight: "bold",
    letterSpacing: 0.8,
  },
  settingSub: {
    color: C.ui.labelMuted,
    fontFamily: "monospace",
    fontSize: 10,
    fontWeight: "600",
    marginTop: 2,
  },
  switch: {
    alignSelf: "center",
  },
  backButton: {
    marginTop: 22,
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
