import { useEffect, useRef, useState } from "react";
import { View, Text, Platform, ActivityIndicator, StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { TouchInputState } from "@arcadekernel/core";
import { CanvasRenderer } from "@/components/CanvasRenderer";
import { GameErrorBoundary } from "@/components/GameErrorBoundary";
import { TouchVirtualJoystick, TouchActionButton } from "@/components/controls";
import { useStreetsGame } from "@/hooks/useStreetsGame";
import { useTouchInputStateResource } from "@/hooks/useTouchInputStateResource";
import { useActiveWorldGetter } from "@/hooks/useActiveWorldGetter";
import { useTranslation } from "@/hooks/useTranslation";
import { useShowTouchControls } from "@/hooks/useShowTouchControls";
import { hapticSelection } from "@/utils/haptics";
import { sharedScreenStyles } from "@/styles/SharedGameScreenStyles";
import { colors } from "@/theme";
import {
  GameScreen,
  GameTitle,
  GameInstructions,
  HighScoreText,
  BackButton,
  NeonButton,
  GameLayoutShell,
} from "@/components/ui";

function readSeedFromLocation(): number | undefined {
  if (Platform.OS !== "web" || typeof window === "undefined") return undefined;
  const raw = new URLSearchParams(window.location.search).get("seed");
  if (raw === null) return undefined;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export default function StreetsScreen() {
  const { t } = useTranslation();
  const showTouchControls = useShowTouchControls();
  const [started, setStarted] = useState(false);
  const [seed] = useState<number | undefined>(readSeedFromLocation);

  const { game, gameState, isPaused, isReady, togglePause, restart, highScore } =
    useStreetsGame(started, seed);

  const touchStateRef = useRef<TouchInputState | null>(null);
  if (!touchStateRef.current) {
    touchStateRef.current = new TouchInputState();
  }

  const getActiveWorld = useActiveWorldGetter(game, "[StreetsScreen]");
  useTouchInputStateResource(game, touchStateRef);

  useEffect(() => {
    if (!game || !isReady) return;
    game.getWorld().setResource("StreetsHudStrings", t.streetsHud);
  }, [game, isReady, t.streetsHud]);

  if (!started) {
    return (
      <GameScreen>
        <BackButton label={t.common.menu} />
        <GameTitle glowColor={colors.warning}>{t.menu.streets}</GameTitle>
        <GameInstructions>
          {Platform.OS === "web"
            ? t.streetsHud.instructionsWeb
            : t.common.touch_controls}
        </GameInstructions>
        <HighScoreText label={t.common.record} score={highScore} />
        <View style={sharedScreenStyles.buttonRow}>
          <NeonButton
            variant="cyan"
            onPress={() => {
              hapticSelection();
              setStarted(true);
            }}
            accessibilityLabel={t.common.solo}
          >
            {t.common.solo}
          </NeonButton>
        </View>
      </GameScreen>
    );
  }

  if (!game || !isReady) {
    return (
      <View style={sharedScreenStyles.container}>
        <ActivityIndicator size="large" color={colors.warning} />
      </View>
    );
  }

  const touchSlot = showTouchControls ? (
    <View style={styles.touchRow}>
      <TouchVirtualJoystick touchState={touchStateRef.current} />
      <View style={styles.buttonsCol}>
        <TouchActionButton
          touchState={touchStateRef.current}
          buttonName="attack"
          label={t.streetsHud.attackLabel}
        />
        <TouchActionButton
          touchState={touchStateRef.current}
          buttonName="jump"
          label={t.streetsHud.jumpLabel}
        />
        <TouchActionButton
          touchState={touchStateRef.current}
          buttonName="special"
          label={t.streetsHud.specialLabel}
        />
      </View>
    </View>
  ) : null;

  return (
    <GameErrorBoundary gameId="streets">
      <SafeAreaProvider>
        <GameLayoutShell
          topLeftSlot={<BackButton label={t.common.menu} />}
          centerHudSlot={
            <Text style={styles.hudText}>
              {t.menu.level} {gameState.stageIndex + 1} · {gameState.comboCount}x
            </Text>
          }
          topRightSlot={
            <NeonButton variant="pink" onPress={togglePause}>
              {isPaused ? t.common.resume : t.common.pause}
            </NeonButton>
          }
          controlsSlot={touchSlot}
          overlaySlot={
            gameState.isGameOver ? (
              <View style={styles.overlay}>
                <Text style={styles.overlayTitle}>
                  {gameState.outcome === "victory" ? t.common.victory : t.common.game_over}
                </Text>
                <NeonButton variant="cyan" onPress={() => restart()}>
                  {t.common.retry}
                </NeonButton>
              </View>
            ) : null
          }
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
  hudText: {
    color: colors.neutral[100],
    fontWeight: "700",
    fontSize: 15,
  },
  touchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    width: "100%",
    paddingHorizontal: 16,
  },
  buttonsCol: {
    flexDirection: "row",
    gap: 10,
  },
  overlay: {
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
  overlayTitle: {
    color: colors.warning,
    fontSize: 28,
    fontWeight: "800",
  },
});
