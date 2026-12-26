import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { router } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { CanvasRenderer } from "@/components/CanvasRenderer";
import { GameErrorBoundary } from "@/components/GameErrorBoundary";
import {
  TouchActionButton,
  TouchHoldButton,
  TouchVirtualJoystick,
} from "@/components/controls";
import {
  GameInstructions,
  GameLayoutShell,
  GameScreen,
  GameTitle,
  HighScoreText,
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
import { colors, spacing, typography, HUD_ACCENT_TOKENS, HUD_SURFACE_TOKENS } from "@/theme";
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
    highScore,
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
    return (
      <GameScreen>
        <ScrollView
          testID="asteroids-campaign-scroll"
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.topBackRow}>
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
              <Text style={styles.backChipText}>← {campaignCopy.back_to_asteroids}</Text>
            </TouchableOpacity>
          </View>

          <GameTitle glowColor={colors.gold}>{campaignCopy.title}</GameTitle>
          <Text style={styles.subtitle}>{campaignCopy.subtitle}</Text>
          <GameInstructions>
            {Platform.OS === "web"
              ? campaignCopy.instructions_web
              : campaignCopy.instructions_touch}
          </GameInstructions>
          <HighScoreText label={t.common.record} score={highScore ?? 0} />

          {/* Play mode toggle */}
          <View testID="campaign-playmode-toggle" style={styles.playModeRow}>
            {(["free", "campaign"] as const).map((mode) => {
              const active = playMode === mode;
              const label =
                mode === "campaign"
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
                  style={[styles.playModeBtn, active && styles.playModeBtnActive]}
                  onPress={() => {
                    hapticSelection();
                    setPlayMode(mode);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityHint={hint}
                >
                  <Text
                    style={[styles.playModeBtnText, active && styles.playModeBtnTextActive]}
                    numberOfLines={1}
                  >
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Family filter chips */}
          <View testID="campaign-family-filters" style={styles.filterRow}>
            {FAMILY_FILTERS.map((fam) => {
              const active = familyFilter === fam;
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
                    {campaignCopy.families[fam]}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* 20-scenario card grid */}
          <View testID="campaign-scenario-grid" style={styles.grid}>
            {filteredScenarios.map((scenario) => {
              const copy = getScenarioCopy(scenario.level);
              const isSelected = scenario.level === selectedLevel;
              const biomePalette = ASTEROIDS_BIOMES[scenario.biome];
              const tags = copy?.tags ?? scenario.tags;
              return (
                <TouchableOpacity
                  key={scenario.level}
                  testID={`campaign-scenario-${scenario.level}`}
                  style={[
                    styles.card,
                    { borderColor: isSelected ? colors.gold : biomePalette.planetRim },
                    isSelected && styles.cardSelected,
                  ]}
                  onPress={() => handleLaunchScenario(scenario.level)}
                  accessibilityRole="button"
                  accessibilityLabel={`${scenario.level}. ${copy?.name ?? scenario.name}`}
                  accessibilityHint={copy?.subtitle ?? scenario.subtitle}
                >
                  <View style={styles.cardHeader}>
                    <View
                      style={[
                        styles.biomeDot,
                        { backgroundColor: biomePalette.planetRim },
                      ]}
                    />
                    <Text style={styles.cardNum}>
                      {String(scenario.level).padStart(2, "0")}
                    </Text>
                    <Text style={styles.cardFamily}>
                      {campaignCopy.families[scenario.family]}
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
                    {tags.slice(0, 2).map((tag) => (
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
        </ScrollView>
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

  const touchInput = game.getTouchInput();
  const touchSlot = showTouchControls ? (
    <View style={styles.touchRow}>
      <TouchVirtualJoystick touchState={touchInput} />
      <View style={styles.touchActionsCol}>
        <View style={styles.touchActionsRow}>
          <TouchHoldButton
            touchState={touchInput}
            buttonName="brake"
            label={campaignCopy.controls.brake}
          />
          <TouchActionButton
            touchState={touchInput}
            buttonName="hyperspace"
            label={campaignCopy.controls.hyperspace}
          />
        </View>
        <View style={styles.touchActionsRow}>
          <TouchHoldButton
            touchState={touchInput}
            buttonName="shield"
            label={campaignCopy.controls.shield}
          />
          <TouchHoldButton
            touchState={touchInput}
            buttonName="fire"
            label={campaignCopy.controls.fire}
          />
        </View>
      </View>
    </View>
  ) : null;

  const scenarioBadge = campaignCopy.hud.scenario_badge
    .replace("{level}", String(gameState.level))
    .replace("{max}", String(gameState.maxLevels));

  const showSolarAlert =
    gameState.solarPhase === "warn" || gameState.solarPhase === "flare";

  const overlaySlot =
    gameState.isVictory || gameState.isGameOver ? (
      <View testID="campaign-end-overlay" style={styles.overlay}>
        <Text style={styles.overlayTitle}>
          {gameState.isVictory
            ? campaignCopy.overlays.victory_title
            : campaignCopy.overlays.gameover_title}
        </Text>
        <Text style={styles.overlayScore}>
          {campaignCopy.overlays.final_score}: {gameState.score}
        </Text>
        <View style={styles.overlayButtons}>
          <NeonButton
            variant="cyan"
            onPress={() => {
              hapticSelection();
              void restart();
            }}
          >
            {campaignCopy.overlays.retry}
          </NeonButton>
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
    ) : isPaused ? (
      <View testID="campaign-pause-overlay" style={styles.overlay}>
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
    ) : null;

  return (
    <GameErrorBoundary gameId="asteroids-campaign20">
      <SafeAreaProvider>
        <GameLayoutShell
          topLeftSlot={
            <View style={styles.hudLeft}>
              <Text style={styles.hudStat}>
                {campaignCopy.hud.score}: {gameState.score}
              </Text>
              <Text style={styles.hudStat}>
                {campaignCopy.hud.lives}: {gameState.lives}
                {gameState.combo > 1 ? ` · ×${gameState.multiplier.toFixed(1)}` : ""}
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
              {showSolarAlert && (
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
                <Text style={styles.hudIconBtnText}>{campaignCopy.change_scenario}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                testID="campaign-hud-pause"
                style={styles.hudIconBtn}
                onPress={togglePause}
                accessibilityRole="button"
                accessibilityLabel={campaignCopy.hud.pause_a11y}
              >
                <Text style={styles.hudIconBtnText}>
                  {isPaused ? "▶" : "❚❚"}
                </Text>
              </TouchableOpacity>
            </View>
          }
          controlsSlot={touchSlot}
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
  scroll: {
    flex: 1,
    width: "100%",
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  topBackRow: {
    width: "100%",
    maxWidth: 920,
    flexDirection: "row",
    justifyContent: "flex-start",
  },
  backChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: HUD_ACCENT_TOKENS.cyanOverlay20,
    backgroundColor: HUD_SURFACE_TOKENS.notificationBackground,
  },
  backChipText: {
    color: colors.cyan,
    fontFamily: typography.game,
    fontSize: typography.sizes.xs,
    fontWeight: "700",
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: typography.sizes.sm,
    textAlign: "center",
    maxWidth: 560,
  },
  playModeRow: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  playModeBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: HUD_ACCENT_TOKENS.cyanOverlay20,
    backgroundColor: HUD_SURFACE_TOKENS.notificationBackground,
  },
  playModeBtnActive: {
    backgroundColor: colors.cyan,
    borderColor: colors.cyan,
  },
  playModeBtnText: {
    color: colors.cyan,
    fontFamily: typography.game,
    fontSize: typography.sizes.xs,
    fontWeight: "700",
    letterSpacing: 1,
  },
  playModeBtnTextActive: {
    color: colors.black,
  },
  filterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
    maxWidth: 920,
  },
  filterChip: {
    paddingHorizontal: spacing.sm,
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
    color: colors.black,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: spacing.sm,
    width: "100%",
    maxWidth: 920,
    paddingBottom: spacing.xl,
  },
  card: {
    width: 215,
    borderRadius: 10,
    borderWidth: 1,
    backgroundColor: HUD_SURFACE_TOKENS.notificationBackground,
    padding: spacing.sm,
    gap: 4,
  },
  cardSelected: {
    borderWidth: 2,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  biomeDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  cardNum: {
    color: colors.gold,
    fontFamily: typography.game,
    fontSize: typography.sizes.xs,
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
    fontSize: typography.sizes.sm,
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
    fontSize: 12,
    fontWeight: "700",
  },
  shieldBarTrack: {
    width: 84,
    height: 6,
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
    gap: 2,
  },
  hudScenarioTitle: {
    color: colors.gold,
    fontFamily: typography.game,
    fontSize: 13,
    fontWeight: "800",
  },
  hudObjective: {
    color: colors.cyan,
    fontFamily: typography.game,
    fontSize: 11,
    fontWeight: "700",
  },
  solarBadge: {
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.warning,
    backgroundColor: HUD_SURFACE_TOKENS.notificationBackground,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  solarBadgeText: {
    color: colors.warning,
    fontFamily: typography.game,
    fontSize: 10,
    fontWeight: "800",
  },
  hudRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  hudIconBtn: {
    borderRadius: 6,
    borderWidth: 1,
    borderColor: HUD_ACCENT_TOKENS.cyanOverlay20,
    backgroundColor: HUD_SURFACE_TOKENS.notificationBackground,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  hudIconBtnText: {
    color: colors.cyan,
    fontFamily: typography.game,
    fontSize: 11,
    fontWeight: "700",
  },
  touchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    width: "100%",
    paddingHorizontal: spacing.md,
  },
  touchActionsCol: {
    gap: 8,
  },
  touchActionsRow: {
    flexDirection: "row",
    gap: 8,
  },
  overlay: {
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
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
    fontSize: 24,
    fontWeight: "800",
    textAlign: "center",
  },
  overlayScore: {
    color: colors.white,
    fontFamily: typography.game,
    fontSize: 16,
    fontWeight: "700",
  },
  overlayButtons: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 10,
  },
});
