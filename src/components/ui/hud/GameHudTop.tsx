import React, { useEffect } from "react";
import { View, Text, StyleSheet, Platform } from "react-native";
import { useTranslation } from "@/hooks/useTranslation";
import { useGameTheme, useHudProfile, useReduceMotion } from "@/hooks";
import { HudIconButton } from "./index";
import Animated, { useAnimatedStyle, useSharedValue, withTiming, withSequence } from "react-native-reanimated";
import { colors, semanticColors, DEFAULT_HUD_TOKENS, HUD_SURFACE_TOKENS, typography } from "@/theme";
import { useOptionalGameLayoutShell } from "../GameLayoutShell";

export function formatScore(score: number): string {
  const safeScore = Number.isFinite(score) ? Math.max(0, Math.floor(score)) : 0;
  const digits = String(safeScore).padStart(8, "0");
  return digits;
}

export function formatLevel(level: number): string {
  return String(Math.max(1, level)).padStart(2, "0");
}

interface GameHudTopProps {
  lives: number;
  score: number;
  level: number;
  highScore: number;
  isGameOver: boolean;
  isPaused?: boolean;
  onPause?: () => void;
  theme?: {
    title?: string;
    subTitle?: string;
    sectorLabel?: string;
    scoreLabel?: string;
    colors?: {
      panel?: string;
      border?: string;
      system?: string;
      warning?: string;
      danger?: string;
    };
  };
}

function useCriticalLifeFeedback(
  lives: number,
  reduceMotion: boolean,
  defaultSystemColor: string,
  warningColor: string,
  dangerColor: string
) {
  const isCritical = lives >= 1 && lives <= 2;
  const lifeAccentColor = lives === 1 ? dangerColor : isCritical ? warningColor : defaultSystemColor;

  const lifeShake = useSharedValue(0);
  const lifeFlash = useSharedValue(0);
  const criticalPulse = useSharedValue(1);
  const prevLivesRef = React.useRef(lives);

  useEffect(() => {
    if (lives < prevLivesRef.current && prevLivesRef.current > 0 && !reduceMotion) {
      lifeFlash.value = withSequence(
        withTiming(1, { duration: 50 }),
        withTiming(0, { duration: 300 })
      );
      lifeShake.value = withSequence(
        withTiming(6, { duration: 50 }),
        withTiming(-6, { duration: 100 }),
        withTiming(3, { duration: 100 }),
        withTiming(0, { duration: 100 })
      );
    }
    prevLivesRef.current = lives;
  }, [lives, reduceMotion, lifeFlash, lifeShake]);

  useEffect(() => {
    if (isCritical && !reduceMotion) {
      criticalPulse.value = withSequence(
        withTiming(1.08, { duration: 100 }),
        withTiming(0.96, { duration: 100 }),
        withTiming(1, { duration: 100 })
      );
    } else {
      criticalPulse.value = withTiming(1, { duration: 100 });
    }
  }, [isCritical, lives, reduceMotion, criticalPulse]);

  const animatedLifeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: lifeShake.value }, { scale: criticalPulse.value }],
    backgroundColor: lifeFlash.value > 0.1 ? HUD_SURFACE_TOKENS.dangerFlash35 : "transparent",
  }));

  const visibleIconCount = Math.min(lives, 2);
  const memoizedIcons = React.useMemo(() => {
    if (lives <= 0) return null;
    return Array.from({ length: visibleIconCount }).map((_, index) => (
      <ShipLifeIcon key={`life-icon-${index}`} color={lifeAccentColor} />
    ));
  }, [lives, visibleIconCount, lifeAccentColor]);

  return { isCritical, lifeAccentColor, animatedLifeStyle, memoizedIcons };
}

interface GameHudLivesProps {
  lives: number;
  isGameOver: boolean;
  isPaused?: boolean;
  onPause?: () => void;
  theme?: GameHudTopProps["theme"];
}

/**
 * Minimal top-left lives panel (P0) without decorative module codes or titles.
 */
export const GameHudLives: React.FC<GameHudLivesProps> = ({
  lives,
  isGameOver,
  isPaused,
  onPause,
  theme,
}) => {
  const { t } = useTranslation();
  const { tokens, reduceMotion: themeReduceMotion } = useGameTheme();
  const profile = useHudProfile();
  const shell = useOptionalGameLayoutShell();
  const isCompact = Boolean(shell?.isCompact) || profile === "compact";
  const reduceMotion = useReduceMotion() || themeReduceMotion;

  const showPauseButton = Platform.OS !== "web" && !isGameOver;
  const defaultSystemColor = theme?.colors?.system ?? tokens.semantic.system;
  const warningColor = theme?.colors?.warning ?? tokens.semantic.warning;
  const dangerColor = theme?.colors?.danger ?? tokens.semantic.danger;

  const { isCritical, lifeAccentColor, animatedLifeStyle, memoizedIcons } =
    useCriticalLifeFeedback(lives, reduceMotion, defaultSystemColor, warningColor, dangerColor);

  const panelBg = theme?.colors?.panel ?? DEFAULT_HUD_TOKENS.surfaces.hudBackground;
  const borderColor = theme?.colors?.border ?? lifeAccentColor;

  return (
    <View style={styles.slotGroup}>
      <Animated.View
        dataSet={{ hudItem: "hud-lives" }}
        style={[
          styles.minimalPanel,
          isCompact && styles.minimalPanelCompact,
          { backgroundColor: panelBg, borderColor },
          animatedLifeStyle,
          isCritical && styles.criticalPulseContainer,
        ]}
        accessibilityRole="text"
        accessibilityLabel={t.accessibility?.lives_remaining_label?.replace("{lives}", String(lives)) ?? `${lives} lives remaining`}
      >
        {lives > 0 ? (
          <View style={styles.expandedLifeGroup}>
            <Text style={[isCompact ? styles.compactLivesNumber : styles.expandedLivesNumber, { color: lifeAccentColor }]}>
              {lives}
            </Text>
            <View style={styles.expandedIconsGroup}>{memoizedIcons}</View>
          </View>
        ) : (
          <Text style={styles.signalLostMini}>LOST</Text>
        )}
      </Animated.View>

      {showPauseButton && onPause && (
        <HudIconButton
          icon={<PauseIcon />}
          onPress={onPause}
          accessibilityLabel={isPaused ? t.accessibility?.resume_game_label ?? "Resume" : t.accessibility?.pause_game_label ?? "Pause"}
          accessibilityHint={t.accessibility?.pause_button_hint ?? "Pause game"}
          variant="pause"
        />
      )}
    </View>
  );
};

interface GameHudScoreProps {
  score: number;
  theme?: GameHudTopProps["theme"];
}

/**
 * Minimal centered score readout (P1) using tabular digits without decorative sublabels.
 */
export const GameHudScore: React.FC<GameHudScoreProps> = ({ score, theme }) => {
  const { tokens } = useGameTheme();
  const profile = useHudProfile();
  const shell = useOptionalGameLayoutShell();
  const isCompact = Boolean(shell?.isCompact) || profile === "compact";

  const systemColor = theme?.colors?.system ?? tokens.semantic.system;
  const panelBg = theme?.colors?.panel ?? DEFAULT_HUD_TOKENS.surfaces.hudBackground;
  const borderColor = theme?.colors?.border ?? colors.border;

  return (
    <View
      dataSet={{ hudItem: "hud-score" }}
      style={[
        styles.minimalPanel,
        isCompact && styles.minimalPanelCompact,
        { backgroundColor: panelBg, borderColor },
      ]}
      accessibilityRole="text"
      accessibilityLabel={`Puntuación ${score}`}
    >
      <Text style={[styles.minimalScoreValue, isCompact && styles.minimalScoreValueCompact, { color: systemColor }]}>
        {formatScore(score)}
      </Text>
    </View>
  );
};

export const GameHudTop: React.FC<GameHudTopProps> = ({
  lives,
  score,
  level,
  highScore,
  isGameOver,
  isPaused,
  onPause,
  theme,
}) => {
  const { t } = useTranslation();
  const { tokens, reduceMotion: themeReduceMotion } = useGameTheme();
  const themeProfile = useHudProfile();
  const shell = useOptionalGameLayoutShell();
  const profile = shell?.isCompact ? "compact" : themeProfile;
  const reduceMotion = useReduceMotion() || themeReduceMotion;

  const showPauseButton = Platform.OS !== "web" && !isGameOver;
  const paddingTop = 0;

  const titleText = theme?.title ?? "ODISEA-7";
  const subTitleText = theme?.subTitle ?? "PILOT LINK // ACTIVE";
  const scoreLabelText = theme?.scoreLabel ?? "SCORE_MATCH";
  const sectorLabelText = theme?.sectorLabel ?? "KEPLER-791";

  const defaultSystemColor = theme?.colors?.system ?? tokens.semantic.system;
  const warningColor = theme?.colors?.warning ?? tokens.semantic.warning;
  const dangerColor = theme?.colors?.danger ?? tokens.semantic.danger;

  const { isCritical, lifeAccentColor, animatedLifeStyle, memoizedIcons } =
    useCriticalLifeFeedback(lives, reduceMotion, defaultSystemColor, warningColor, dangerColor);

  if (profile === "compact") {
    return (
      <Animated.View style={[styles.topBar, { paddingTop }]}>
        <View
          dataSet={{ hudItem: "hud-compact-bar" }}
          style={[styles.compactBar, showPauseButton && styles.compactBarWithPause]}
        >
          <Animated.View
            style={[
              styles.compactLifeContainer,
              animatedLifeStyle,
              isCritical && styles.criticalPulseContainer,
            ]}
            accessibilityRole="text"
            accessibilityLabel={t.accessibility?.lives_remaining_label?.replace("{lives}", String(lives)) ?? `${lives} lives remaining`}
          >
            {lives > 0 ? (
              <View style={styles.compactLifeRow}>
                <Text style={[styles.compactLivesNumber, { color: lifeAccentColor }]}>{lives}</Text>
                <View style={styles.compactIconsGroup}>{memoizedIcons}</View>
              </View>
            ) : (
              <Text style={styles.signalLostMini}>LOST</Text>
            )}
          </Animated.View>

          <View style={styles.compactScoreBlock}>
            <Text style={[styles.compactScoreValue, { color: defaultSystemColor }]}>{formatScore(score)}</Text>
          </View>

          {showPauseButton && onPause && (
            <HudIconButton
              icon={<PauseIcon />}
              onPress={onPause}
              accessibilityLabel={isPaused ? t.accessibility?.resume_game_label ?? "Resume" : t.accessibility?.pause_game_label ?? "Pause"}
              accessibilityHint={t.accessibility?.pause_button_hint ?? "Pause game"}
              variant="pause"
            />
          )}
        </View>
      </Animated.View>
    );
  }

  return (
    <Animated.View style={[styles.topBar, { paddingTop }]}>
      {Platform.OS !== "web" && (
        <View style={styles.skiaBlur} pointerEvents="none" />
      )}

      <View style={[styles.hudContent, showPauseButton && styles.hudContentWithPause]}>
        <HudPanel
          style={styles.hudLeftPanel}
          accent={lives === 1 ? "danger" : isCritical ? "warning" : "system"}
          moduleCode="LIFE//01"
          themeColors={theme?.colors}
          accessibilityRole="text"
          accessibilityLabel={t.accessibility?.lives_remaining_label?.replace("{lives}", String(lives)) ?? `${lives} lives remaining`}
        >
          <Text testID="hud-kicker" style={[styles.hudKicker, theme?.colors?.system ? { color: theme.colors.system } : null]}>{titleText}</Text>
          <Animated.View style={[styles.lifeRow, animatedLifeStyle]}>
            {lives > 0 ? (
              <View style={styles.expandedLifeGroup}>
                <Text style={[styles.expandedLivesNumber, { color: lifeAccentColor }]}>{lives}</Text>
                <View style={styles.expandedIconsGroup}>{memoizedIcons}</View>
              </View>
            ) : (
              <Text style={styles.signalLostMini}>SIGNAL LOST</Text>
            )}
          </Animated.View>
          <Text style={styles.hudMicro}>{subTitleText}</Text>
        </HudPanel>

        <HudPanel
          style={styles.hudScorePanel}
          accent="system"
          moduleCode="SCR//02"
          themeColors={theme?.colors}
          accessibilityRole="text"
          accessibilityLabel={t.accessibility?.current_score_label?.replace("{score}", String(score)).replace("{highScore}", String(highScore)) ?? `Current score ${score}, high score ${highScore}`}
        >
          <Text style={styles.hudLabel}>{scoreLabelText}</Text>
          <Text style={[styles.hudScoreValue, { color: defaultSystemColor }]}>{formatScore(score)}</Text>
          <Text style={styles.hudMicro}>RECORD {formatScore(highScore)}</Text>
        </HudPanel>

        <HudPanel
          style={styles.hudRightPanel}
          accent="warning"
          moduleCode="NAV//03"
          themeColors={theme?.colors}
          accessibilityRole="text"
          accessibilityLabel={t.accessibility?.sector_threat_label?.replace("{level}", formatLevel(level)) ?? `Sector threat level ${formatLevel(level)}`}
        >
          <Text style={styles.hudLabel}>{sectorLabelText}</Text>
          <Text style={[styles.sectorValue, { color: warningColor }]}>SECTOR {formatLevel(level)}</Text>
          <View style={styles.threatRow}>
            <Text style={styles.hudMicro}>THREAT</Text>
            <View style={styles.threatBars}>
              <View style={[styles.threatBarOn, { backgroundColor: warningColor }]} />
              <View style={[styles.threatBarOn, { backgroundColor: warningColor }]} />
              <View style={[styles.threatBarOn, { backgroundColor: warningColor }]} />
              <View style={styles.threatBarOff} />
            </View>
          </View>
        </HudPanel>
      </View>
    </Animated.View>
  );
};

// ============================================================================
// Internal Components
// ============================================================================

const ShipLifeIcon: React.FC<{ color?: string }> = ({ color = semanticColors.system }) => (
  <View style={styles.shipLifeIcon}>
    <View style={[styles.shipNose, { borderBottomColor: color }]} />
    <View style={[styles.shipBody, { backgroundColor: color }]} />
    <View style={[styles.shipWingLeft, { backgroundColor: color }]} />
    <View style={[styles.shipWingRight, { backgroundColor: color }]} />
  </View>
);

const PauseIcon: React.FC = () => (
  <View style={styles.pauseIcon}>
    <View style={styles.pauseBar} />
    <View style={styles.pauseBar} />
  </View>
);

interface HudPanelProps {
  children: React.ReactNode;
  style?: any;
  accent?: "system" | "warning" | "success" | "danger";
  moduleCode?: string;
  themeColors?: { panel?: string; border?: string; system?: string; warning?: string; danger?: string };
  accessibilityRole?: any;
  accessibilityLabel?: string;
}

const HudPanel: React.FC<HudPanelProps> = ({
  children,
  style,
  accent = "system",
  moduleCode,
  themeColors,
  accessibilityRole,
  accessibilityLabel,
}) => {
  const { tokens } = useGameTheme();

  const accentColor =
    accent === "warning"
      ? tokens.semantic.warning
      : accent === "success"
      ? tokens.semantic.success
      : accent === "danger"
      ? tokens.semantic.danger
      : tokens.semantic.system;

  const panelBg = themeColors?.panel ?? DEFAULT_HUD_TOKENS.surfaces.hudBackground;
  const borderColor = themeColors?.border ?? colors.border;

  return (
    <View
      dataSet={{ hudItem: moduleCode ?? "hud-panel" }}
      style={[styles.hudPanel, { backgroundColor: panelBg, borderColor }, style]}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
    >
      <TechnicalCorners color={accentColor} compact />
      <View style={[styles.panelAccentTop, { backgroundColor: accentColor }]} />
      <View style={[styles.panelAccentBottom, { backgroundColor: accentColor }]} />
      {moduleCode && (
        <Text testID={`hud-module-${moduleCode}`} style={[styles.moduleCode, { color: accentColor }]}>
          {moduleCode}
        </Text>
      )}
      {children}
    </View>
  );
}

function TechnicalCorners({ color, compact }: { color: string; compact?: boolean }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={[styles.cornerMark, styles.cornerTopLeft, compact && styles.cornerMarkCompact, { borderColor: color }]} />
      <View style={[styles.cornerMark, styles.cornerTopRight, compact && styles.cornerMarkCompact, { borderColor: color }]} />
      <View style={[styles.cornerMark, styles.cornerBottomLeft, compact && styles.cornerMarkCompact, { borderColor: color }]} />
      <View style={[styles.cornerMark, styles.cornerBottomRight, compact && styles.cornerMarkCompact, { borderColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  slotGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  minimalPanel: {
    backgroundColor: DEFAULT_HUD_TOKENS.surfaces.hudBackground,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    minHeight: 40,
    justifyContent: "center",
    alignItems: "center",
  },
  minimalPanelCompact: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    minHeight: 36,
  },
  minimalScoreValue: {
    fontFamily: typography.game,
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: 1.5,
  },
  minimalScoreValueCompact: {
    fontSize: 18,
    letterSpacing: 1,
  },
  topBar: {
    paddingHorizontal: 10,
    paddingBottom: 8,
    overflow: "hidden",
  },
  hudContent: {
    flexDirection: "row",
    alignItems: "stretch",
  },
  hudContentWithPause: {
    paddingRight: 58,
  },
  hudPanel: {
    minHeight: 68,
    backgroundColor: DEFAULT_HUD_TOKENS.surfaces.hudBackground,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginHorizontal: 3,
    justifyContent: "center",
    overflow: "hidden",
  },
  moduleCode: {
    alignSelf: "flex-end",
    marginBottom: 2,
    fontFamily: "monospace",
    fontSize: 7,
    fontWeight: "900",
    letterSpacing: 0.8,
    opacity: 0.2,
  },
  cornerMark: {
    position: "absolute",
    width: 14,
    height: 14,
    opacity: 0.68,
  },
  cornerMarkCompact: {
    width: 8,
    height: 8,
    opacity: 0.5,
  },
  cornerTopLeft: { top: 5, left: 5, borderTopWidth: 1, borderLeftWidth: 1 },
  cornerTopRight: { top: 5, right: 5, borderTopWidth: 1, borderRightWidth: 1 },
  cornerBottomLeft: { bottom: 5, left: 5, borderBottomWidth: 1, borderLeftWidth: 1 },
  cornerBottomRight: { right: 5, bottom: 5, borderRightWidth: 1, borderBottomWidth: 1 },
  hudLeftPanel: { flex: 0.95, alignItems: "flex-start" },
  hudScorePanel: { flex: 1.22, alignItems: "center" },
  hudRightPanel: { flex: 1, alignItems: "flex-end" },
  panelAccentTop: { position: "absolute", top: 0, left: 0, width: 26, height: 2 },
  panelAccentBottom: { position: "absolute", right: 0, bottom: 0, width: 26, height: 2 },
  hudKicker: {
    color: colors.white,
    fontFamily: "sans-serif-condensed",
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 2.1,
  },
  hudLabel: {
    color: HUD_SURFACE_TOKENS.textSecondary,
    fontFamily: "sans-serif-condensed",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.5,
  },
  hudMicro: {
    color: HUD_SURFACE_TOKENS.textSecondary,
    fontFamily: "monospace",
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 0.8,
    marginTop: 4,
  },
  lifeRow: { minHeight: 20, marginTop: 3, flexDirection: "row", alignItems: "center" },
  signalLostMini: {
    color: semanticColors.danger,
    fontFamily: "monospace",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.1,
  },
  expandedLifeGroup: { flexDirection: "row", alignItems: "center" },
  expandedLivesNumber: {
    fontFamily: "monospace",
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: 1,
    marginRight: 6,
  },
  expandedIconsGroup: { flexDirection: "row", alignItems: "center" },
  hudScoreValue: {
    color: semanticColors.system,
    fontFamily: "monospace",
    fontSize: 25,
    fontWeight: "800",
    letterSpacing: 2.1,
    marginTop: 1,
  },
  sectorValue: {
    color: semanticColors.warning,
    fontFamily: "monospace",
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 1.3,
    marginTop: 3,
  },
  threatRow: { flexDirection: "row", alignItems: "center", marginTop: 4 },
  threatBars: { flexDirection: "row", marginLeft: 6 },
  threatBarOn: { width: 8, height: 3, backgroundColor: semanticColors.warning, marginLeft: 2 },
  threatBarOff: { width: 8, height: 3, backgroundColor: HUD_SURFACE_TOKENS.warningSurface18, marginLeft: 2 },

  // Compact layout
  compactBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: DEFAULT_HUD_TOKENS.surfaces.hudBackground,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  compactBarWithPause: { marginRight: 52 },
  compactLifeContainer: { paddingHorizontal: 4, paddingVertical: 2, borderRadius: 4, justifyContent: "center" },
  compactLifeRow: { flexDirection: "row", alignItems: "center" },
  compactLivesNumber: {
    fontFamily: "monospace",
    fontSize: 20,
    fontWeight: "900",
    letterSpacing: 1,
    marginRight: 4,
  },
  compactIconsGroup: { flexDirection: "row", alignItems: "center" },
  criticalPulseContainer: {
    borderWidth: 1,
    borderColor: HUD_SURFACE_TOKENS.warningBorder40,
    backgroundColor: HUD_SURFACE_TOKENS.warningSurface08,
  },
  compactScoreBlock: { flex: 1, alignItems: "center", justifyContent: "center" },
  compactScoreValue: {
    fontFamily: "monospace",
    fontSize: 30,
    fontWeight: "900",
    letterSpacing: 2.4,
  },
  skiaBlur: {
    ...StyleSheet.absoluteFill,
  },

  // Pause icon
  pauseIcon: {
    flexDirection: "row",
    gap: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  pauseBar: {
    width: 4,
    height: 16,
    backgroundColor: semanticColors.system,
    borderRadius: 1,
  },

  // Ship life icon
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
    borderBottomColor: semanticColors.system,
  },
  shipBody: {
    width: 6,
    height: 10,
    backgroundColor: semanticColors.system,
    marginTop: -2,
  },
  shipWingLeft: {
    width: 10,
    height: 2,
    backgroundColor: semanticColors.system,
    marginTop: 2,
    transform: [{ rotate: "-25deg" }],
    marginLeft: -2,
  },
  shipWingRight: {
    width: 10,
    height: 2,
    backgroundColor: semanticColors.system,
    marginTop: -2,
    transform: [{ rotate: "25deg" }],
    marginRight: -2,
  },
});

// Exports are already declared above with `export function`