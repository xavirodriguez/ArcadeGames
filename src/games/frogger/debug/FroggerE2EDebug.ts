import type { World } from "@arcadekernel/core";
import { FroggerComponentRegistry } from "../types/FroggerTypes";
import { DEFAULT_FROGGER_CONFIG } from "../types/FroggerConfigSchema";
import type { FroggerConfig } from "../types/FroggerConfigSchema";

export interface FroggerE2EDebugGame {
  getWorld: () => World<FroggerComponentRegistry>;
  getSeed: () => number;
  pause: () => void;
  resume: () => void;
  isPausedState: () => boolean;
}

export interface FroggerE2EDebugApi {
  setSeed: (seed: number) => void;
  applyFixture: () => void;
  applyBaselineFixture: () => void;
  pause: () => void;
  resume: () => void;
  getState: () => {
    seed: number;
    level: number;
    score: number;
    lives: number;
    occupiedLilyPads: number;
    totalLilyPads: number;
    timeRemaining: number;
    isPaused: boolean;
    frogCooldown: number;
  };
  /** Logical render dimensions used by both renderer backends, for layout diagnostics. */
  getLayout: () => {
    viewportWidth: number;
    viewportHeight: number;
    gridSize: number;
    totalRows: number;
  };
}

export interface FroggerE2EDebugActions {
  setSeed: (seed: number) => void;
}

export function createFroggerE2EDebugApi(
  game: FroggerE2EDebugGame,
  actions: FroggerE2EDebugActions
): FroggerE2EDebugApi {
  // ST-012: resolve the world per call — `restart()` swaps the instance and
  // a captured reference would read/write the torn-down world.
  const resolveWorld = () => game.getWorld();

  const applyFixture = (): void => {
    const config: FroggerConfig =
      resolveWorld().getResource<FroggerConfig>("GameConfig") ?? DEFAULT_FROGGER_CONFIG;

    resolveWorld().mutateSingleton("FroggerState", (state) => {
      state.level = 3;
      state.lives = config.INITIAL_LIVES;
      state.occupiedLilyPads = 2;
      state.totalLilyPads = config.TOTAL_LILY_PADS;
      state.timeRemaining = config.FROG_TIME_LIMIT;
      state.isGameOver = false;
      state.isWin = false;
    });

    const pads = resolveWorld().query("GoalLilyPad");
    pads.forEach((entity, index) => {
      resolveWorld().mutateComponent(entity, "GoalLilyPad", (pad) => {
        pad.occupied = index === 0 || index === 3;
      });
    });

    const frogEntities = resolveWorld().query("Frogger", "Transform");
    const frogEntity = frogEntities[0];
    const logEntities = resolveWorld().query("Log", "Transform");
    const logEntity = logEntities[0];

    if (frogEntity !== undefined && logEntity !== undefined) {
      const logTransform = resolveWorld().getComponent(logEntity, "Transform") as
        | { x?: number; y?: number; worldX?: number; worldY?: number }
        | undefined;
      const frogComponent = resolveWorld().getMutableComponent(frogEntity, "Frogger");
      const frogTransform = resolveWorld().getMutableComponent(frogEntity, "Transform");

      if (frogComponent && frogTransform) {
        frogComponent.cooldownRemaining = config.INPUT_COOLDOWN_TICKS / 2;
        frogComponent.isRiding = true;
        frogComponent.logEntity = logEntity;
        frogComponent.facing = "up";

        const targetX = logTransform?.worldX ?? logTransform?.x ?? frogTransform.x;
        const targetY = logTransform?.worldY ?? logTransform?.y ?? frogTransform.y;
        frogTransform.x = targetX;
        frogTransform.y = targetY;
        frogTransform.dirty = true;
      }
    }

    const turtleEntities = logEntities.filter((entity) => {
      const component = resolveWorld().getComponent(entity, "Log");
      return component?.logType === "turtle";
    });

    if (turtleEntities.length > 0) {
      resolveWorld().mutateComponent(turtleEntities[0], "Log", (component) => {
        component.divePhase = "warning";
      });
    }
    if (turtleEntities.length > 1) {
      resolveWorld().mutateComponent(turtleEntities[1], "Log", (component) => {
        component.divePhase = "submerged";
      });
    }

    game.pause();
  };

  const getState = () => {
    const state = resolveWorld().getSingleton("FroggerState");
    const frogEntities = resolveWorld().query("Frogger", "Transform");
    const frogEntity = frogEntities[0];
    const frogComponent =
      frogEntity !== undefined ? resolveWorld().getComponent(frogEntity, "Frogger") : undefined;

    return {
      seed: game.getSeed(),
      level: state?.level ?? 0,
      score: state?.score ?? 0,
      lives: state?.lives ?? 0,
      occupiedLilyPads: state?.occupiedLilyPads ?? 0,
      totalLilyPads: state?.totalLilyPads ?? 0,
      timeRemaining: state?.timeRemaining ?? 0,
      isPaused: game.isPausedState(),
      frogCooldown: frogComponent?.cooldownRemaining ?? 0,
    };
  };

  const getLayout = () => {
    const config: FroggerConfig =
      resolveWorld().getResource<FroggerConfig>("GameConfig") ?? DEFAULT_FROGGER_CONFIG;
    return {
      viewportWidth: config.worldWidth,
      viewportHeight: config.worldHeight,
      gridSize: config.GRID_SIZE,
      totalRows: config.TOTAL_ROWS,
    };
  };

  return {
    setSeed: (seed: number) => actions.setSeed(seed),
    applyFixture,
    applyBaselineFixture: applyFixture,
    pause: () => game.pause(),
    resume: () => game.resume(),
    getState,
    getLayout,
  };
}