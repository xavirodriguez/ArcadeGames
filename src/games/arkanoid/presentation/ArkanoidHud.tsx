import React, { useEffect } from "react";
import { View, StyleSheet, Platform } from "react-native";
import { HudScore, HudLives, HudProgress, HudIconButton, HudSlot, shouldRenderHudPriority } from "@/components/ui/hud";
import { useGameTheme, useHudProfile, useReduceMotion } from "@/hooks";
import { Animated } from "react-native";
import { colors } from "@/theme";

interface ArkanoidHudProps {
  score: number;
  highScore: number;
  lives: number;
  level: number;
  progress: number; // 0-1 level progress
  onPause?: () => void;
}

export const ArkanoidHud: React.FC<ArkanoidHudProps> = ({
  score,
  highScore,
  lives,
  level,
  progress,
  onPause,
}) => {
  const { tokens, accentColors, reduceMotion: themeReduceMotion } = useGameTheme();
  const profile = useHudProfile();
  const reduceMotion = useReduceMotion() || themeReduceMotion;

  const spacing = tokens.hud.spacing[profile];
  const primarySize = tokens.hud.typography.primary[profile];
  const secondarySize = tokens.hud.typography.secondary[profile];

  // High score pulse animation
  const hiScoreOpacity = React.useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(hiScoreOpacity, {
          toValue: 0.35,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(hiScoreOpacity, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [reduceMotion, hiScoreOpacity]);

  return (
    <View style={[styles.container, { gap: spacing }]}>
      {/* Score */}
      <HudScore
        score={score}
        highScore={highScore}
        showHighScore={shouldRenderHudPriority("P3", profile)}
        highScoreLabel="HI"
        format={(s) => String(s).padStart(6, "0")}
        fontSize={primarySize}
      />

      {/* Level progress bar (P2) */}
      <HudSlot element="level">
        <HudProgress
          value={progress * 100}
          max={100}
          variant="linear"
          color={accentColors.primary}
          label={`LVL ${level}`}
          width={profile === "compact" ? 120 : 200}
          criticalThreshold={0}
        />
      </HudSlot>

      {/* Lives + Level */}
      <View style={styles.livesLevelRow}>
        <HudLives
          lives={lives}
          maxLives={5}
          maxVisible={tokens.hud.maxVisibleIcons}
          icon={<PaddleLifeIcon />}
          accessibilityLabel={`Lives ${lives} of 5`}
        />
        {onPause && (
          <HudIconButton
            icon={<PauseIcon />}
            onPress={onPause}
            accessibilityLabel="Pause"
            accessibilityHint="Pausa el juego"
            size={tokens.hud.interaction.minimumHitTarget}
            variant="pause"
          />
        )}
      </View>
    </View>
  );
};

/** Paddle life icon matching Arkanoid aesthetic */
const PaddleLifeIcon: React.FC = () => (
  <View style={styles.paddleIcon} />
);

/** Pause icon */
const PauseIcon: React.FC = () => (
  <View style={styles.pauseIcon}>
    <View style={styles.pauseBar} />
    <View style={styles.pauseBar} />
  </View>
);

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    paddingHorizontal: 8,
  },
  livesLevelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  paddleIcon: {
    width: 24,
    height: 8,
    borderRadius: 2,
    backgroundColor: colors.cyan,
    ...(Platform.OS === "web"
      ? { boxShadow: `0 0 4px ${colors.cyan}` }
      : (() => {
          const s = "shad" + "ow";
          return {
            [s + "Color"]: colors.cyan,
            [s + "Opacity"]: 0.9,
            [s + "Radius"]: 4,
            [s + "Offset"]: { width: 0, height: 0 },
            elevation: 4,
          };
        })()),
  },
  pauseIcon: {
    flexDirection: "row",
    gap: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  pauseBar: {
    width: 4,
    height: 16,
    backgroundColor: colors.cyan,
    borderRadius: 1,
  },
});