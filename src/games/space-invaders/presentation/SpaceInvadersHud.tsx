import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { HudScore, HudLives, HudCombo, HudProgress, HudNotification, HudSlot } from "@/components/ui/hud";
import { useGameTheme, useHudProfile } from "@/hooks";
import { colors, semanticColors, DEFAULT_HUD_TOKENS } from "@/theme";
import { useMissionHud } from "@/hooks/useMissionHud";
import { World } from "@tiny-aster/core";
import type { GameStateComponent } from "../types/SpaceInvadersTypes";

interface SpaceInvadersHudProps {
  world: World<any>;
  score: number;
  highScore: number;
  lives: number;
  level: number;
  multiplier: number;
  timerRemaining: number;
  timerDuration: number;
  activeMutators: string[];
  activeWaveEvent?: {
    name: string;
    type: string;
    phase: "incoming" | "active" | "cleared";
  } | null;
  playerRoles?: Array<{ playerIndex: number; role: string }>;
  kamikazeCounts?: { standard: number; splitter: number; trail: number };
  empCharge?: number;
}

export const SpaceInvadersHud: React.FC<SpaceInvadersHudProps> = ({
  world,
  score,
  highScore,
  lives,
  level,
  multiplier,
  timerRemaining,
  timerDuration,
  activeMutators,
  activeWaveEvent,
  playerRoles,
  kamikazeCounts,
  empCharge,
}) => {
  const { tokens, accentColors } = useGameTheme();
  const profile = useHudProfile();
  const missionModel = useMissionHud({ world });

  const spacing = tokens.hud.spacing[profile];
  const primarySize = tokens.hud.typography.primary[profile];
  const secondarySize = tokens.hud.typography.secondary[profile];
  const microSize = tokens.hud.typography.micro[profile];

  // Combo display
  const showCombo = multiplier > 1;
  const comboRatio = timerDuration > 0 ? Math.max(0, Math.min(1, timerRemaining / timerDuration)) : 0;
  const isUrgent = comboRatio < 0.3 && showCombo;

  // Wave event display
  const showWaveEvent = activeWaveEvent !== null && activeWaveEvent !== undefined;
  const waveEventColor = getWaveEventColor(activeWaveEvent?.type);

  return (
    <>
      {/* Top-left: Lives */}
      <View style={styles.topLeft}>
        <HudLives
          lives={lives}
          maxLives={5}
          maxVisible={tokens.hud.maxVisibleIcons}
          icon={<ShipLifeIcon />}
          accessibilityLabel={`Vidas: ${lives}`}
        />
      </View>

      {/* Center: Score + High Score + Level */}
      <View style={[styles.center, { gap: spacing }]}>
        <HudScore
          score={score}
          highScore={highScore}
          showHighScore={true}
          highScoreLabel="HI"
          fontSize={primarySize}
        />
        <View style={styles.levelRow}>
          <Text style={[styles.levelLabel, { fontSize: microSize, color: accentColors.secondary }]}>
            SECTOR {level}
          </Text>
        </View>
      </View>

      {/* Top-right: Combo + EMP + Wave Event */}
      <View style={[styles.topRight, { gap: spacing }]}>
        {showCombo && (
          <HudSlot element="combo">
            <View style={styles.comboContainer}>
              <HudCombo
                multiplier={multiplier}
                tiers={[2, 3, 5, 10]}
              />
              <HudProgress
                value={comboRatio * 100}
                max={100}
                variant="linear"
                color={isUrgent ? accentColors.accent : accentColors.primary}
                width={100}
                criticalThreshold={0}
              />
            </View>
          </HudSlot>
        )}

        {empCharge !== undefined && (
          <HudProgress
            value={empCharge * 100}
            max={100}
            variant="linear"
            color={empCharge >= 1 ? accentColors.secondary : accentColors.primary}
            label={empCharge >= 1 ? "EMP READY" : "EMP CHARGING"}
            width={100}
          />
        )}

        {showWaveEvent && activeWaveEvent && (
          <View style={[styles.waveEventBanner, { backgroundColor: waveEventColor + "20", borderColor: waveEventColor }]}>
            <Text style={[styles.waveEventText, { color: waveEventColor }]}>
              {activeWaveEvent.phase === "incoming" ? "⚠ INCOMING: " : "◆ "}{activeWaveEvent.name.toUpperCase()}{activeWaveEvent.phase === "active" ? " ◆" : ""}
            </Text>
          </View>
        )}

        {/* Kamikaze counts */}
        {kamikazeCounts && (kamikazeCounts.standard > 0 || kamikazeCounts.splitter > 0 || kamikazeCounts.trail > 0) && (
          <View style={styles.kamikazeContainer}>
            {kamikazeCounts.standard > 0 && <Text style={[styles.kamikazeLine, { color: semanticColors.danger }]}>🔴 Standard x{kamikazeCounts.standard}</Text>}
            {kamikazeCounts.splitter > 0 && <Text style={[styles.kamikazeLine, { color: colors.magenta }]}>🟣 Splitter x{kamikazeCounts.splitter}</Text>}
            {kamikazeCounts.trail > 0 && <Text style={[styles.kamikazeLine, { color: semanticColors.boss }]}>⚡ Trail x{kamikazeCounts.trail}</Text>}
          </View>
        )}

        {/* Active mutators */}
        {activeMutators.length > 0 && (
          <View style={styles.mutatorsContainer}>
            {activeMutators.map((id) => (
              <MutatorChip key={id} mutatorId={id} />
            ))}
          </View>
        )}
      </View>

      {/* Mission slot */}
      {missionModel && <HudNotification model={missionModel} variant="mission" />}
    </>
  );
}

/** Extract HUD data from world */
export function extractSpaceInvadersHudData(world: World<any>) {
  const gameState = world.getSingleton("GameState") as GameStateComponent | undefined;
  const comboEntities = world.query("Combo");
  const comboComp = comboEntities.length > 0 ? world.getComponent(comboEntities[0], "Combo") : undefined;

  // Player roles
  const players = world.query("Player");
  const playerRoles = players.map((pEntity) => {
    const pComp = world.getComponent(pEntity, "Player");
    return {
      playerIndex: pComp?.playerIndex ?? 1,
      role: pComp?.role || "pioneer",
    };
  });

  // Kamikaze counts
  const kamikazes = world.query("Kamikaze");
  let standardCount = 0, splitterCount = 0, trailCount = 0;
  for (const kEntity of kamikazes) {
    const k = world.getComponent(kEntity, "Kamikaze");
    if (!k) continue;
    const variant = k.variant || "standard";
    if (variant === "splitter") splitterCount++;
    else if (variant === "trail") trailCount++;
    else standardCount++;
  }

  // EMP charge
  const empEntities = world.query("Player", "EmpAbility");
  const empCharge = empEntities.length > 0 ? world.getComponent(empEntities[0], "EmpAbility")?.charge ?? 0 : 0;

  // Active mutators
  const activeMutators = world.getResource<string[]>("ActiveRunMutators") || [];

  // Active wave event
  const activeWaveEvent = gameState?.activeWaveEvent || null;

  return {
    score: gameState?.score ?? 0,
    highScore: gameState?.highScoreCandidate ?? 0,
    lives: gameState?.lives ?? 3,
    level: gameState?.level ?? 1,
    multiplier: comboComp?.multiplier ?? 1,
    timerRemaining: comboComp?.timerRemaining ?? 0,
    timerDuration: comboComp?.timerDuration ?? 2.0,
    activeMutators,
    activeWaveEvent,
    playerRoles,
    kamikazeCounts: { standard: standardCount, splitter: splitterCount, trail: trailCount },
    empCharge,
  };
}

function getWaveEventColor(type?: string): string {
  switch (type) {
    case "formation": return semanticColors.boss;
    case "obstacle": return semanticColors.buff;
    case "kamikaze": return semanticColors.danger;
    case "time": return semanticColors.ally;
    default: return semanticColors.boss;
  }
}

const ShipLifeIcon: React.FC = () => (
  <View style={styles.shipLifeIcon}>
    <View style={styles.shipNose} />
    <View style={styles.shipBody} />
    <View style={styles.shipWingLeft} />
    <View style={styles.shipWingRight} />
  </View>
);

const MutatorChip: React.FC<{ mutatorId: string }> = ({ mutatorId }) => {
  const { tokens, accentColors } = useGameTheme();
  const meta = MUTATOR_VISUAL_CONFIG[mutatorId] || { icon: "◆", color: accentColors.primary, label: mutatorId };

  return (
    <View style={[styles.mutatorChip, { borderColor: meta.color }]}>
      <Text style={[styles.mutatorText, { color: meta.color }]}>{meta.icon} {meta.label}</Text>
    </View>
  );
};

const MUTATOR_VISUAL_CONFIG: Record<string, { icon: string; color: string; label: string }> = {
  teleport: { icon: "⚡", color: semanticColors.buff, label: "Teleport" },
  friendly_fire: { icon: "🎯", color: semanticColors.enemy, label: "Friendly Fire" },
  double_wave: { icon: "⧳", color: semanticColors.boss, label: "Double Wave" },
  inverse_gravity: { icon: "↓", color: semanticColors.ally, label: "Inverse Gravity" },
  explosive_invaders: { icon: "▸", color: semanticColors.danger, label: "Explosive" },
  slow_motion: { icon: "◉", color: semanticColors.buff, label: "Slow Motion" },
};

const styles = StyleSheet.create({
  topLeft: {
    alignItems: "flex-start",
  },
  center: {
    flexDirection: "column",
    alignItems: "center",
  },
  levelRow: {
    marginTop: 2,
  },
  levelLabel: {
    fontFamily: "monospace",
    fontWeight: "800",
  },
  topRight: {
    alignItems: "flex-end",
    flexDirection: "column",
    gap: 4,
  },
  comboContainer: {
    flexDirection: "column",
    alignItems: "flex-end",
    gap: 2,
  },
  waveEventBanner: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 4,
    borderWidth: 1,
  },
  waveEventText: {
    fontFamily: "monospace",
    fontSize: 11,
    fontWeight: "700",
  },
  kamikazeContainer: {
    alignItems: "flex-end",
    gap: 2,
  },
  kamikazeLine: {
    fontFamily: "monospace",
    fontSize: 10,
    fontWeight: "700",
  },
  mutatorsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
    alignItems: "center",
    justifyContent: "flex-end",
  },
  mutatorChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    borderWidth: 1,
    backgroundColor: DEFAULT_HUD_TOKENS.surfaces.hudBackground,
  },
  mutatorText: {
    fontFamily: "monospace",
    fontSize: 10,
    fontWeight: "700",
  },
  shipLifeIcon: {
    width: 20,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  shipNose: {
    width: 0,
    height: 0,
    borderLeftWidth: 5,
    borderRightWidth: 5,
    borderBottomWidth: 8,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    borderBottomColor: colors.cyan,
  },
  shipBody: {
    width: 6,
    height: 10,
    backgroundColor: colors.cyan,
    marginTop: -2,
  },
  shipWingLeft: {
    width: 10,
    height: 2,
    backgroundColor: colors.cyan,
    marginTop: 2,
    transform: [{ rotate: "-25deg" }],
    marginLeft: -2,
  },
  shipWingRight: {
    width: 10,
    height: 2,
    backgroundColor: colors.cyan,
    marginTop: -2,
    transform: [{ rotate: "25deg" }],
    marginRight: -2,
  },
});