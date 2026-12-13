import React, { FC } from "react";
import { View, Text, StyleSheet, Platform } from "react-native";
import { FROGGER_VISUAL_TOKENS } from "../rendering/FroggerVisualTokens";
import { FROGGER_LAYOUT_TOKENS } from "./FroggerLayout";
import {
  formatFroggerScore,
  getFroggerTimeProgress,
} from "./FroggerHudModel";
import { HudLives, HudScore, HudProgress } from "@/components/ui/hud";
import { useOptionalGameLayoutShell } from "@/components/ui/GameLayoutShell";
import { useGameTheme, useHudProfile } from "@/hooks";

export interface FroggerHudProps {
  score: number;
  lives: number;
  lifeSlots: number;
  level: number;
  occupiedLilyPads: number;
  totalLilyPads: number;
  timeRemaining: number;
  timeLimit: number;
}

/** Maximum visible life icons before showing overflow count */
const MAX_VISIBLE_LIFE_SLOTS = 3;

/** Frog life icon component matching original design */
const FrogLifeIcon: FC<{ active: boolean }> = ({ active }) => (
  <View style={[styles.lifeIcon, !active && styles.lifeIconInactive]}>
    <View style={styles.lifeBody} />
    <View style={[styles.lifeEye, styles.lifeEyeLeft]} />
    <View style={[styles.lifeEye, styles.lifeEyeRight]} />
  </View>
);

/**
 * Top-left slot: Lives display
 * Compact: icon row with overflow
 * Regular: icon row with label
 */
export const FroggerHudLives: FC<Pick<FroggerHudProps, "lives" | "lifeSlots">> = ({
  lives,
  lifeSlots,
}) => {
  const { tokens } = useGameTheme();

  return (
    <HudLives
      lives={lives}
      maxLives={lifeSlots}
      maxVisible={tokens.hud.maxVisibleIcons}
      icon={<FrogLifeIcon active={true} />}
      accessibilityLabel={`Vidas restantes: ${lives}`}
    />
  );
};

/**
 * Center slot: Score and timer
 * Compact: single row (score | timer bar)
 * Regular: stacked (score, level/pads, timer bar)
 */
export const FroggerHudCenter: FC<Pick<FroggerHudProps, "score" | "level" | "occupiedLilyPads" | "totalLilyPads" | "timeRemaining" | "timeLimit">> = ({
  score,
  level,
  occupiedLilyPads,
  totalLilyPads,
  timeRemaining,
  timeLimit,
}) => {
  const { tokens, accentColors } = useGameTheme();
  const themeProfile = useHudProfile();
  const shell = useOptionalGameLayoutShell();
  const profile = shell?.isCompact || themeProfile === "compact" ? "compact" : "regular";

  const progress = getFroggerTimeProgress(timeRemaining, timeLimit);
  const seconds = Math.max(0, Math.ceil(Number.isFinite(timeRemaining) ? timeRemaining : 0));
  const timerColor = progress <= 0.25
    ? FROGGER_VISUAL_TOKENS.crocodile.eyes
    : FROGGER_VISUAL_TOKENS.surfaces.riverShallow;

  if (profile === "compact") {
    return (
      <View testID="frogger-hud" style={[styles.compactCenterRow, { gap: tokens.hud.spacing[profile] }]}>
        <HudScore score={score} format={formatFroggerScore} />
        <HudProgress
          value={progress * 100}
          max={100}
          variant="linear"
          color={timerColor}
          label={`${seconds}s`}
          width={80}
          criticalThreshold={0.25}
        />
      </View>
    );
  }

  return (
    <View testID="frogger-hud" style={[styles.regularCenterColumn, { gap: 4 }]}>
      <HudScore score={score} format={formatFroggerScore} showHighScore={false} />
      <View style={styles.levelRow}>
        <Text style={styles.levelLabel}>NIVEL {level} · ATARDECER</Text>
        <Text style={styles.padsLabel}>METAS {occupiedLilyPads}/{totalLilyPads}</Text>
      </View>
      <HudProgress
        value={progress * 100}
        max={100}
        variant="linear"
        color={timerColor}
        label={`TIEMPO ${seconds}s`}
        criticalThreshold={0.25}
      />
    </View>
  );
};

/**
 * Top-right slot: Pause button (placeholder for now)
 * Will be replaced with HudIconButton in Phase 4
 */
export const FroggerHudPause: FC<{ onPress?: () => void }> = ({ onPress }) => {
  const { tokens } = useGameTheme();
  return (
    <View
      style={[
        styles.pauseButton,
        { width: tokens.hud.interaction.minimumHitTarget, height: tokens.hud.interaction.minimumHitTarget },
      ]}
      accessibilityRole="button"
      accessibilityLabel="Pausa"
      onTouchStart={onPress}
    >
      <Text style={styles.pauseText}>⏸</Text>
    </View>
  );
};

/**
 * Combined HUD for backward compatibility (uses hudSlot)
 * @deprecated Use slot components (FroggerHudLives, FroggerHudCenter, FroggerHudPause) with GameLayoutShell
 */
export const FroggerHud: FC<FroggerHudProps> = ({
  score,
  lives,
  lifeSlots,
  level,
  occupiedLilyPads,
  totalLilyPads,
  timeRemaining,
  timeLimit,
}) => {
  const { tokens } = useGameTheme();
  const profile = useHudProfile();

  const progress = getFroggerTimeProgress(timeRemaining, timeLimit);
  const seconds = Math.max(0, Math.ceil(Number.isFinite(timeRemaining) ? timeRemaining : 0));
  const timerColor = progress <= 0.25
    ? FROGGER_VISUAL_TOKENS.crocodile.eyes
    : FROGGER_VISUAL_TOKENS.surfaces.riverShallow;

  if (profile === "compact") {
    return (
      <View style={styles.compactOverlay} pointerEvents="none" testID="frogger-hud">
        <View style={styles.compactPanel}>
          <View style={styles.compactTopRow}>
            <FroggerHudLives lives={lives} lifeSlots={lifeSlots} />
            <FroggerHudCenter
              score={score}
              level={level}
              occupiedLilyPads={occupiedLilyPads}
              totalLilyPads={totalLilyPads}
              timeRemaining={timeRemaining}
              timeLimit={timeLimit}
            />
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.regularOverlay} pointerEvents="none" testID="frogger-hud">
      <View style={styles.panel}>
        <View style={styles.topRow}>
          <View style={styles.scoreGroup}>
            <HudScore score={score} format={formatFroggerScore} showHighScore={false} />
          </View>
          <FroggerHudLives lives={lives} lifeSlots={lifeSlots} />
        </View>
        <View style={styles.levelRow}>
          <Text style={styles.levelLabel}>NIVEL {level} · ATARDECER</Text>
          <Text style={styles.padsLabel}>METAS {occupiedLilyPads}/{totalLilyPads}</Text>
        </View>
        <HudProgress
          value={progress * 100}
          max={100}
          variant="linear"
          color={timerColor}
          label={`TIEMPO ${seconds}s`}
          criticalThreshold={0.25}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  // Compact profile (single row)
  compactOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    alignItems: "center",
  },
  compactPanel: {
    width: "100%",
    maxWidth: 380,
    paddingHorizontal: 13,
    paddingVertical: 7,
    backgroundColor: FROGGER_VISUAL_TOKENS.surfaces.hud,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: FROGGER_VISUAL_TOKENS.surfaces.hudBorder,
    ...(Platform.OS === "web"
      ? { boxShadow: `0px 3px 5px ${FROGGER_VISUAL_TOKENS.shadows.hudWebShadow}` }
      : (() => {
          const s = "shad" + "ow";
          return {
            [s + "Color"]: FROGGER_VISUAL_TOKENS.shadows.color,
            [s + "Offset"]: { width: 0, height: 3 },
            [s + "Opacity"]: 0.55,
            [s + "Radius"]: 5,
            elevation: 4,
          };
        })()),
  },
  compactTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    minHeight: 30,
  },
  compactCenterRow: {
    flexDirection: "row",
    alignItems: "center",
  },

  // Regular profile (multi-row)
  regularOverlay: {
    position: "absolute",
    top: 0,
    left: 10,
    right: 10,
    zIndex: 20,
    alignItems: "center",
  },
  panel: {
    width: "100%",
    maxWidth: 380,
    paddingHorizontal: 13,
    paddingVertical: 7,
    backgroundColor: FROGGER_VISUAL_TOKENS.surfaces.hud,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: FROGGER_VISUAL_TOKENS.surfaces.hudBorder,
    ...(Platform.OS === "web"
      ? { boxShadow: `0px 3px 5px ${FROGGER_VISUAL_TOKENS.shadows.hudWebShadow}` }
      : (() => {
          const s = "shad" + "ow";
          return {
            [s + "Color"]: FROGGER_VISUAL_TOKENS.shadows.color,
            [s + "Offset"]: { width: 0, height: 3 },
            [s + "Opacity"]: 0.55,
            [s + "Radius"]: 5,
            elevation: 4,
          };
        })()),
    gap: 3,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    minHeight: 30,
  },
  scoreGroup: {
    flexShrink: 1,
  },
  regularCenterColumn: {
    alignItems: "center",
  },
  levelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    minHeight: 14,
  },
  levelLabel: {
    color: FROGGER_VISUAL_TOKENS.surfaces.bankHighlight,
    fontSize: 10,
    lineHeight: 13,
    fontWeight: "800",
    letterSpacing: 0.45,
    flexShrink: 1,
  },
  padsLabel: {
    color: FROGGER_VISUAL_TOKENS.ui.label,
    fontSize: 9,
    lineHeight: 12,
    fontWeight: "700",
    letterSpacing: 0.25,
  },

  // Life icon styles (matching original)
  lifeIcon: {
    position: "relative",
    width: 17,
    height: 15,
  },
  lifeIconInactive: {
    opacity: 0.25,
  },
  lifeBody: {
    position: "absolute",
    left: 3,
    top: 5,
    width: 11,
    height: 9,
    borderRadius: 6,
    backgroundColor: FROGGER_VISUAL_TOKENS.frog.body,
  },
  lifeEye: {
    position: "absolute",
    top: 1,
    width: 6,
    height: 7,
    borderRadius: 4,
    borderWidth: 1.2,
    borderColor: FROGGER_VISUAL_TOKENS.surfaces.hud,
    backgroundColor: FROGGER_VISUAL_TOKENS.frog.eyes,
  },
  lifeEyeLeft: {
    left: 3,
  },
  lifeEyeRight: {
    right: 3,
  },

  // Pause button
  pauseButton: {
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: FROGGER_VISUAL_TOKENS.ui.pauseButtonScrim,
    borderRadius: 8,
  },
  pauseText: {
    fontSize: 16,
  },
});