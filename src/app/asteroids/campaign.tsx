import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { router } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { CanvasRenderer } from "@/components/CanvasRenderer";
import { GameErrorBoundary } from "@/components/GameErrorBoundary";
import { CampaignTouchPad } from "@/components/asteroids/CampaignTouchPad";
import {
  GameInstructions,
  GameLayoutShell,
  GameScreen,
  NeonButton,
} from "@/components/ui";
import {
  ASTEROIDS_BIOMES,
  ASTEROIDS_CAMPAIGN_SCENARIOS,
  type AsteroidsPlayMode,
  type ScenarioFamily,
} from "@/games/asteroids/campaign20";
import { useActiveWorldGetter } from "@/hooks/useActiveWorldGetter";
import { useAsteroidsCampaignGame } from "@/hooks/useAsteroidsCampaignGame";
import { useShowTouchControls } from "@/hooks/useShowTouchControls";
import { useTranslation } from "@/hooks/useTranslation";
import { sharedScreenStyles } from "@/styles/SharedGameScreenStyles";
import { colors, spacing, typography, HUD_ACCENT_TOKENS, HUD_SURFACE_TOKENS, OVERLAY_TOKENS } from "@/theme";
import { hapticSelection } from "@/utils/haptics";

type FamilyFilter = "all" | ScenarioFamily;

const FAMILY_FILTERS: readonly FamilyFilter[] = [
  "all",
  "space",
  "enemies",
  "structures",
  "physics",
];

export default function AsteroidsCampaignScreen() {
  const { t } = useTranslation();
  const showTouchControls = useShowTouchControls();
  const { width, height } = useWindowDimensions();

  const isLandscape = width > height;
  const isSmallScreen = width < 600;

  const [started, setStarted] = useState(false);
  const [selectedLevel, setSelectedLevel] = useState<number>(1);
  const [playMode, setPlayMode] = useState<AsteroidsPlayMode>("free");
  const [familyFilter, setFamilyFilter] = useState<FamilyFilter>("all");

  const {
    game,
    gameState,
    isPaused,
    isReady,
    togglePause,
    restart,
    selectScenario,
    scenarios,
  } = useAsteroidsCampaignGame(started, selectedLevel, playMode);

  const getActiveWorld = useActiveWorldGetter(game, "[AsteroidsCampaignScreen]");

  const filteredScenarios = useMemo(() => {
    const list = scenarios.length > 0 ? scenarios : ASTEROIDS_CAMPAIGN_SCENARIOS;
    if (familyFilter === "all") return list;
    return list.filter((s) => s.family === familyFilter);
  }, [familyFilter, scenarios]);

  const campaignCopy = t.asteroids.campaign;
  const scenarioCopyMap = campaignCopy.scenarios;

  const getScenarioCopy = (level: number) =>
    scenarioCopyMap[String(level) as keyof typeof scenarioCopyMap];

  const handleLaunchScenario = (level: number) => {
    hapticSelection();
    setSelectedLevel(level);
    if (started && game) {
      void selectScenario(level, playMode);
    } else {
      setStarted(true);
    }
  };

  if (!started) {
    const activeScenario =
      ASTEROIDS_CAMPAIGN_SCENARIOS.find((s) => s.level === selectedLevel) ??
      ASTEROIDS_CAMPAIGN_SCENARIOS[0];
    const activeCopy = activeScenario ? getScenarioCopy(activeScenario.level) : undefined;

    return (
      <GameScreen>
        <View style={styles.selectorWrapper}>
          {/* Compact 44dp header */}
          <View style={styles.compactHeader}>
            <TouchableOpacity
              testID="campaign-back-button"
              style={styles.backChip}
              onPress={() => {
                hapticSelection();
                router.back();
              }}
              accessibilityRole="button"
              accessibilityLabel={campaignCopy.back_to_asteroids}
            >
              <Text style={styles.backChipText}>←</Text>
            </TouchableOpacity>

            <Text style={styles.compactTitle} numberOfLines={1}>
              {campaignCopy.title}
            </Text>

            <View testID="campaign-playmode-toggle" style={styles.playModePill}>
              {(["free", "campaign"] as const).map((mode) => {
                const active = playMode === mode;
                const label = isSmallScreen
                  ? mode === "campaign"
                    ? campaignCopy.play_mode_campaign_short
                    : campaignCopy.play_mode_free_short
                  : mode === "campaign"
                    ? campaignCopy.play_mode_campaign
                    : campaignCopy.play_mode_free;
                const hint =
                  mode === "campaign"
                    ? campaignCopy.play_mode_campaign_hint
                    : campaignCopy.play_mode_free_hint;

                return (
                  <TouchableOpacity
                    key={mode}
                    testID={`campaign-playmode-${mode}`}
                    style={[styles.playModeSegment, active && styles.playModeSegmentActive]}
                    onPress={() => {
                      hapticSelection();
                      setPlayMode(mode);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityHint={hint}
                  >
                    <Text
                      style={[
                        styles.playModeSegmentText,
                        active && styles.playModeSegmentTextActive,
                      ]}
                    >
                      {label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Single-row family filter chips */}
          <View testID="campaign-family-filters" style={styles.filterRow}>
            {FAMILY_FILTERS.map((fam) => {
              const active = familyFilter === fam;
              const label = isSmallScreen
                ? campaignCopy.families_short[fam]
                : campaignCopy.families[fam];
              return (
                <TouchableOpacity
                  key={fam}
                  testID={`campaign-filter-${fam}`}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                  onPress={() => {
                    hapticSelection();
                    setFamilyFilter(fam);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Scrollable 2-column (mobile) or multi-column (desktop) scenario grid */}
          <ScrollView
            testID="asteroids-campaign-scroll"
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <View testID="campaign-scenario-grid" style={styles.grid}>
              {filteredScenarios.map((scenario) => {
                const copy = getScenarioCopy(scenario.level);
                const isSelected = scenario.level === selectedLevel;
                const biomePalette = ASTEROIDS_BIOMES[scenario.biome];
                const tags = copy?.tags ?? scenario.tags;
                const hasBoss = Boolean(scenario.rules?.hasLeviathan);

                return (
                  <TouchableOpacity
                    key={scenario.level}
                    testID={`campaign-scenario-${scenario.level}`}
                    style={[
                      styles.card,
                      isSmallScreen ? styles.cardMobile : styles.cardDesktop,
                      { borderColor: isSelected ? colors.gold : biomePalette.planetRim },
                      isSelected && styles.cardSelected,
                    ]}
                    onPress={() => {
                      hapticSelection();
                      if (isSelected) {
                        handleLaunchScenario(scenario.level);
                      } else {
                        setSelectedLevel(scenario.level);
                      }
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`${scenario.level}. ${copy?.name ?? scenario.name}`}
                    accessibilityState={{ selected: isSelected }}
                    accessibilityHint={copy?.subtitle ?? scenario.subtitle}
                  >
                    <View style={styles.cardHeader}>
                      <View
                        style={[styles.biomeDot, { backgroundColor: biomePalette.planetRim }]}
                      />
                      <Text style={styles.cardNum}>
                        {String(scenario.level).padStart(2, "0")}
                        {hasBoss ? "★" : ""}
                      </Text>
                      <Text style={styles.cardFamily} numberOfLines={1}>
                        {campaignCopy.families_short[scenario.family]}
                      </Text>
                    </View>
                    <Text style={styles.cardTitle} numberOfLines={1}>
                      {copy?.name ?? scenario.name}
                    </Text>
                    <Text style={styles.cardSubtitle} numberOfLines={2}>
                      {copy?.subtitle ?? scenario.subtitle}
                    </Text>
                    <View style={styles.tagRow}>
                      <View style={styles.objectivePill}>
                        <Text style={styles.objectivePillText} numberOfLines={1}>
                          {campaignCopy.objectives[scenario.objective.kind]}
                        </Text>
                      </View>
                      {!isSmallScreen &&
                        tags.slice(0, 1).map((tag) => (
                          <View key={tag} style={styles.tagPill}>
                            <Text style={styles.tagPillText} numberOfLines={1}>
                              {tag}
                            </Text>
                          </View>
                        ))}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            {!isSmallScreen && (
              <GameInstructions>
                {Platform.OS === "web"
                  ? campaignCopy.instructions_web
                  : campaignCopy.instructions_touch}
              </GameInstructions>
            )}
          </ScrollView>

          {/* Sticky thumb-zone launch footer */}
          {activeScenario && (
            <View testID="campaign-sticky-footer" style={styles.stickyFooter}>
              <View style={styles.footerInfo}>
                <Text style={styles.footerTitle} numberOfLines={1}>
                  {String(activeScenario.level).padStart(2, "0")}.{" "}
                  {activeCopy?.name ?? activeScenario.name}
                </Text>
                <Text style={styles.footerSub} numberOfLines={1}>
                  {activeCopy?.subtitle ?? activeScenario.subtitle}
                </Text>
              </View>
              <TouchableOpacity
                testID="campaign-play-cta"
                style={styles.playCtaButton}
                onPress={() => handleLaunchScenario(activeScenario.level)}
                accessibilityRole="button"
                accessibilityLabel={campaignCopy.play_scenario}
              >
                <Text style={styles.playCtaText}>▶ {campaignCopy.play_scenario}</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </GameScreen>
    );
  }

  if (!game || !isReady) {
    return (
      <View style={sharedScreenStyles.container}>
        <ActivityIndicator size="large" color={colors.gold} />
        <Text style={styles.loadingText}>{campaignCopy.hud.loading}</Text>
      </View>
    );
  }

  const activeCopy = getScenarioCopy(gameState.level);
  const shieldRatio =
    gameState.shieldMax > 0
      ? Math.max(0, Math.min(1, gameState.shieldEnergy / gameState.shieldMax))
      : 0;
  const objectiveText =
    gameState.objectiveKind === "survival"
      ? `${activeCopy?.objective ?? gameState.objectiveLabel} · ${Math.ceil(gameState.survivalRemaining)}${campaignCopy.hud.seconds_unit}`
      : `${activeCopy?.objective ?? gameState.objectiveLabel} · ${gameState.objectiveProgress}/${gameState.objectiveTarget}`;

  const scenarioBadge = campaignCopy.hud.scenario_badge
    .replace("{level}", String(gameState.level))
    .replace("{max}", String(gameState.maxLevels));

  const portraitControlsHeight = showTouchControls
    ? Math.max(245, Math.min(310, Math.round(height * 0.36)))
    : 68;

  const controlsSlot = (
    <CampaignTouchPad
      touchState={game.getTouchInput()}
      isLandscape={isLandscape}
      showTouchControls={showTouchControls}
      level={gameState.level}
      maxLevels={gameState.maxLevels}
      solarPhase={gameState.solarPhase}
      onPrevScenario={() => {
        if (gameState.level > 1) {
          const prev = gameState.level - 1;
          setSelectedLevel(prev);
          void selectScenario(prev, playMode);
        }
      }}
      onNextScenario={() => {
        if (gameState.level < gameState.maxLevels) {
          const next = gameState.level + 1;
          setSelectedLevel(next);
          void selectScenario(next, playMode);
        }
      }}
      onRestartScenario={() => {
        void restart();
      }}
      onOpenSelector={() => setStarted(false)}
    />
  );

  const overlaySlot =
    gameState.isVictory || gameState.isGameOver ? (
      <View testID="campaign-end-overlay" style={styles.overlayBackdrop}>
        <View style={styles.overlayPanel}>
          <Text style={styles.overlayTitle}>
            {gameState.isVictory
              ? campaignCopy.overlays.victory_title
              : campaignCopy.overlays.gameover_title}
          </Text>
          <Text style={styles.overlayScore}>
            {campaignCopy.overlays.final_score}: {gameState.score}
          </Text>
          <View style={styles.overlayButtons}>
            {gameState.level < gameState.maxLevels && (
              <NeonButton
                variant="white"
                onPress={() => {
                  hapticSelection();
                  const next = gameState.level + 1;
                  setSelectedLevel(next);
                  void selectScenario(next, playMode);
                }}
              >
                {campaignCopy.overlays.next_scenario}
              </NeonButton>
            )}
            <NeonButton
              variant="cyan"
              onPress={() => {
                hapticSelection();
                void restart();
              }}
            >
              {campaignCopy.overlays.retry}
            </NeonButton>
            <NeonButton
              variant="pink"
              onPress={() => {
                hapticSelection();
                setStarted(false);
              }}
            >
              {campaignCopy.overlays.scenario_select}
            </NeonButton>
          </View>
        </View>
      </View>
    ) : isPaused ? (
      <View testID="campaign-pause-overlay" style={styles.overlayBackdrop}>
        <View style={styles.overlayPanel}>
          <Text style={styles.overlayTitle}>{campaignCopy.overlays.paused_title}</Text>
          <View style={styles.overlayButtons}>
            <NeonButton variant="cyan" onPress={togglePause}>
              {campaignCopy.overlays.resume}
            </NeonButton>
            <NeonButton variant="white" onPress={() => void restart()}>
              {campaignCopy.overlays.retry}
            </NeonButton>
            <NeonButton
              variant="pink"
              onPress={() => {
                hapticSelection();
                setStarted(false);
              }}
            >
              {campaignCopy.overlays.scenario_select}
            </NeonButton>
          </View>
        </View>
      </View>
    ) : null;

  return (
    <GameErrorBoundary gameId="asteroids-campaign20">
      <SafeAreaProvider>
        <GameLayoutShell
          controlsReservedHeight={isLandscape ? 0 : portraitControlsHeight}
          topLeftSlot={
            <View style={styles.hudLeft}>
              <Text style={styles.hudStat}>
                {String(gameState.score).padStart(5, "0")} ♥{gameState.lives}
                {gameState.combo > 1 ? ` ×${gameState.multiplier.toFixed(1)}` : ""}
              </Text>
              <View style={styles.shieldBarTrack}>
                <View
                  style={[
                    styles.shieldBarFill,
                    { width: `${Math.round(shieldRatio * 100)}%` },
                  ]}
                />
              </View>
            </View>
          }
          centerHudSlot={
            <View style={styles.hudCenter}>
              <Text style={styles.hudScenarioTitle} numberOfLines={1}>
                {scenarioBadge} · {activeCopy?.name ?? gameState.levelName}
              </Text>
              <Text style={styles.hudObjective} numberOfLines={1}>
                {objectiveText}
              </Text>
              {isLandscape && (gameState.solarPhase === "warn" || gameState.solarPhase === "flare") && (
                <View style={styles.solarBadge}>
                  <Text style={styles.solarBadgeText}>
                    {gameState.solarPhase === "flare"
                      ? campaignCopy.hud.solar_flare
                      : campaignCopy.hud.solar_warn}
                  </Text>
                </View>
              )}
            </View>
          }
          topRightSlot={
            <View style={styles.hudRight}>
              {isLandscape && (
                <>
                  <TouchableOpacity
                    testID="campaign-qa-prev-land"
                    style={styles.hudIconBtn}
                    disabled={gameState.level <= 1}
                    onPress={() => {
                      hapticSelection();
                      const prev = gameState.level - 1;
                      setSelectedLevel(prev);
                      void selectScenario(prev, playMode);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={campaignCopy.hud.qa_prev_a11y}
                  >
                    <Text style={styles.hudIconBtnText}>◀</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    testID="campaign-qa-next-land"
                    style={styles.hudIconBtn}
                    disabled={gameState.level >= gameState.maxLevels}
                    onPress={() => {
                      hapticSelection();
                      const next = gameState.level + 1;
                      setSelectedLevel(next);
                      void selectScenario(next, playMode);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={campaignCopy.hud.qa_next_a11y}
                  >
                    <Text style={styles.hudIconBtnText}>▶</Text>
                  </TouchableOpacity>
                </>
              )}
              <TouchableOpacity
                testID="campaign-hud-scenarios"
                style={styles.hudIconBtn}
                onPress={() => {
                  hapticSelection();
                  setStarted(false);
                }}
                accessibilityRole="button"
                accessibilityLabel={campaignCopy.hud.scenarios_a11y}
              >
                <Text style={styles.hudIconBtnText}>▦</Text>
              </TouchableOpacity>
              <TouchableOpacity
                testID="campaign-hud-pause"
                style={styles.hudIconBtn}
                onPress={togglePause}
                accessibilityRole="button"
                accessibilityLabel={campaignCopy.hud.pause_a11y}
              >
                <Text style={styles.hudIconBtnText}>{isPaused ? "▶" : "❚❚"}</Text>
              </TouchableOpacity>
            </View>
          }
          controlsSlot={controlsSlot}
          overlaySlot={overlaySlot}
          canvasSlot={
            <CanvasRenderer
              world={getActiveWorld}
              gameLoop={game.getGameLoop()}
              onInitialize={(renderer) => game.initializeRenderer(renderer)}
            />
          }
        />
      </SafeAreaProvider>
    </GameErrorBoundary>
  );
}

const styles = StyleSheet.create({
  selectorWrapper: {
    flex: 1,
    width: "100%",
    maxWidth: 940,
    alignSelf: "center",
    paddingTop: spacing.xs,
  },
  compactHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.sm,
    height: 44,
    gap: 8,
  },
  backChip: {
    minWidth: 44,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: HUD_ACCENT_TOKENS.cyanOverlay20,
    backgroundColor: HUD_SURFACE_TOKENS.notificationBackground,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  backChipText: {
    color: colors.cyan,
    fontFamily: typography.game,
    fontSize: 16,
    fontWeight: "800",
  },
  compactTitle: {
    flex: 1,
    color: colors.gold,
    fontFamily: typography.game,
    fontSize: 17,
    fontWeight: "800",
    letterSpacing: 1,
    textAlign: "center",
  },
  playModePill: {
    flexDirection: "row",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: HUD_ACCENT_TOKENS.cyanOverlay20,
    backgroundColor: HUD_SURFACE_TOKENS.notificationBackground,
    overflow: "hidden",
  },
  playModeSegment: {
    minWidth: 36,
    height: 34,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  playModeSegmentActive: {
    backgroundColor: colors.cyan,
  },
  playModeSegmentText: {
    color: colors.cyan,
    fontFamily: typography.game,
    fontSize: 11,
    fontWeight: "800",
  },
  playModeSegmentTextActive: {
    color: colors.background,
  },
  filterRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  filterChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: HUD_ACCENT_TOKENS.cyanOverlay20,
    backgroundColor: HUD_SURFACE_TOKENS.notificationBackground,
  },
  filterChipActive: {
    borderColor: colors.gold,
    backgroundColor: colors.gold,
  },
  filterChipText: {
    color: colors.white,
    fontFamily: typography.game,
    fontSize: 11,
    fontWeight: "700",
  },
  filterChipTextActive: {
    color: colors.background,
  },
  scroll: {
    flex: 1,
    width: "100%",
  },
  scrollContent: {
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 8,
    width: "100%",
  },
  card: {
    borderRadius: 10,
    borderWidth: 1,
    backgroundColor: HUD_SURFACE_TOKENS.notificationBackground,
    padding: spacing.sm,
    gap: 4,
  },
  cardMobile: {
    width: "48.6%",
  },
  cardDesktop: {
    width: 215,
  },
  cardSelected: {
    borderWidth: 2,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  biomeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  cardNum: {
    color: colors.gold,
    fontFamily: typography.game,
    fontSize: 12,
    fontWeight: "800",
  },
  cardFamily: {
    color: colors.textSecondary,
    fontSize: 10,
    marginLeft: "auto",
    textTransform: "uppercase",
  },
  cardTitle: {
    color: colors.white,
    fontFamily: typography.game,
    fontSize: 13,
    fontWeight: "700",
  },
  cardSubtitle: {
    color: colors.textSecondary,
    fontSize: 11,
    minHeight: 28,
  },
  tagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
    marginTop: 2,
  },
  objectivePill: {
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.cyan,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  objectivePillText: {
    color: colors.cyan,
    fontSize: 9,
    fontWeight: "700",
  },
  tagPill: {
    borderRadius: 4,
    borderWidth: 1,
    borderColor: HUD_ACCENT_TOKENS.cyanOverlay20,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  tagPillText: {
    color: colors.textSecondary,
    fontSize: 9,
  },
  stickyFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: HUD_ACCENT_TOKENS.cyanOverlay20,
    backgroundColor: HUD_SURFACE_TOKENS.notificationBackground,
  },
  footerInfo: {
    flex: 1,
    minWidth: 0,
  },
  footerTitle: {
    color: colors.white,
    fontFamily: typography.game,
    fontSize: 13,
    fontWeight: "800",
  },
  footerSub: {
    color: colors.textSecondary,
    fontSize: 11,
  },
  playCtaButton: {
    minWidth: 112,
    height: 48,
    borderRadius: 8,
    backgroundColor: colors.gold,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.md,
  },
  playCtaText: {
    color: colors.background,
    fontFamily: typography.game,
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  loadingText: {
    color: colors.white,
    marginTop: 16,
    fontFamily: "monospace",
    fontSize: 16,
  },
  hudLeft: {
    gap: 2,
    paddingHorizontal: spacing.xs,
  },
  hudStat: {
    color: colors.white,
    fontFamily: typography.game,
    fontSize: 11,
    fontWeight: "700",
  },
  shieldBarTrack: {
    width: 72,
    height: 5,
    borderRadius: 3,
    backgroundColor: HUD_ACCENT_TOKENS.cyanOverlay20,
    overflow: "hidden",
  },
  shieldBarFill: {
    height: "100%",
    backgroundColor: colors.cyan,
  },
  hudCenter: {
    alignItems: "center",
    gap: 1,
    maxWidth: 180,
  },
  hudScenarioTitle: {
    color: colors.gold,
    fontFamily: typography.game,
    fontSize: 12,
    fontWeight: "800",
  },
  hudObjective: {
    color: colors.cyan,
    fontFamily: typography.game,
    fontSize: 10,
    fontWeight: "700",
  },
  solarBadge: {
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.warning,
    backgroundColor: HUD_SURFACE_TOKENS.notificationBackground,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  solarBadgeText: {
    color: colors.warning,
    fontFamily: typography.game,
    fontSize: 9,
    fontWeight: "800",
  },
  hudRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  hudIconBtn: {
    minWidth: 34,
    height: 32,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: HUD_ACCENT_TOKENS.cyanOverlay20,
    backgroundColor: HUD_SURFACE_TOKENS.notificationBackground,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  hudIconBtnText: {
    color: colors.cyan,
    fontFamily: typography.game,
    fontSize: 12,
    fontWeight: "800",
  },
  overlayBackdrop: {
    flex: 1,
    alignSelf: "stretch",
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: OVERLAY_TOKENS.scrim70,
  },
  overlayPanel: {
    alignSelf: "center",
    width: "100%",
    maxWidth: 960,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.gold,
    backgroundColor: HUD_SURFACE_TOKENS.notificationBackground,
  },
  overlayTitle: {
    color: colors.gold,
    fontFamily: typography.game,
    fontSize: 20,
    fontWeight: "800",
    textAlign: "center",
  },
  overlayScore: {
    color: colors.white,
    fontFamily: typography.game,
    fontSize: 15,
    fontWeight: "700",
    textAlign: "center",
  },
  overlayButtons: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
  },
});
