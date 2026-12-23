import { useState, useRef } from "react";
import { View, Text, Platform, ActivityIndicator, StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { TouchInputState } from "@tiny-aster/core";
import { CanvasRenderer } from "@/components/CanvasRenderer";
import { GameErrorBoundary } from "@/components/GameErrorBoundary";
import { TouchVirtualJoystick, TouchActionButton, TouchHoldButton } from "@/components/controls";
import { useShogunGame } from "@/hooks/useShogunGame";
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
import { SHOGUN_VIEW_HEIGHT, SHOGUN_VIEW_WIDTH, formatShogunTimer } from "@/games/shogun/shogunRules";

function readSeedFromLocation(): number | undefined {
  if (Platform.OS !== "web" || typeof window === "undefined") return undefined;
  const raw = new URLSearchParams(window.location.search).get("seed");
  if (raw === null) return undefined;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export default function ShogunScreen() {
  const { t } = useTranslation();
  const showTouchControls = useShowTouchControls();
  const [started, setStarted] = useState(false);
  const [seed] = useState<number | undefined>(readSeedFromLocation);

  const { game, gameState, isPaused, isReady, togglePause, restart, highScore } =
    useShogunGame(started, seed);

  const touchStateRef = useRef<TouchInputState | null>(null);
  if (!touchStateRef.current) {
    touchStateRef.current = new TouchInputState();
  }

  const getActiveWorld = useActiveWorldGetter(game, "[ShogunScreen]");
  useTouchInputStateResource(game, touchStateRef);

  if (!started) {
    return (
      <GameScreen>
        <BackButton label={t.common.menu} />
        <GameTitle glowColor={colors.warning}>{t.menu.shogun}</GameTitle>
        <GameInstructions>
          {Platform.OS === "web"
            ? "WASD / Flechas · Espacio: Galope / Boost"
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
        <TouchHoldButton touchState={touchStateRef.current} buttonName="accelerate" label="GAS" />
        <TouchActionButton touchState={touchStateRef.current} buttonName="boost" label="BOOST" />
      </View>
    </View>
  ) : null;

  return (
    <GameErrorBoundary gameId="shogun">
      <SafeAreaProvider>
        <GameLayoutShell
          topBarLeft={<BackButton label={t.common.menu} />}
          topBarCenter={
            <Text style={styles.hudText}>
              {formatShogunTimer(gameState.timeLeft)} · {Math.round(gameState.speed / 100)} km/h
            </Text>
          }
          topBarRight={
            <NeonButton variant="magenta" onPress={togglePause}>
              {isPaused ? t.common.resume : t.common.pause}
            </NeonButton>
          }
          controlsSlot={touchSlot}
          overlay={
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
        >
          <CanvasRenderer
            getWorld={getActiveWorld}
            width={SHOGUN_VIEW_WIDTH}
            height={SHOGUN_VIEW_HEIGHT}
          />
        </GameLayoutShell>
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
    gap: 12,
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
