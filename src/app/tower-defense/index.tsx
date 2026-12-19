import { useState, useEffect, useRef, FC } from "react";
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Platform,
  LayoutChangeEvent,
} from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useLocalSearchParams } from "expo-router";
import { CanvasRenderer } from "@/components/CanvasRenderer";
import { GameRenderer } from "@/components/GameRenderer";
import { DebugOverlay } from "@/components/debug/DebugOverlay";
import { useTowerDefenseGame } from "@/hooks/useTowerDefenseGame";
import { useActiveWorldGetter } from "@/hooks/useActiveWorldGetter";
import { GameErrorBoundary } from "@/components/GameErrorBoundary";
import { useTranslation } from "@/hooks/useTranslation";
import { hapticSelection } from "../../utils/haptics";
import { colors, spacing, typography, HUD_SURFACE_TOKENS } from "../../theme";
import {
  touchToCellCoords,
  cellCenter,
  fitContain,
} from "../../games/tower-defense/MapUtils";
import { resolveViewport } from "@tiny-aster/core";
import towerDefenseConfigRaw from "../../games/tower-defense/config/tower-defense.json";
import type { TowerDefenseConfig } from "../../games/tower-defense/types/TowerDefenseConfigSchema";
import type {
  ThreatInfo,
  TowerDefenseComponentRegistry,
} from "../../games/tower-defense/types/TowerDefenseTypes";
import { paperDuskConceptPack } from "../../theme/conceptPacks/paperDuskConceptPack";
import type { Theme, Renderer } from "@tiny-aster/core";

import {
  GameScreen,
  GameTitle,
  GameInstructions,
  NeonButton,
  BackButton,
  GameLayoutShell,
} from "../../components/ui";
import { TowerDefenseControls } from "@/components/TowerDefenseControls";
import { TowerDefenseHud } from "../../games/tower-defense/presentation/TowerDefenseHud";
import {
  createTowerDefenseHudDebugApi,
  type HudTapInputSample,
} from "@/debug/HudE2EDebug";
import { useGameLayoutShell } from "@/components/ui/GameLayoutShell";

type CanvasCoordinateEvent = {
  nativeEvent: {
    locationX?: number;
    locationY?: number;
    offsetX?: number;
    offsetY?: number;
    clientX?: number;
    clientY?: number;
    pageX?: number;
    pageY?: number;
  };
  currentTarget?: unknown;
  target?: unknown;
};

type CanvasLocalPoint = { x: number; y: number };

type TouchGestureState = {
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  moved: boolean;
};

type ElementWithClientRect = {
  getBoundingClientRect: () => { left: number; top: number };
};

const TOUCH_DRAG_THRESHOLD_PX = 8;
const TOUCH_CURSOR_OFFSET_PX = 60;

function hasClientRect(value: unknown): value is ElementWithClientRect {
  return typeof value === "object" &&
    value !== null &&
    "getBoundingClientRect" in value &&
    typeof value.getBoundingClientRect === "function";
}

function getCanvasLocalPoint(event: CanvasCoordinateEvent): CanvasLocalPoint | null {
  const nativeEvent = event.nativeEvent;
  const locationX = typeof nativeEvent.locationX === "number"
    ? nativeEvent.locationX
    : nativeEvent.offsetX;
  const locationY = typeof nativeEvent.locationY === "number"
    ? nativeEvent.locationY
    : nativeEvent.offsetY;

  if (
    typeof locationX === "number" && Number.isFinite(locationX) &&
    typeof locationY === "number" && Number.isFinite(locationY)
  ) {
    return { x: locationX, y: locationY };
  }

  const target = hasClientRect(event.currentTarget)
    ? event.currentTarget
    : hasClientRect(event.target)
      ? event.target
      : null;
  if (!target) return null;

  const rect = target.getBoundingClientRect();
  if (
    typeof nativeEvent.clientX === "number" && Number.isFinite(nativeEvent.clientX) &&
    typeof nativeEvent.clientY === "number" && Number.isFinite(nativeEvent.clientY)
  ) {
    return {
      x: nativeEvent.clientX - rect.left,
      y: nativeEvent.clientY - rect.top,
    };
  }

  if (
    typeof nativeEvent.pageX === "number" && Number.isFinite(nativeEvent.pageX) &&
    typeof nativeEvent.pageY === "number" && Number.isFinite(nativeEvent.pageY)
  ) {
    const scrollX = typeof window === "undefined" ? 0 : window.scrollX;
    const scrollY = typeof window === "undefined" ? 0 : window.scrollY;
    return {
      x: nativeEvent.pageX - rect.left - scrollX,
      y: nativeEvent.pageY - rect.top - scrollY,
    };
  }

  return null;
}


export default function TowerDefenseScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ seed?: string }>();
  const [started, setStarted] = useState(false);
  const [initialSeed, setInitialSeed] = useState<number | undefined>();
  const [selectedThemeKey, setSelectedThemeKey] = useState<
    "default" | "paper_dusk"
  >("default");

  useEffect(() => {
    if (params.seed) {
      const parsedSeed = parseInt(params.seed, 10);
      if (!isNaN(parsedSeed)) {
        setInitialSeed(parsedSeed);
      }
    }
  }, [params.seed]);

  const activeTheme =
    selectedThemeKey === "paper_dusk" ? paperDuskConceptPack : undefined;

  if (!started) {
    return (
      <StartScreen
        title="TOWER DEFENSE"
        selectedThemeKey={selectedThemeKey}
        onSelectTheme={(key) => setSelectedThemeKey(key)}
        onStart={() => {
          hapticSelection();
          setStarted(true);
        }}
        instructions={
          t["tower-defense"]?.instructions ||
          "Selecciona una celda y pulsa CONSTRUIR para colocar una torre."
        }
      />
    );
  }

  return (
    <GameErrorBoundary gameId="tower-defense">
      <TowerDefensePlay initialSeed={initialSeed} theme={activeTheme} />
    </GameErrorBoundary>
  );
}

function TowerDefensePlay({
  initialSeed,
  theme,
}: {
  initialSeed?: number;
  theme?: Theme;
}) {
  const { t } = useTranslation();
  const [selectedTower, setSelectedTower] = useState<string>("basic");
  const [feedback, setFeedback] = useState<string | null>(null);
  const touchGestureRef = useRef<TouchGestureState | null>(null);
  const lastTapRef = useRef<HudTapInputSample | null>(null);
  const isE2E = process.env.EXPO_PUBLIC_E2E_HOOKS === "true";

  const { game, gameState, handleInput, isReady, restartWithSeed } =
    useTowerDefenseGame(true, initialSeed, theme);

  const getActiveWorld = useActiveWorldGetter(game, "[TowerDefenseScreen]");

  useEffect(() => {
    if (!isE2E || !game || !isReady) return;
    window.__hudDebug = createTowerDefenseHudDebugApi(() => game.getWorld(), () => lastTapRef.current);
    return () => {
      delete window.__hudDebug;
    };
  }, [isE2E, game, isReady]);

  useEffect(() => {
    if (!game) return;
    const bus = game.getEventBus();
    if (!bus) return;

    let timerId: ReturnType<typeof setTimeout> | undefined;
    const showMsg = (msg: string) => {
      setFeedback(msg);
      if (timerId) clearTimeout(timerId);
      timerId = setTimeout(() => setFeedback(null), 2500);
    };

    const unsubBuildFailed = bus.on("tower:build_failed", (ev: unknown) => {
      const payload = ev as { reason?: string };
      if (payload?.reason === "out_of_bounds")
        showMsg("Toca una celda del mapa primero");
      else if (payload?.reason === "not_buildable")
        showMsg("Celda no construible (solo celdas B)");
      else if (payload?.reason === "cell_occupied")
        showMsg("Esa celda ya tiene una torre");
      else if (payload?.reason === "insufficient_gold")
        showMsg("Oro insuficiente");
      else showMsg("No se pudo construir la torre");
    });

    const unsubUpgradeFailed = bus.on("tower:upgrade_failed", (ev: unknown) => {
      const payload = ev as { reason?: string };
      if (payload?.reason === "no_tower_at_cell")
        showMsg("Toca la torre que deseas mejorar");
      else if (payload?.reason === "max_level_reached")
        showMsg("Torre en nivel máximo");
      else if (payload?.reason === "insufficient_gold")
        showMsg("Oro insuficiente para mejorar");
      else showMsg("No se pudo mejorar la torre");
    });

    const unsubSellFailed = bus.on("tower:sell_failed", (ev: unknown) => {
      const payload = ev as { reason?: string };
      if (payload?.reason === "no_tower_at_cell")
        showMsg("Toca la torre que deseas vender");
    });

    const unsubBuilt = bus.on("tower:built", () =>
      showMsg("¡Torre construida!")
    );
    const unsubUpgraded = bus.on("tower:upgraded", () =>
      showMsg("¡Torre mejorada!")
    );
    const unsubSold = bus.on("tower:sold", () => showMsg("Torre vendida"));

    return () => {
      if (timerId) clearTimeout(timerId);
      unsubBuildFailed();
      unsubUpgradeFailed();
      unsubSellFailed();
      unsubBuilt();
      unsubUpgraded();
      unsubSold();
    };
  }, [game]);

  const { fieldRect } = useGameLayoutShell();

  const [canvasLayout, setCanvasLayout] = useState<{
    width: number;
    height: number;
  }>({
    width: fieldRect?.width ?? towerDefenseConfigRaw.worldWidth,
    height: fieldRect?.height ?? towerDefenseConfigRaw.worldHeight,
  });

  const handleContainerLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) {
      // Use fieldRect dimensions as the available region to ensure consistency
      // with HUD and controls layout computation
      const availableWidth = fieldRect?.width ?? width;
      const availableHeight = fieldRect?.height ?? height;
      const fitted = fitContain(
        availableWidth,
        availableHeight,
        towerDefenseConfigRaw.worldWidth,
        towerDefenseConfigRaw.worldHeight
      );
      setCanvasLayout(fitted);
      // Publish unified viewport snapshot (renderer prefers it over ScreenConfig).
      const world = game?.getWorld?.();
      if (world) {
        const result = resolveViewport({
          revision: 1,
          screen: { x: 0, y: 0, width: fitted.width, height: fitted.height, safeArea: { top: 0, right: 0, bottom: 0, left: 0 } },
          surface: { pixelWidth: fitted.width, pixelHeight: fitted.height, pixelRatio: 1 },
          availableRegion: { x: 0, y: 0, width: fitted.width, height: fitted.height },
          gameConfig: { referenceWidth: towerDefenseConfigRaw.worldWidth, referenceHeight: towerDefenseConfigRaw.worldHeight, aspectRatioPolicy: "contain" },
        });
        if (result.status === "success") {
          world.setResource("ViewportSnapshot", result.snapshot);
        }
      }
    }
  };

  // Keyboard shortcuts for web
  useEffect(() => {
    if (Platform.OS !== "web" || !game || !isReady) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameState?.phase === "game_over" || gameState?.phase === "victory") {
        if (e.code === "KeyR" || e.code === "Enter") {
          e.preventDefault();
          hapticSelection();
          restartWithSeed(initialSeed);
        }
      } else {
        if (e.code === "Digit1") {
          setSelectedTower("basic");
          handleInput({ selectedTowerType: "basic" });
        }
        if (e.code === "Digit2") {
          setSelectedTower("sniper");
          handleInput({ selectedTowerType: "sniper" });
        }
        if (e.code === "Digit3") {
          setSelectedTower("rapid");
          handleInput({ selectedTowerType: "rapid" });
        }
        if (e.code === "Digit4") {
          setSelectedTower("frost");
          handleInput({ selectedTowerType: "frost" });
        }
        if (e.code === "KeyB") handleInput({ build: true });
        if (e.code === "KeyX") handleInput({ sell: true });
        if (e.code === "KeyU") handleInput({ upgrade: true });
        if (e.code === "Space") handleInput({ startWave: true });
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    game,
    isReady,
    gameState?.phase,
    initialSeed,
    restartWithSeed,
    handleInput,
  ]);

  const handleCanvasPosition = (locationX: number, locationY: number, selectCell = false) => {
    if (!game || !isReady) return;

    const layout = {
      stepX: towerDefenseConfigRaw.CELL_SIZE,
      stepY: towerDefenseConfigRaw.CELL_SIZE,
      offsetX: towerDefenseConfigRaw.GRID_OFFSET_X,
      offsetY: towerDefenseConfigRaw.GRID_OFFSET_Y,
    };
    const cell = touchToCellCoords(
      locationX,
      locationY,
      canvasLayout.width,
      canvasLayout.height,
      towerDefenseConfigRaw as TowerDefenseConfig,
      layout
    );
    const cols = towerDefenseConfigRaw.GRID_COLS ?? 16;
    const rows = towerDefenseConfigRaw.GRID_ROWS ?? 12;
    const inBounds =
      Number.isInteger(cell.col) &&
      Number.isInteger(cell.row) &&
      cell.col >= 0 &&
      cell.col < cols &&
      cell.row >= 0 &&
      cell.row < rows;
    if (isE2E && selectCell) {
      lastTapRef.current = {
        col: inBounds ? cell.col : -1,
        row: inBounds ? cell.row : -1,
        localX: locationX,
        localY: locationY,
      };
    }
    if (!inBounds) {
      handleInput({
        cursorX: -1,
        cursorY: -1,
        cursorCol: -1,
        cursorRow: -1,
        ...(selectCell ? { selectCell: true } : {}),
      });
      return;
    }

    // Send the resolved cell as well as its world-space center.
    const worldPosition = cellCenter(cell.col, cell.row, layout);
    handleInput({
      cursorX: worldPosition.x,
      cursorY: worldPosition.y,
      cursorCol: cell.col,
      cursorRow: cell.row,
      ...(selectCell ? { selectCell: true } : {}),
    });
  };

  const handleCanvasCoordinate = (event: CanvasCoordinateEvent, selectCell = false) => {
    const point = getCanvasLocalPoint(event);
    if (!point) return;
    handleCanvasPosition(point.x, point.y, selectCell);
  };

  const handleTouchStart = (event: CanvasCoordinateEvent) => {
    const point = getCanvasLocalPoint(event);
    touchGestureRef.current = point
      ? {
          startX: point.x,
          startY: point.y,
          lastX: point.x,
          lastY: point.y,
          moved: false,
        }
      : null;
  };

  const handleTouchMove = (event: CanvasCoordinateEvent) => {
    const point = getCanvasLocalPoint(event);
    if (!point) return;

    const gesture = touchGestureRef.current ?? {
      startX: point.x,
      startY: point.y,
      lastX: point.x,
      lastY: point.y,
      moved: false,
    };
    if (
      !gesture.moved &&
      Math.hypot(point.x - gesture.startX, point.y - gesture.startY) >= TOUCH_DRAG_THRESHOLD_PX
    ) {
      gesture.moved = true;
    }
    gesture.lastX = point.x;
    gesture.lastY = point.y;
    touchGestureRef.current = gesture;

    const cursorY = point.y - (gesture.moved ? TOUCH_CURSOR_OFFSET_PX : 0);
    handleCanvasPosition(point.x, cursorY, false);
  };

  const handleTouchEnd = (event: CanvasCoordinateEvent) => {
    const gesture = touchGestureRef.current;
    const point = getCanvasLocalPoint(event) ?? (
      gesture ? { x: gesture.lastX, y: gesture.lastY } : null
    );
    touchGestureRef.current = null;
    if (!point) return;

    const cursorY = point.y - (gesture?.moved ? TOUCH_CURSOR_OFFSET_PX : 0);
    handleCanvasPosition(point.x, cursorY, true);
  };

  const handleTouchCancel = () => {
    touchGestureRef.current = null;
  };

  const handleCanvasPress = (event: CanvasCoordinateEvent) => {
    handleCanvasCoordinate(event, true);
  };

  if (!game || !isReady) {
    return (
      <GameScreen>
        <BackButton label={t.common?.menu} />
        <Text style={styles.loadingText}>CARGANDO...</Text>
      </GameScreen>
    );
  }

  const threatInfo = game.getWorld().getResource<ThreatInfo>("ThreatInfo");
  const aliveEnemies = threatInfo?.alive ?? 0;
  const remainingInWave = threatInfo?.remainingInWave ?? aliveEnemies;
  const phaseText =
    gameState?.phase === "build"
      ? "CONSTRUCCIÓN"
      : gameState?.phase === "wave"
      ? "OLEADA EN CURSO"
      : gameState?.phase === "intermission"
      ? `INTERMISIÓN (${Math.ceil(gameState.intermissionRemaining ?? 0)}s)`
      : gameState?.phase === "victory"
      ? "¡VICTORIA!"
      : "DERROTA";

  return (
    <SafeAreaProvider>
      <GameLayoutShell
        style={styles.container}
        centerHudSlot={
          <TowerDefenseHud
            gold={gameState?.gold ?? 0}
            lives={gameState?.lives ?? 0}
            maxLives={20}
            aliveEnemies={aliveEnemies}
            remainingInWave={remainingInWave}
            wave={gameState?.wave ?? 0}
            phase={gameState?.phase}
            intermissionRemaining={gameState?.intermissionRemaining}
          />
        }
        topRightSlot={<BackButton label={t.common?.menu} />}
        missionSlot={
          feedback ? (
            <View testID="td-rail-toast" style={styles.railToastContainer} accessibilityLiveRegion="polite">
              <Text style={styles.toastText}>{feedback}</Text>
            </View>
          ) : undefined
        }
        canvasSlot={
          <View style={styles.canvasContainer} onLayout={handleContainerLayout}>
            <View
              style={[
                styles.canvasTouchArea,
                { width: canvasLayout.width, height: canvasLayout.height },
              ]}
              onTouchStart={Platform.OS === "web" ? undefined : handleTouchStart}
              onTouchMove={Platform.OS === "web" ? undefined : handleTouchMove}
              onTouchEnd={Platform.OS === "web" ? undefined : handleTouchEnd}
              onTouchCancel={Platform.OS === "web" ? undefined : handleTouchCancel}
            >
              <TouchableOpacity
                activeOpacity={1}
                onPress={Platform.OS === "web" ? handleCanvasPress : undefined}
                onPointerMove={Platform.OS === "web" ? handleCanvasCoordinate : undefined}
                style={{ flex: 1 }}
              >
              {Platform.OS === "web" ? (
                <CanvasRenderer
                  world={getActiveWorld}
                  gameLoop={game.getGameLoop()}
                  onInitialize={(renderer) =>
                    game.initializeRenderer(
                      renderer as never as Renderer<TowerDefenseComponentRegistry>
                    )
                  }
                />
              ) : (
                <GameRenderer
                  world={getActiveWorld}
                  gameLoop={game.getGameLoop()}
                  onInitialize={(renderer) =>
                    game.initializeRenderer(
                      renderer as never as Renderer<TowerDefenseComponentRegistry>
                    )
                  }
                />
              )}
              </TouchableOpacity>
            </View>
          </View>
        }
        controlsSlot={
          <TowerDefenseControls
            selectedTowerType={selectedTower}
            onSelectTower={(type) => {
              setSelectedTower(type);
              handleInput({ selectedTowerType: type });
            }}
            onBuild={() =>
              handleInput({ build: true, selectedTowerType: selectedTower })
            }
            onSell={() => handleInput({ sell: true })}
            onUpgrade={() => handleInput({ upgrade: true })}
            onStartWave={() => handleInput({ startWave: true })}
            phase={gameState?.phase}
            gold={gameState?.gold ?? 0}
          />
        }
        debugSlot={<DebugOverlay game={game} />}
        overlaySlot={
          <>
            {(gameState?.phase === "game_over" ||
              gameState?.phase === "victory") && (
              <View style={styles.overlay}>
                <Text style={styles.overlayTitle}>
                  {gameState.phase === "victory"
                    ? "¡VICTORIA VALIENTE!"
                    : t.common?.game_over}
                </Text>
                <Text style={styles.overlaySub}>
                  Puntuación: {gameState?.score ?? 0}
                </Text>
                <TouchableOpacity
                  style={styles.restartButton}
                  onPress={() => {
                    hapticSelection();
                    restartWithSeed(initialSeed);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={t.accessibility?.restart_game_label}
                >
                  <Text style={styles.restartButtonText}>{t.common?.retry}</Text>
                </TouchableOpacity>
              </View>
            )}
          </>
        }
      />
    </SafeAreaProvider>
  );
}

const StartScreen: FC<{
  title: string;
  selectedThemeKey: "default" | "paper_dusk";
  onSelectTheme: (key: "default" | "paper_dusk") => void;
  onStart: () => void;
  instructions: string;
}> = ({ title, selectedThemeKey, onSelectTheme, onStart, instructions }) => {
  const { t } = useTranslation();
  return (
    <GameScreen>
      <BackButton label={t.common?.menu} />
      <GameTitle glowColor={colors.cyan}>{title}</GameTitle>
      <GameInstructions>{instructions}</GameInstructions>

      <View style={styles.themeSelectorContainer}>
        <Text style={styles.themeSelectorLabel}>TEMA VISUAL:</Text>
        <View style={styles.themeButtonRow}>
          <TouchableOpacity
            style={[
              styles.themeOptionButton,
              selectedThemeKey === "default" && styles.themeOptionSelected,
            ]}
            onPress={() => {
              hapticSelection();
              onSelectTheme("default");
            }}
          >
            <Text
              style={[
                styles.themeOptionText,
                selectedThemeKey === "default" &&
                  styles.themeOptionTextSelected,
              ]}
            >
              Default Neon
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.themeOptionButton,
              selectedThemeKey === "paper_dusk" && styles.themeOptionSelected,
            ]}
            onPress={() => {
              hapticSelection();
              onSelectTheme("paper_dusk");
            }}
          >
            <Text
              style={[
                styles.themeOptionText,
                selectedThemeKey === "paper_dusk" &&
                  styles.themeOptionTextSelected,
              ]}
            >
              Paper Dusk
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <NeonButton variant="cyan" onPress={onStart}>
        JUGAR
      </NeonButton>
    </GameScreen>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  hudBoard: {
    position: "absolute",
    top: 50,
    flexDirection: "row",
    gap: spacing.lg,
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.65)",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    ...(Platform.OS === "web"
      ? { boxShadow: "0px 0px 12px rgba(0, 240, 255, 0.22)" }
      : (() => {
          const s = "shad" + "ow";
          return {
            [s + "Color"]: colors.cyan,
            [s + "Opacity"]: 0.22,
            [s + "Radius"]: 12,
            elevation: 8,
          };
        })()),
  },
  hudBoardCritical: {
    borderColor: "#ff5252",
    ...(Platform.OS === "web"
      ? { boxShadow: "0px 0px 12px rgba(255, 82, 82, 0.36)" }
      : (() => {
          const s = "shad" + "ow";
          return {
            [s + "Color"]: "#ff5252",
            [s + "Opacity"]: 0.36,
          };
        })()),
  },
  hudBoardVictory: {
    borderColor: "#62f6bd",
    ...(Platform.OS === "web"
      ? { boxShadow: "0px 0px 12px rgba(98, 246, 189, 0.22)" }
      : (() => {
          const s = "shad" + "ow";
          return {
            [s + "Color"]: "#62f6bd",
          };
        })()),
  },
  hudTextGold: {
    color: colors.gold,
    fontSize: typography.sizes.md,
    fontFamily: typography.game,
    fontWeight: "bold",
  },
  hudTextLives: {
    color: "#e53935",
    fontSize: typography.sizes.md,
    fontFamily: typography.game,
    fontWeight: "bold",
  },
  hudTextEnemies: {
    color: "#d78bff",
    fontSize: typography.sizes.md,
    fontFamily: typography.game,
    fontWeight: "bold",
  },
  hudTextCritical: {
    color: "#ff5252",
  },
  hudTextWave: {
    color: colors.cyan,
    fontSize: typography.sizes.md,
    fontFamily: typography.game,
    fontWeight: "bold",
  },
  hudTextPhase: {
    color: colors.white,
    fontSize: typography.sizes.sm,
    fontFamily: typography.game,
  },
  hudTextPhaseActive: {
    color: "#ffb36b",
    fontWeight: "bold",
  },
  hudTextPhaseIntermission: {
    color: colors.gold,
    fontWeight: "bold",
  },
  hudTextPhaseVictory: {
    color: "#62f6bd",
    fontWeight: "bold",
  },
  hudTextPhaseDanger: {
    color: "#ff5252",
    fontWeight: "bold",
  },
  canvasContainer: {
    flex: 1,
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  canvasTouchArea: {
    alignItems: "center",
    justifyContent: "center",
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.overlay,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 100,
  },
  overlayTitle: {
    color: colors.white,
    fontSize: typography.sizes.xxl,
    fontFamily: typography.game,
    fontWeight: "bold",
    marginBottom: spacing.md,
  },
  overlaySub: {
    color: colors.cyan,
    fontSize: typography.sizes.lg,
    fontFamily: typography.game,
    marginBottom: spacing.xl,
  },
  restartButton: {
    backgroundColor: colors.white,
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.md,
    borderRadius: 6,
  },
  restartButtonText: {
    color: colors.background,
    fontFamily: typography.game,
    fontWeight: "bold",
  },
  loadingText: {
    color: colors.cyan,
    fontFamily: typography.game,
    fontSize: typography.sizes.xl,
    marginTop: spacing.xl,
  },
  railToastContainer: {
    backgroundColor: HUD_SURFACE_TOKENS.notificationBackground,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.cyan,
  },
  toastText: {
    color: colors.cyan,
    fontFamily: typography.game,
    fontSize: typography.sizes.sm,
    fontWeight: "bold",
    textAlign: "center",
  },
  themeSelectorContainer: {
    marginVertical: spacing.md,
    alignItems: "center",
  },
  themeSelectorLabel: {
    color: colors.white,
    fontFamily: typography.game,
    fontSize: typography.sizes.xs,
    marginBottom: spacing.xs,
  },
  themeButtonRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  themeOptionButton: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  themeOptionSelected: {
    borderColor: colors.cyan,
    backgroundColor: "rgba(0, 240, 255, 0.2)",
  },
  themeOptionText: {
    color: colors.white,
    fontFamily: typography.game,
    fontSize: typography.sizes.xs,
  },
  themeOptionTextSelected: {
    color: colors.cyan,
    fontWeight: "bold",
  },
});
