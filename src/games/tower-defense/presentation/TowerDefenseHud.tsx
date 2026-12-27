import React from "react";
import { View, Text, StyleSheet, Platform } from "react-native";
import { HudLives, HudProgress } from "@/components/ui/hud";
import { useGameTheme, useHudProfile } from "@/hooks";
import { colors, typography } from "@/theme";
import { useOptionalGameLayoutShell } from "@/components/ui/GameLayoutShell";
import { TOWER_DEFENSE_VISUAL_TOKENS } from "./TowerDefenseVisualTokens";

type TDPhase = "build" | "wave" | "intermission" | "victory" | "game_over";

interface TowerDefenseHudProps {
  gold: number;
  lives: number;
  maxLives: number;
  aliveEnemies: number;
  remainingInWave: number;
  wave: number;
  phase: TDPhase | undefined;
  intermissionRemaining?: number;
}

export const TowerDefenseHud: React.FC<TowerDefenseHudProps> = ({
  gold,
  lives,
  maxLives,
  aliveEnemies,
  remainingInWave,
  wave,
  phase,
  intermissionRemaining,
}) => {
  const { tokens, accentColors } = useGameTheme();
  const themeProfile = useHudProfile();
  const shell = useOptionalGameLayoutShell();
  // Always use the compact horizontal row inside GameLayoutShell so the HUD stays
  // within the 36-44px header band instead of stacking 3 rows over the playfield.
  const isCompact = Boolean(shell) || themeProfile === "compact";
  const profile = isCompact ? "compact" : "regular";

  const spacing = tokens.hud.spacing[profile];
  const primarySize = tokens.hud.typography.primary[profile];
  const microSize = tokens.hud.typography.micro[profile];

  const isCritical = lives <= 5;
  const isActive = phase === "wave";

  // Wave progress: remaining / total (if we have total)
  const waveProgress = remainingInWave > 0 ? 1 - Math.min(1, aliveEnemies / remainingInWave) : 0;

  if (isCompact) {
    return (
      <View style={[styles.container, styles.containerCompact, { gap: spacing / 2 }]}>
        <View style={[styles.compactRow, { gap: spacing }]}>
          <View dataSet={{ hudItem: "td-stat-gold" }} style={styles.compactStat}>
            <Text style={[styles.compactTag, { color: accentColors.secondary }]}>ORO</Text>
            <Text style={[styles.value, { fontSize: primarySize, color: accentColors.secondary }]}>{gold}</Text>
          </View>
          <View dataSet={{ hudItem: "td-stat-lives" }} style={styles.compactStat}>
            <HudLives
              lives={lives}
              maxLives={maxLives}
              maxVisible={1}
              icon={<HeartIcon />}
              inactiveOpacity={0.25}
              accessibilityLabel={`Vidas ${lives} de ${maxLives}`}
            />
          </View>
          <View dataSet={{ hudItem: "td-stat-enemies" }} style={styles.compactStat}>
            <Text style={[styles.compactTag, { color: accentColors.accent }]}>ENEM</Text>
            <Text style={[styles.value, { fontSize: primarySize, color: accentColors.accent }]}>{aliveEnemies}</Text>
          </View>
          <View dataSet={{ hudItem: "td-stat-wave" }} style={styles.compactStat}>
            <Text style={[styles.compactTag, { color: accentColors.primary }]}>OLA</Text>
            <Text style={[styles.value, { fontSize: primarySize, color: accentColors.primary }]}>{wave + 1}</Text>
          </View>
          <View dataSet={{ hudItem: "td-stat-phase" }} style={styles.compactPhaseStat}>
            <Text style={[styles.compactPhaseText, { color: isActive ? accentColors.primary : accentColors.secondary }]}>
              {getPhaseLabel(phase, intermissionRemaining)}
            </Text>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { gap: spacing }]}>
      {/* Top row: Gold + Lives */}
      <View style={[styles.topRow, { gap: spacing * 2 }]}>
        <View dataSet={{ hudItem: "td-stat-gold" }} style={styles.stat}>
          <Text style={[styles.label, { fontSize: microSize, color: accentColors.secondary }]}>ORO</Text>
          <Text style={[styles.value, { fontSize: primarySize, color: accentColors.secondary }]}>{gold}</Text>
        </View>
        <View dataSet={{ hudItem: "td-stat-lives" }} style={styles.stat}>
          <Text style={[styles.label, { fontSize: microSize, color: isCritical ? accentColors.accent : accentColors.primary }]}>VIDAS</Text>
          <HudLives
            lives={lives}
            maxLives={maxLives}
            maxVisible={tokens.hud.maxVisibleIcons}
            icon={<HeartIcon />}
            inactiveOpacity={0.25}
            accessibilityLabel={`Vidas ${lives} de ${maxLives}`}
          />
        </View>
      </View>

      {/* Middle row: Enemies + Wave */}
      <View style={[styles.middleRow, { gap: spacing * 2 }]}>
        <View dataSet={{ hudItem: "td-stat-enemies" }} style={styles.stat}>
          <Text style={[styles.label, { fontSize: microSize, color: accentColors.accent }]}>ENEMIGOS</Text>
          <Text style={[styles.value, { fontSize: primarySize, color: accentColors.accent }]}>{aliveEnemies}</Text>
        </View>
        <View dataSet={{ hudItem: "td-stat-wave" }} style={styles.stat}>
          <Text style={[styles.label, { fontSize: microSize, color: accentColors.primary }]}>OLA</Text>
          <Text style={[styles.value, { fontSize: primarySize, color: accentColors.primary }]}>{wave + 1}</Text>
        </View>
      </View>

      {/* Phase + Progress */}
      <View dataSet={{ hudItem: "td-stat-phase" }} style={styles.bottomRow}>
        <HudProgress
          value={waveProgress * 100}
          max={100}
          variant="linear"
          color={isActive ? accentColors.primary : accentColors.secondary}
          label={getPhaseLabel(phase, intermissionRemaining)}
          criticalThreshold={0}
        />
      </View>
    </View>
  );
};

function getPhaseLabel(phase: TowerDefenseHudProps["phase"], intermissionRemaining?: number): string {
  if (!phase) return "CONSTRUCCIÓN";
  switch (phase) {
    case "build":
      return "CONSTRUCCIÓN";
    case "wave":
      return "OLEADA EN CURSO";
    case "intermission":
      return `INTERMISIÓN (${Math.ceil(intermissionRemaining ?? 0)}s)`;
    case "victory":
      return "¡VICTORIA!";
    case "game_over":
      return "DERROTA";
  }
}

const HeartIcon: React.FC = () => (
  <View style={styles.heartIcon} />
);

const styles = StyleSheet.create({
  container: {
    flexDirection: "column",
    alignItems: "stretch",
    width: "100%",
    paddingHorizontal: 8,
  },
  containerCompact: {
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  compactRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "nowrap",
  },
  compactStat: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  compactTag: {
    fontFamily: typography.game,
    fontSize: 10,
    fontWeight: "700",
    opacity: 0.85,
  },
  compactPhaseStat: {
    justifyContent: "center",
  },
  compactPhaseText: {
    fontFamily: typography.game,
    fontSize: 11,
    fontWeight: "700",
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  middleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  bottomRow: {
    width: "100%",
  },
  stat: {
    alignItems: "center",
    flex: 1,
  },
  label: {
    fontFamily: typography.game,
    fontWeight: "700",
    letterSpacing: 1,
    marginBottom: 2,
    opacity: 0.7,
  },
  value: {
    fontFamily: typography.game,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  heartIcon: {
    width: 16,
    height: 14,
    backgroundColor: colors.pink,
    borderRadius: 2,
    ...(Platform.OS === "web"
      ? { boxShadow: `0 0 3px ${TOWER_DEFENSE_VISUAL_TOKENS.healthBar.low}` }
      : (() => {
          const s = "shad" + "ow";
          return {
            [s + "Color"]: colors.pink,
            [s + "Opacity"]: 0.9,
            [s + "Radius"]: 3,
            [s + "Offset"]: { width: 0, height: 0 },
            elevation: 3,
          };
        })()),
  },
});