import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { HudLives, HudScore, HudProgress } from "@/components/ui/hud";
import { useGameTheme, useHudProfile } from "@/hooks";
import { colors } from "@/theme";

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
  const profile = useHudProfile();

  const spacing = tokens.hud.spacing[profile];
  const primarySize = tokens.hud.typography.primary[profile];
  const secondarySize = tokens.hud.typography.secondary[profile];
  const microSize = tokens.hud.typography.micro[profile];

  const isCritical = lives <= 5;
  const isActive = phase === "wave";
  const isIntermission = phase === "intermission";
  const isVictory = phase === "victory";
  const isGameOver = phase === "game_over";

  // Wave progress: remaining / total (if we have total)
  const waveProgress = remainingInWave > 0 ? 1 - Math.min(1, aliveEnemies / remainingInWave) : 0;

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
    fontFamily: "monospace",
    fontWeight: "700",
    letterSpacing: 1,
    marginBottom: 2,
    opacity: 0.7,
  },
  value: {
    fontFamily: "monospace",
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  heartIcon: {
    width: 16,
    height: 14,
    backgroundColor: colors.pink,
    borderRadius: 2,
    shadowColor: colors.pink,
    shadowOpacity: 0.9,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 0 },
    elevation: 3,
  },
});