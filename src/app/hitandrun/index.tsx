import { useState, useEffect } from "react";
import { StyleSheet, View, Text, TouchableOpacity, Platform, ActivityIndicator } from "react-native";
import { TouchActionButton, TouchVirtualJoystick } from "@/components/controls";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GameThemeProvider } from "../../context/GameThemeProvider";
import { router } from "expo-router";
import { PlayerProfileService } from "../../services/PlayerProfileService";
import { CanvasRenderer } from "@/components/CanvasRenderer";
import { useTranslation } from "@/hooks/useTranslation";
import { useHitAndRunGame } from "@/hooks/useHitAndRunGame";
import { useTouchDevice } from "@/hooks/useTouchDevice";
import { RadialBackground } from "@/components/RadialBackground";
import { sharedScreenStyles } from "@/styles/SharedGameScreenStyles";
import { hapticSelection } from "@/utils/haptics";
import { colors, spacing, typography, effects } from "../../theme";
import { GameErrorBoundary } from "@/components/GameErrorBoundary";
import { DebugOverlay } from "@/components/debug/DebugOverlay";
import {
  GameScreen,
  BackButton,
  GameTitle,
  GameInstructions,
  PlayerNameInput,
  HighScoreText,
  NeonButton,
} from "../../components/ui";
import { DEATH_FLOW_RESOURCE } from "../../games/hitandrun/systems/HitRunDeathFlowSystem";
import type { HitRunDeathFlowState } from "../../games/hitandrun/systems/HitRunDeathFlowSystem";
import {
  ENEMY_POOL_RESOURCE,
  WAVE_DIRECTOR_RESOURCE,
  WAVE_SCRIPT_RESOURCE,
  type WaveDirectorState,
  type WaveScript
} from "../../games/hitandrun/waves/HitRunWaveTypes";
import { BELT_CAMERA_STATE_RESOURCE, type BeltCameraState } from "../../games/hitandrun/belt/BeltCameraTypes";
import {
  BELT_MOVEMENT_CONFIG_RESOURCE,
  type BeltMovementConfig
} from "../../games/hitandrun/belt/BeltMovementTypes";
import { resolveHitRunAim } from "../../games/hitandrun/input/resolveHitRunAim";
import { neonTextGlow } from "../../theme/effects";

declare global {
  interface Window {
    __hitAndRunDebug?: {
      getPlayerX: () => number | null;
      getPlayerDepth: () => number | null;
      getWalkableDepth: () => { min: number; max: number } | null;
      getCamera: () => {
        x: number;
        y: number;
        zoom: number;
        visualOffsetX: number;
        visualOffsetY: number;
      } | null;
      getPlayerHealth: () => number | null;
      getAliveEnemyCount: () => number;
      getCombatableEnemyCount: () => number;
      getWaveOwnedEnemyCount: () => number;
      getWaveCombatableEnemyCount: () => number;
      getWaveState: () => {
        hasDirector: boolean;
        hasScript: boolean;
        scriptMatches: boolean;
        hasEnemyPool: boolean;
        sectionIndex: number | null;
        simulationFrozen: boolean;
        paused: boolean;
        timeScale: number | null;
        activeGroups: readonly string[] | null;
        scriptId: string | null;
        active: boolean;
        elapsed: number;
        nextEventIndex: number;
        eventCount: number;
        pendingSpawnCount: number;
        expectedSpawnCount: number;
        totalSpawned: number;
        failedSpawnCount: number;
        spawnComplete: boolean;
        loop: boolean;
      };
      getDeathFlowState: () => HitRunDeathFlowState;
      getTimeScale: () => number;
      getRunDeaths: () => number;
      getCombatInput: () => { attackHeld: boolean; fireHeld: boolean };
      getComboStep: () => string | null;
      getMeleePhase: () => string | null;
      getActiveProjectileCount: () => number;
      getWeaponCooldown: () => number;
      getWeaponId: () => string | null;
    };
  }
}

function applyAimToPlayer(
  game: { getWorld: () => { query: (...t: string[]) => ReadonlyArray<number>; getComponent: (e: number, t: string) => unknown; mutateComponent: (e: number, t: string, fn: (c: any) => void) => void; hasComponent: (e: number, t: string) => boolean } },
  keys: {
    moveLeft: boolean;
    moveRight: boolean;
    aimUp: boolean;
    aimDown: boolean;
    guard?: boolean;
    axisX?: number;
    axisY?: number;
  }
) {
  const world = game.getWorld();
  const players = world.query("BeltInput");
  const player = players[0];
  if (player === undefined) return;

  const transform = world.getComponent(player, "Transform") as { scaleX?: number } | undefined;
  const aim = resolveHitRunAim({
    moveLeft: keys.moveLeft,
    moveRight: keys.moveRight,
    aimUp: keys.aimUp,
    aimDown: keys.aimDown,
    axisX: keys.axisX,
    axisY: keys.axisY,
    lastFacingX: transform?.scaleX ?? 1
  });

  world.mutateComponent(player, "BeltInput", (comp: {
    aimX?: number;
    aimY?: number;
  }) => {
    comp.aimX = aim.aimX;
    comp.aimY = aim.aimY;
  });

  if (Math.abs(aim.aimX) > 0.01 && world.hasComponent(player, "Transform")) {
    const face = aim.aimX >= 0 ? 1 : -1;
    world.mutateComponent(player, "Transform", (t: { scaleX?: number; worldScaleX?: number }) => {
      t.scaleX = face;
      t.worldScaleX = face;
    });
  }
}

function HitAndRunContent() {
  const { t } = useTranslation();
  const [started, setStarted] = useState(false);
  const [playerName, setPlayerName] = useState("");
  const [initialSeed, setInitialSeed] = useState<number | undefined>();

  useEffect(() => {
    PlayerProfileService.getProfile().then((p) => {
      setPlayerName(p.displayName);
    });
  }, []);

  const handlePlayerNameChange = (name: string) => {
    setPlayerName(name);
    PlayerProfileService.updateDisplayName(name);
  };
  const isTouchDevice = useTouchDevice();

  const isE2E = process.env.EXPO_PUBLIC_E2E_HOOKS === "true";
  const { game, gameState, isPaused, isReady, togglePause, highScore, restartWithSeed } =
    useHitAndRunGame(started || isE2E, initialSeed);

  useEffect(() => {
    if (!game || !isReady) return;
    const id = setInterval(() => {
      const flow = game.getWorld().getResource(DEATH_FLOW_RESOURCE) as HitRunDeathFlowState | undefined;
      if (flow?.requestRestart) {
        flow.requestRestart = false;
        restartWithSeed?.();
      }
    }, 100);
    return () => clearInterval(id);
  }, [game, isReady, restartWithSeed]);

  useEffect(() => {
    if (Platform.OS !== "web" || !game || !isReady) return;

    const activeKeys = new Set<string>();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === "KeyP") {
        togglePause();
        return;
      }
      if (e.code === "KeyR") {
        restartWithSeed?.();
        return;
      }
      if (e.code === "Backquote" || e.code === "F3") {
        const current = game.getWorld().getResource<boolean>("HitRunDebugOverlayEnabled");
        game.getWorld().setResource("HitRunDebugOverlayEnabled", !current);
        return;
      }
      if (
        e.code === "ArrowUp" ||
        e.code === "ArrowDown" ||
        e.code === "ArrowLeft" ||
        e.code === "ArrowRight" ||
        e.code === "Space"
      ) {
        e.preventDefault();
      }
      activeKeys.add(e.code);
      updateInput();
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === "KeyP" || e.code === "KeyR") return;
      activeKeys.delete(e.code);
      updateInput();
    };

    const handleBlur = () => {
      activeKeys.clear();
      updateInput();
    };

    const updateInput = () => {
      const moveLeft = activeKeys.has("ArrowLeft") || activeKeys.has("KeyA");
      const moveRight = activeKeys.has("ArrowRight") || activeKeys.has("KeyD");
      const moveUp = activeKeys.has("ArrowUp") || activeKeys.has("KeyW");
      const moveDown = activeKeys.has("ArrowDown") || activeKeys.has("KeyS");
      const aimUp = activeKeys.has("ArrowUp") || activeKeys.has("KeyW") || activeKeys.has("KeyI");
      const aimDown = activeKeys.has("ArrowDown") || activeKeys.has("KeyS") || activeKeys.has("KeyK");
      const jump = activeKeys.has("Space");
      const melee =
        activeKeys.has("KeyF") ||
        activeKeys.has("KeyJ") ||
        activeKeys.has("KeyE") ||
        activeKeys.has("ShiftLeft");
      const fire =
        activeKeys.has("KeyC") ||
        activeKeys.has("KeyX") ||
        activeKeys.has("ControlLeft") ||
        activeKeys.has("ControlRight");
      const guard = activeKeys.has("KeyV") || activeKeys.has("ShiftRight");
      const special =
        activeKeys.has("KeyQ") ||
        activeKeys.has("KeyG");

      game.setInputState({
        moveLeft,
        moveRight,
        moveUp,
        moveDown,
        aimUp,
        aimDown,
        jump,
        attack: melee,
        fire,
        special,
        guard,
      });

      applyAimToPlayer(game, {
        moveLeft,
        moveRight,
        aimUp,
        aimDown,
      });
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);

    if (process.env.EXPO_PUBLIC_E2E_HOOKS === "true") {
      window.__hitAndRunDebug = {
        getPlayerX: () => {
          const w = game.getWorld();
          const players = w.query("BeltMovement", "Transform");
          const player = players[0];
          if (player === undefined) return null;
          const t = w.getComponent(player, "Transform") as { x: number } | undefined;
          return t ? t.x : null;
        },
        getPlayerDepth: () => {
          const w = game.getWorld();
          const players = w.query("BeltMovement", "Transform");
          const player = players[0];
          if (player === undefined) return null;
          const t = w.getComponent(player, "Transform") as
            | { y?: number; worldY?: number }
            | undefined;
          if (!t) return null;
          return t.worldY ?? t.y ?? null;
        },
        getWalkableDepth: () => {
          const config = game
            .getWorld()
            .getResource<BeltMovementConfig>(BELT_MOVEMENT_CONFIG_RESOURCE);
          return config ? { min: config.depthMin, max: config.depthMax } : null;
        },
        getCamera: () => {
          const w = game.getWorld();
          const cameras = w.query("Camera2D");
          for (let i = 0; i < cameras.length; i++) {
            const camera = w.getComponent(cameras[i], "Camera2D") as
              | {
                  isMain?: boolean;
                  x: number;
                  y: number;
                  zoom?: number;
                  visualOffsetX?: number;
                  visualOffsetY?: number;
                }
              | undefined;
            if (!camera?.isMain) continue;
            return {
              x: camera.x,
              y: camera.y,
              zoom: camera.zoom ?? 1,
              visualOffsetX: camera.visualOffsetX ?? 0,
              visualOffsetY: camera.visualOffsetY ?? 0
            };
          }
          return null;
        },
        getPlayerHealth: () => {
          const w = game.getWorld();
          const player = w.query("BeltInput", "Health")[0];
          if (player === undefined) return null;
          const health = w.getComponent(player, "Health") as { current?: number } | undefined;
          return health?.current ?? null;
        },
        getAliveEnemyCount: () => {
          const w = game.getWorld();
          const enemies = w.query("Enemy", "Health");
          let count = 0;
          for (let i = 0; i < enemies.length; i++) {
            const enemy = enemies[i];
            if (w.hasComponent(enemy, "Dead")) continue;
            const health = w.getComponent(enemy, "Health") as { current?: number } | undefined;
            if ((health?.current ?? 0) > 0) count++;
          }
          return count;
        },
        getCombatableEnemyCount: () => {
          const w = game.getWorld();
          const enemies = w.query("Enemy", "Health", "Collider2D");
          let count = 0;
          for (let i = 0; i < enemies.length; i++) {
            const enemy = enemies[i];
            if (w.hasComponent(enemy, "Dead")) continue;
            const health = w.getComponent(enemy, "Health") as { current?: number } | undefined;
            const collider = w.getComponent(enemy, "Collider2D") as { enabled?: boolean } | undefined;
            if ((health?.current ?? 0) > 0 && collider?.enabled !== false) count++;
          }
          return count;
        },
        getWaveOwnedEnemyCount: () => {
          const w = game.getWorld();
          const wave = w.getResource<WaveDirectorState>(WAVE_DIRECTOR_RESOURCE);
          if (!wave) return 0;
          const originTag = `wave:${wave.scriptId}`;
          const enemies = w.query("Enemy", "Health", "Tag");
          let count = 0;
          for (let i = 0; i < enemies.length; i++) {
            const enemy = enemies[i];
            if (w.hasComponent(enemy, "Dead")) continue;
            const health = w.getComponent(enemy, "Health");
            const tag = w.getComponent(enemy, "Tag");
            if ((health?.current ?? 0) > 0 && tag?.tags.includes(originTag)) count++;
          }
          return count;
        },
        getWaveCombatableEnemyCount: () => {
          const w = game.getWorld();
          const wave = w.getResource<WaveDirectorState>(WAVE_DIRECTOR_RESOURCE);
          if (!wave) return 0;
          const originTag = `wave:${wave.scriptId}`;
          const enemies = w.query("Enemy", "Health", "Collider2D", "Tag");
          let count = 0;
          for (let i = 0; i < enemies.length; i++) {
            const enemy = enemies[i];
            if (w.hasComponent(enemy, "Dead")) continue;
            const health = w.getComponent(enemy, "Health");
            const collider = w.getComponent(enemy, "Collider2D");
            const tag = w.getComponent(enemy, "Tag");
            if (
              (health?.current ?? 0) > 0 &&
              collider?.enabled !== false &&
              tag?.tags.includes(originTag)
            ) count++;
          }
          return count;
        },
        getWaveState: () => {
          const w = game.getWorld();
          const wave = w.getResource<WaveDirectorState>(WAVE_DIRECTOR_RESOURCE);
          const script = w.getResource<WaveScript>(WAVE_SCRIPT_RESOURCE);
          const camera = w.getResource<BeltCameraState>(BELT_CAMERA_STATE_RESOURCE);
          const pending = wave?.pendingStaggers ?? [];
          const scriptMatches = Boolean(wave && script && script.id === wave.scriptId);
          const expectedSpawnCount = script?.events.reduce(
            (total, event) => total + Math.max(1, event.count ?? 1),
            0
          ) ?? 0;
          const spawnComplete = Boolean(
            wave &&
            wave.active &&
            scriptMatches &&
            script?.loop !== true &&
            wave.nextEventIndex >= (script?.events.length ?? 0) &&
            pending.length === 0
          );
          return {
            hasDirector: wave !== undefined,
            hasScript: script !== undefined,
            scriptMatches,
            hasEnemyPool: w.getResource(ENEMY_POOL_RESOURCE) !== undefined,
            sectionIndex: camera?.currentSectionIndex ?? null,
            simulationFrozen: w.getResource("GameplayFreeze") !== undefined,
            paused: w.getResource("IsPaused") === true,
            timeScale: (() => {
              const timeScale = w.getResource<{ scale?: number } | number>("TimeScale");
              return typeof timeScale === "number" ? timeScale : timeScale?.scale ?? null;
            })(),
            activeGroups: w.getResource<string[]>("ActiveGroups") ?? null,
            scriptId: wave?.scriptId ?? null,
            active: wave?.active ?? false,
            elapsed: wave?.elapsed ?? 0,
            nextEventIndex: wave?.nextEventIndex ?? 0,
            eventCount: script?.events.length ?? 0,
            pendingSpawnCount: pending.reduce((total, item) => total + item.remaining, 0),
            expectedSpawnCount,
            totalSpawned: wave?.totalSpawned ?? 0,
            failedSpawnCount: wave?.failedSpawnCount ?? 0,
            spawnComplete,
            loop: script?.loop === true
          };
        },
        getDeathFlowState: () => {
          const flow = game.getWorld().getResource<HitRunDeathFlowState>(DEATH_FLOW_RESOURCE);
          return flow ? { ...flow } : { active: false, remaining: 0, requestRestart: false };
        },
        getTimeScale: () => {
          const scale = game.getWorld().getResource<{ scale?: number } | number>("TimeScale");
          return typeof scale === "number" ? scale : scale?.scale ?? 1;
        },
        getRunDeaths: () => {
          const run = game.getWorld().getResource<{ deaths?: number }>("RunState");
          return run?.deaths ?? 0;
        },
        getCombatInput: () => {
          const w = game.getWorld();
          const player = w.query("BeltInput")[0];
          const input = player === undefined
            ? undefined
            : w.getComponent(player, "BeltInput") as { attackHeld?: boolean; fireHeld?: boolean } | undefined;
          return { attackHeld: !!input?.attackHeld, fireHeld: !!input?.fireHeld };
        },
        getComboStep: () => {
          const w = game.getWorld();
          const player = w.query("BeltInput", "ComboMelee")[0];
          if (player === undefined) return null;
          const combo = w.getComponent(player, "ComboMelee") as { activeStep?: string } | undefined;
          return combo?.activeStep ?? null;
        },
        getMeleePhase: () => {
          const w = game.getWorld();
          const player = w.query("BeltInput", "MeleeAttack")[0];
          if (player === undefined) return null;
          const melee = w.getComponent(player, "MeleeAttack") as { phase?: string } | undefined;
          return melee?.phase ?? null;
        },
        getActiveProjectileCount: () => {
          const w = game.getWorld();
          const bullets = w.query("PlayerBullet", "TTL");
          let count = 0;
          for (let i = 0; i < bullets.length; i++) {
            const ttl = w.getComponent(bullets[i], "TTL") as { remaining?: number } | undefined;
            if ((ttl?.remaining ?? 0) > 0) count++;
          }
          return count;
        },
        getWeaponCooldown: () => {
          const w = game.getWorld();
          const player = w.query("BeltInput", "HitRunWeapon")[0];
          if (player === undefined) return 0;
          const weapon = w.getComponent(player, "HitRunWeapon") as { cooldownRemaining?: number } | undefined;
          return weapon?.cooldownRemaining ?? 0;
        },
        getWeaponId: () => {
          const w = game.getWorld();
          const player = w.query("BeltInput", "HitRunWeapon")[0];
          if (player === undefined) return null;
          const weapon = w.getComponent(player, "HitRunWeapon") as { weaponId?: string } | undefined;
          return weapon?.weaponId ?? null;
        }
      };
    }

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
      if (process.env.EXPO_PUBLIC_E2E_HOOKS === "true") {
        delete window.__hitAndRunDebug;
      }
    };
  }, [game, isReady, togglePause, restartWithSeed]);

  const pushTouch = (partial: {
    moveLeft?: boolean;
    moveRight?: boolean;
    moveUp?: boolean;
    moveDown?: boolean;
    aimUp?: boolean;
    aimDown?: boolean;
    jump?: boolean;
    attack?: boolean;
    fire?: boolean;
    pulse?: boolean;
    special?: boolean;
    guard?: boolean;
    axisX?: number;
    axisY?: number;
  }) => {
    if (!game) return;
    game.setInputState(partial);
    const world = game.getWorld();
    const player = world.query("BeltInput")[0];
    if (player === undefined) return;
    const inp = world.getComponent(player, "BeltInput") as {
      moveDir?: number;
      aimX?: number;
      aimY?: number;
      attackHeld?: boolean;
      fireHeld?: boolean;
    } | undefined;
    const moveLeft = partial.moveLeft ?? (inp?.moveDir !== undefined && inp.moveDir < 0);
    const moveRight = partial.moveRight ?? (inp?.moveDir !== undefined && inp.moveDir > 0);
    const aimUp = partial.aimUp ?? (partial.axisY !== undefined && partial.axisY < -0.2);
    const aimDown = partial.aimDown ?? (partial.axisY !== undefined && partial.axisY > 0.2);

    applyAimToPlayer(game, {
      moveLeft: !!moveLeft,
      moveRight: !!moveRight,
      aimUp: !!aimUp,
      aimDown: !!aimDown,
      axisX: partial.axisX,
      axisY: partial.axisY,
    });
  };

  const handleTouchLeft = (pressed: boolean) => pushTouch({ moveLeft: pressed });
  const handleTouchRight = (pressed: boolean) => pushTouch({ moveRight: pressed });
  const handleTouchJump = (pressed: boolean) => game?.setInputState({ jump: pressed });
  const handleTouchPulse = () => {
    game?.setInputState({ pulse: true });
    setTimeout(() => game?.setInputState({ pulse: false }), 50);
  };
  const handleTouchFire = (pressed: boolean) => pushTouch({ fire: pressed });
  const handleTouchGuard = (pressed: boolean) => pushTouch({ guard: pressed });
  const handleTouchSpecial = () => {
    game?.setInputState({ special: true });
    setTimeout(() => game?.setInputState({ special: false }), 50);
  };

  const formatTime = (timeInSecs: number) => {
    const mins = Math.floor(timeInSecs / 60);
    const secs = Math.floor(timeInSecs % 60);
    const ms = Math.floor((timeInSecs % 1) * 100);
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}.${ms.toString().padStart(2, "0")}`;
  };

  if (!started && !isE2E) {
    return (
      <GameScreen>
        <BackButton label={t.common.menu} />
        <GameTitle glowColor={colors.pink}>HIT & RUN</GameTitle>
        <PlayerNameInput
          label={t.accessibility.player_name_label}
          value={playerName}
          onChangeText={handlePlayerNameChange}
          placeholder={t.common.your_name}
        />
        <GameInstructions>
          {Platform.OS === "web"
            ? "←→/AD move · ↑↓/WS depth · Space jump · V guard · F/J melee · Q special · C/X fire · R restart"
            : t.common.touch_controls}
        </GameInstructions>
        <HighScoreText label={t.common.record} score={highScore} />
        <NeonButton
          variant="pink"
          onPress={() => {
            hapticSelection();
            setStarted(true);
          }}
          accessibilityLabel={t.echorunner.start_file}
        >
          START RUN
        </NeonButton>
      </GameScreen>
    );
  }

  if (!game || !isReady) {
    return (
      <View style={sharedScreenStyles.container}>
        <RadialBackground />
        <ActivityIndicator size="large" color={colors.cyan} />
        <Text style={styles.loadingText}>{t.echorunner.syncing_files}</Text>
      </View>
    );
  }

  return (
    <GameThemeProvider presentationTokens={game.getPresentationSession()?.tokens ?? null}>
      <SafeAreaProvider>
      <View style={sharedScreenStyles.container}>
        <RadialBackground />
        <BackButton label={t.common.menu} />
        <View style={styles.hudContainer}>
          <View style={styles.hudItem}>
            <Text style={styles.hudLabel}>{t.echorunner.attempts}</Text>
            <Text style={styles.hudValue}>{gameState.attempts.toString().padStart(2, "0")}</Text>
          </View>
          <View style={styles.hudItem}>
            <Text style={styles.hudLabel}>HP</Text>
            <Text style={[styles.hudValue, styles.pinkGlow]}>
              {gameState.health ?? 3}/{gameState.maxHealth ?? 3}
            </Text>
          </View>
          <View style={styles.hudItem}>
            <Text style={styles.hudLabel}>{t.echorunner.fragments}</Text>
            <Text style={[styles.hudValue, styles.violetGlow]}>◆ {gameState.fragments}</Text>
          </View>
          <View style={styles.hudItem}>
            <Text style={styles.hudLabel}>{t.echorunner.chrono}</Text>
            <Text style={styles.hudValue}>{formatTime(gameState.elapsedTime)}</Text>
          </View>
        </View>

        <CanvasRenderer
          world={() => game.getWorld()}
          gameLoop={game.getGameLoop()}
          onInitialize={(renderer) => game.initializeRenderer(renderer)}
        />

        {isTouchDevice && (
          <View style={styles.touchControlsContainer} pointerEvents="box-none">
            <View style={styles.leftZone} pointerEvents="box-none">
              <TouchVirtualJoystick
                floating={true}
                onMove={(x, y) => {
                  pushTouch({
                    moveLeft: x < -0.2,
                    moveRight: x > 0.2,
                    moveUp: y < -0.2,
                    moveDown: y > 0.2,
                    aimUp: y < -0.2,
                    aimDown: y > 0.2,
                    axisX: x,
                    axisY: y,
                  });
                }}
                onRelease={() => {
                  pushTouch({
                    moveLeft: false,
                    moveRight: false,
                    moveUp: false,
                    moveDown: false,
                    aimUp: false,
                    aimDown: false,
                    axisX: 0,
                    axisY: 0,
                  });
                }}
                accessibilityLabel="Movement Joystick"
              />
            </View>
            <View style={styles.actions} pointerEvents="box-none">
              <TouchActionButton
                label="MELEE"
                size={56}
                color="rgba(30, 41, 59, 0.7)"
                borderColor={colors.pink}
                pressedColor="rgba(30, 41, 59, 0.9)"
                pressedBorderColor={colors.white}
                haptic="medium"
                onPressIn={() => handleTouchPulse()}
                onPressOut={() => {}}
                accessibilityLabel="Melee"
                style={{ marginHorizontal: spacing.xs }}
              />
              <TouchActionButton
                label="SPCL"
                size={48}
                color="rgba(30, 41, 59, 0.7)"
                borderColor={colors.violet}
                pressedColor="rgba(30, 41, 59, 0.9)"
                pressedBorderColor={colors.white}
                haptic="heavy"
                onPressIn={() => handleTouchSpecial()}
                onPressOut={() => {}}
                accessibilityLabel="Special"
                style={{ marginHorizontal: spacing.xs }}
              />
              <TouchActionButton
                label="FIRE"
                size={60}
                color="rgba(30, 41, 59, 0.7)"
                borderColor={colors.gold}
                pressedColor="rgba(30, 41, 59, 0.9)"
                pressedBorderColor={colors.white}
                haptic="light"
                onPressIn={() => handleTouchFire(true)}
                onPressOut={() => handleTouchFire(false)}
                accessibilityLabel="Hold to fire"
                style={{ marginHorizontal: spacing.xs }}
              />
              <TouchActionButton
                label="GUARD"
                size={48}
                color="rgba(30, 41, 59, 0.7)"
                borderColor={colors.cyan}
                pressedColor="rgba(30, 41, 59, 0.9)"
                pressedBorderColor={colors.white}
                haptic="light"
                onPressIn={() => handleTouchGuard(true)}
                onPressOut={() => handleTouchGuard(false)}
                accessibilityLabel="Hold to guard"
                style={{ marginHorizontal: spacing.xs }}
              />
              <TouchActionButton
                label="JUMP"
                size={60}
                color="rgba(30, 41, 59, 0.7)"
                borderColor={colors.cyan}
                pressedColor="rgba(30, 41, 59, 0.9)"
                pressedBorderColor={colors.white}
                haptic="medium"
                onPressIn={() => handleTouchJump(true)}
                onPressOut={() => handleTouchJump(false)}
                accessibilityLabel="Jump"
                style={{ marginHorizontal: spacing.xs }}
              />
            </View>
          </View>
        )}

        {gameState.isGameOver && (
          <View style={styles.gameOverOverlay}>
            <Text style={styles.gameOverTitle}>RUN COMPLETE</Text>
            <Text style={styles.gameOverSubtitle}>Core secured</Text>
            <Text style={styles.gameOverStat}>Score: {gameState.score}</Text>
            <Text style={styles.gameOverStat}>{t.echorunner.deaths}: {gameState.deaths}</Text>
            <Text style={styles.gameOverStat}>{t.echorunner.elapsed_time}: {formatTime(gameState.elapsedTime)}</Text>
            <TouchableOpacity
              style={styles.menuButton}
              onPress={() => {
                hapticSelection();
                restartWithSeed?.();
              }}
              accessibilityRole="button"
            >
              <Text style={styles.menuButtonText}>AGAIN</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.menuButton, { marginTop: spacing.md, borderColor: colors.cyan }]}
              onPress={() => {
                hapticSelection();
                router.replace("/");
              }}
              accessibilityRole="button"
            >
              <Text style={[styles.menuButtonText, { color: colors.cyan }]}>{t.common.menu}</Text>
            </TouchableOpacity>
          </View>
        )}

        <DebugOverlay game={game} />
      </View>
      </SafeAreaProvider>
    </GameThemeProvider>
  );
}

export default function HitAndRunScreen() {
  return (
    <GameErrorBoundary gameId="hitandrun">
      <HitAndRunContent />
    </GameErrorBoundary>
  );
}

const styles = StyleSheet.create({
  loadingText: {
    color: colors.white,
    marginTop: spacing.xl,
    fontFamily: typography.game,
    fontSize: typography.sizes.lg,
  },
  hudContainer: {
    position: "absolute",
    top: 60,
    left: 20,
    right: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "rgba(10, 10, 20, 0.75)",
    padding: spacing.md,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.borderDark,
    zIndex: 10,
  },
  hudItem: { alignItems: "center" },
  hudLabel: {
    color: colors.textMuted,
    fontSize: 10,
    fontFamily: typography.game,
    letterSpacing: 1,
    marginBottom: spacing.xs,
  },
  hudValue: {
    color: colors.cyan,
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.bold,
    fontFamily: typography.game,
    ...neonTextGlow(colors.cyan, 4),
  },
  violetGlow: { color: colors.violet, ...neonTextGlow(colors.violet, 4) },
  pinkGlow: { color: colors.pink, ...neonTextGlow(colors.pink, 4) },
  touchControlsContainer: {
    position: "absolute",
    bottom: 20,
    left: 20,
    right: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    height: 180,
    zIndex: 15,
  },
  leftZone: { width: 140, height: 140 },
  actions: { flexDirection: "row", alignItems: "flex-end" },
  gameOverOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(10, 10, 20, 0.95)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 20,
    padding: spacing.xxxl,
  },
  gameOverTitle: {
    fontSize: typography.sizes.title,
    fontWeight: typography.weights.bold,
    color: colors.cyan,
    fontFamily: typography.game,
    ...neonTextGlow(colors.cyan, 15),
    marginBottom: spacing.sm,
    textAlign: "center",
  },
  gameOverSubtitle: {
    fontSize: typography.sizes.md,
    color: colors.textSecondary,
    fontFamily: typography.game,
    textAlign: "center",
    marginBottom: spacing.xxxxl,
  },
  gameOverStat: {
    fontSize: typography.sizes.md,
    color: colors.white,
    fontFamily: typography.game,
    marginBottom: spacing.md,
  },
  menuButton: {
    backgroundColor: "transparent",
    borderWidth: 2,
    borderColor: colors.pink,
    paddingHorizontal: spacing.xxxl,
    paddingVertical: 14,
    borderRadius: 8,
    marginTop: spacing.xxxxl,
    ...effects.pinkGlow,
  },
  menuButtonText: {
    color: colors.pink,
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.bold,
    fontFamily: typography.game,
  },
});
