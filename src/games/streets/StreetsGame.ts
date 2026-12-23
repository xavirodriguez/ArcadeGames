import {
  BaseGame,
  ConfigService,
  HierarchySystem,
  NullAudioPlayer,
  SHARED_AUDIO_MANIFEST,
  ScreenShakeSystem,
  SystemPhase,
  WebAudioPlayer,
  createTransformComponent,
  preloadSharedAudioManifest,
  type CompactInputFrame,
  type IAudioPlayer,
  type Renderer,
} from "@tiny-aster/core";
import { createThemeFromGameAccents } from "../../theme/gameAccents";
import { loadAndMutateConfig, runWithUnlockedRandomAndMutators } from "../shared/configHelper";
import { registerSharedJuiceSystems } from "../shared/rendering/registerSharedJuiceSystems";
import streetsConfigRaw from "./config/streets.json";
import {
  STREETS_PRESENTATION_SESSION_RESOURCE,
  initializeStreetsRenderer,
  type StreetsPresentationSession,
} from "./rendering/StreetsRenderer";
import { STREET_VIEW_HEIGHT, STREET_VIEW_WIDTH } from "./streetsRules";
import { clampStageIndex, getStreetStage } from "./streetsStages";
import { StreetsCameraSystem } from "./systems/StreetsCameraSystem";
import { StreetsCombatRulesSystem } from "./systems/StreetsCombatRulesSystem";
import { StreetsEnemyAISystem } from "./systems/StreetsEnemyAISystem";
import { StreetsEnemyCombatSystem } from "./systems/StreetsEnemyCombatSystem";
import { StreetsFighterSystem } from "./systems/StreetsFighterSystem";
import { StreetsInputSystem } from "./systems/StreetsInputSystem";
import { populateStage } from "./systems/StreetsSpawnUtils";
import { StreetsStageFlowSystem } from "./systems/StreetsStageFlowSystem";
import { StreetsConfigSchema, type StreetsConfig } from "./types/StreetsConfigSchema";
import {
  STREETS_INPUT_BITS,
  createDefaultStreetState,
  type MetaStateComponent,
  type StreetStateComponent,
  type StreetsComponentRegistry,
  type StreetsEventRegistry,
  type StreetsInput,
} from "./types/StreetsTypes";

/**
 * 2.5D belt-scrolling beat 'em up (Furia Urbana / Streets).
 * Simulation is fully deterministic and independent of Canvas/Skia.
 */
export class StreetsGame extends BaseGame<
  StreetStateComponent,
  StreetsInput,
  StreetsComponentRegistry,
  StreetsEventRegistry,
  Record<string, never>
> {
  public readonly gameId = "streets";
  private config: StreetsConfig;

  constructor(
    options: {
      seed?: number;
      gameOptions?: Record<string, unknown>;
      audio?: IAudioPlayer;
      headless?: boolean;
    } = {}
  ) {
    super({
      pauseKey: "Escape",
      theme: createThemeFromGameAccents("hitandrun"),
      gameOptions: { ...options.gameOptions, seed: options.gameOptions?.seed ?? options.seed },
      audio: options.audio ?? (options.headless ? new NullAudioPlayer() : new WebAudioPlayer()),
      headless: options.headless,
    });
    this.config = ConfigService.load<StreetsConfig>(
      this.gameId,
      StreetsConfigSchema,
      streetsConfigRaw
    );
  }

  public getConfig(): StreetsConfig {
    return { ...this.config };
  }

  protected override async onRegisterSystems(): Promise<void> {
    this.config = loadAndMutateConfig(
      this.gameId,
      StreetsConfigSchema,
      streetsConfigRaw,
      this._config.gameOptions
    );
    if (typeof this._config.gameOptions?.startStage === "number") {
      this.config.startStage = clampStageIndex(this._config.gameOptions.startStage - 1) + 1;
    }
    this.world.setResource("GameConfig", {
      ...this.config,
      viewportWidth: STREET_VIEW_WIDTH,
      viewportHeight: STREET_VIEW_HEIGHT,
    });

    registerSharedJuiceSystems(this.world, { hitStop: true, kineticFlow: false });

    this.unifiedInput.bind("left", ["ArrowLeft", "KeyA"]);
    this.unifiedInput.bind("right", ["ArrowRight", "KeyD"]);
    this.unifiedInput.bind("up", ["ArrowUp", "KeyW"]);
    this.unifiedInput.bind("down", ["ArrowDown", "KeyS"]);
    this.unifiedInput.bind("attack", ["KeyJ", "KeyZ", "Space"]);
    this.unifiedInput.bind("jump", ["KeyK", "KeyX"]);
    this.unifiedInput.bind("special", ["KeyL", "KeyC"]);

    this.world.addSystem(new StreetsInputSystem(), { phase: SystemPhase.Input });
    this.world.addSystem(new StreetsFighterSystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new StreetsEnemyAISystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new HierarchySystem(), {
      phase: SystemPhase.Transform,
    });
    this.world.addSystem(new StreetsCombatRulesSystem(), { phase: SystemPhase.Collision });
    this.world.addSystem(new StreetsEnemyCombatSystem(), { phase: SystemPhase.GameRules });
    this.world.addSystem(new StreetsStageFlowSystem(), { phase: SystemPhase.GameRules });
    this.world.addSystem(new StreetsCameraSystem(), {
      phase: SystemPhase.Presentation,
      priority: 10,
    });
    this.world.addSystem(new ScreenShakeSystem<StreetsComponentRegistry>(), {
      phase: SystemPhase.Presentation,
      priority: 20,
    });
  }

  protected override async onInitializeEntities(): Promise<void> {
    this.world.setResource<StreetsPresentationSession>(STREETS_PRESENTATION_SESSION_RESOURCE, {
      disposed: false,
    });

    runWithUnlockedRandomAndMutators(this.world, this._config.gameOptions, () => {
      const stageIdx = clampStageIndex(this.config.startStage - 1);

      const metaEntity = this.world.createEntity();
      this.world.addComponent(metaEntity, {
        type: "MetaState",
        score: 0,
        bestScore: 0,
        lives: 3,
        maxLives: 3,
        wave: stageIdx + 1,
        tick: 0,
        outcome: "none",
        combo: 0,
        elapsed: 0,
      } satisfies MetaStateComponent);

      const streetEntity = this.world.createEntity();
      this.world.addComponent(streetEntity, createDefaultStreetState(stageIdx));

      const cameraEntity = this.world.createEntity();
      this.world.addComponent(cameraEntity, {
        type: "Camera2D",
        zoom: 1,
        x: 0,
        y: 0,
        targetX: 0,
        targetY: 0,
        isMain: true,
      });

      const hudEntity = this.world.createEntity();
      this.world.addComponent(hudEntity, createTransformComponent(0, 0));
      this.world.addComponent(hudEntity, {
        type: "Render",
        shape: "streets_hud",
        order: 100,
        visible: true,
        opacity: 1,
        rotation: 0,
        angularVelocity: 0,
        hitFlashFrames: 0,
        ignoreCamera: true,
      });

      populateStage(this.world, getStreetStage(stageIdx), false, this.config.enemyHpMult);
    });
  }

  protected override onTeardown(): void {
    const session = this.world.getResource<StreetsPresentationSession>(
      STREETS_PRESENTATION_SESSION_RESOURCE
    );
    if (session) {
      session.disposed = true;
    }
  }

  /**
   * Registers Canvas2D backdrop, world-stage, entity, and HUD drawers.
   */
  public initializeRenderer(
    renderer: Renderer<StreetsComponentRegistry, CanvasRenderingContext2D>
  ): void {
    if (renderer.type === "canvas") {
      initializeStreetsRenderer(renderer);
    }
  }

  protected override onApplyInputFrame(input: CompactInputFrame): void {
    this.world.setResource("CurrentInputFrame", {
      actions: {
        left: (input.b & STREETS_INPUT_BITS.LEFT) !== 0,
        right: (input.b & STREETS_INPUT_BITS.RIGHT) !== 0,
        up: (input.b & STREETS_INPUT_BITS.UP) !== 0,
        down: (input.b & STREETS_INPUT_BITS.DOWN) !== 0,
        attack: (input.b & STREETS_INPUT_BITS.ATTACK) !== 0,
        jump: (input.b & STREETS_INPUT_BITS.JUMP) !== 0,
        special: (input.b & STREETS_INPUT_BITS.SPECIAL) !== 0,
      },
      axes: input.a ? { moveX: input.a[0], moveY: input.a[1] } : undefined,
    });
  }

  public getGameState(): StreetStateComponent {
    const state = this.world.getSingleton("StreetState");
    if (state) {
      return {
        ...state,
        zoneSpawned: [...state.zoneSpawned],
        zoneCleared: [...state.zoneCleared],
      };
    }
    return createDefaultStreetState(0);
  }

  public override update(dt: number): void {
    this.world.update(dt);
  }

  public override isGameOver(): boolean {
    const state = this.world.getSingleton("StreetState");
    return state?.isGameOver ?? false;
  }

  protected override async onPreloadAssets(): Promise<void> {
    await preloadSharedAudioManifest(this.audio);
  }
}

export const StreetsDefinition = {
  name: "streets",
  createSimulation: (seed: number) => new StreetsGame({ seed, headless: true }),
  inputSchema: {
    actions: ["left", "right", "up", "down", "attack", "jump", "special"] as const,
    axes: ["moveX", "moveY"] as const,
  },
  assets: {
    sprites: [],
    sounds: SHARED_AUDIO_MANIFEST,
  },
};
