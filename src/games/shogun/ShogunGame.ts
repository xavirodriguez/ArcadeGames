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
import shogunConfigRaw from "./config/shogun.json";
import {
  SHOGUN_PRESENTATION_SESSION_RESOURCE,
  initializeShogunRenderer,
  type ShogunPresentationSession,
} from "./rendering/ShogunRenderer";
import {
  SHOGUN_BIOMES,
  SHOGUN_SEG_LENGTH,
  SHOGUN_VIEW_HEIGHT,
  SHOGUN_VIEW_WIDTH,
  buildShogunTrack,
  type ShogunSegment,
} from "./shogunRules";
import { ShogunFugitiveSystem } from "./systems/ShogunFugitiveSystem";
import { ShogunInputSystem } from "./systems/ShogunInputSystem";
import { createRoadObstacleComponent, pickShogunObstacleSpec } from "./systems/ShogunObstacleUtils";
import { ShogunPhysicsSystem } from "./systems/ShogunPhysicsSystem";
import { ShogunRaceRulesSystem } from "./systems/ShogunRaceRulesSystem";
import { ShogunTrafficSystem } from "./systems/ShogunTrafficSystem";
import { ShogunConfigSchema, type ShogunConfig } from "./types/ShogunConfigSchema";
import {
  SHOGUN_BASE_TRAFFIC_COUNT,
  SHOGUN_FINISH_Z,
  SHOGUN_INPUT_BITS,
  createDefaultShogunState,
  type MetaStateComponent,
  type ShogunComponentRegistry,
  type ShogunEventRegistry,
  type ShogunInput,
  type ShogunStateComponent,
} from "./types/ShogunTypes";

/**
 * Pseudo-3D OutRun-style medieval Japanese pursuit game (Senda del Samurái).
 * Simulation is fully deterministic and independent of Canvas/Skia.
 */
export class ShogunGame extends BaseGame<
  ShogunStateComponent,
  ShogunInput,
  ShogunComponentRegistry,
  ShogunEventRegistry,
  Record<string, never>
> {
  public readonly gameId = "shogun";
  private config: ShogunConfig;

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
      theme: createThemeFromGameAccents("racing"),
      gameOptions: { ...options.gameOptions, seed: options.gameOptions?.seed ?? options.seed },
      audio: options.audio ?? (options.headless ? new NullAudioPlayer() : new WebAudioPlayer()),
      headless: options.headless,
    });
    this.config = ConfigService.load<ShogunConfig>(
      this.gameId,
      ShogunConfigSchema,
      shogunConfigRaw
    );
  }

  public getConfig(): ShogunConfig {
    return { ...this.config };
  }

  protected override async onRegisterSystems(): Promise<void> {
    this.config = loadAndMutateConfig(
      this.gameId,
      ShogunConfigSchema,
      shogunConfigRaw,
      this._config.gameOptions
    );
    this.world.setResource("GameConfig", {
      ...this.config,
      viewportWidth: SHOGUN_VIEW_WIDTH,
      viewportHeight: SHOGUN_VIEW_HEIGHT,
    });

    const track: ShogunSegment[] = buildShogunTrack();
    this.world.setResource("ShogunTrack", track);

    registerSharedJuiceSystems(this.world, { hitStop: true, kineticFlow: false });

    this.unifiedInput.bind("accelerate", ["ArrowUp", "KeyW"]);
    this.unifiedInput.bind("brake", ["ArrowDown", "KeyS"]);
    this.unifiedInput.bind("left", ["ArrowLeft", "KeyA"]);
    this.unifiedInput.bind("right", ["ArrowRight", "KeyD"]);
    this.unifiedInput.bind("boost", ["Space", "KeyJ"]);

    this.world.addSystem(new ShogunInputSystem(), { phase: SystemPhase.Input });
    this.world.addSystem(new ShogunPhysicsSystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new ShogunFugitiveSystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new ShogunTrafficSystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new HierarchySystem(), {
      phase: SystemPhase.Transform,
    });
    this.world.addSystem(new ShogunRaceRulesSystem(), { phase: SystemPhase.GameRules });
    this.world.addSystem(new ScreenShakeSystem<ShogunComponentRegistry>(), {
      phase: SystemPhase.Presentation,
    });
  }

  protected override async onInitializeEntities(): Promise<void> {
    this.world.setResource<ShogunPresentationSession>(SHOGUN_PRESENTATION_SESSION_RESOURCE, {
      disposed: false,
    });

    runWithUnlockedRandomAndMutators(this.world, this._config.gameOptions, () => {
      const startBiomeIdx = Math.max(
        0,
        Math.min(SHOGUN_BIOMES.length - 1, Math.round(this.config.startBiome))
      );
      const startBiomeSpec = SHOGUN_BIOMES[startBiomeIdx]!;
      const startZ = startBiomeSpec.startSeg * SHOGUN_SEG_LENGTH;
      const initialFugitiveZ = Math.min(SHOGUN_FINISH_Z - 400, startZ + 16500);

      const metaEntity = this.world.createEntity();
      this.world.addComponent(metaEntity, {
        type: "MetaState",
        score: 0,
        bestScore: 0,
        lives: 3,
        maxLives: 3,
        wave: 1,
        tick: 0,
        outcome: "none",
        combo: 0,
        secondaryValue: Math.max(0, Math.round((initialFugitiveZ - startZ) / 100)),
        elapsed: 0,
      } satisfies MetaStateComponent);

      const shogunEntity = this.world.createEntity();
      this.world.addComponent(
        shogunEntity,
        createDefaultShogunState({
          playerZ: startZ,
          prevPlayerZ: startZ,
          maxSpeed: this.config.maxSpeed,
          fugitiveZ: initialFugitiveZ,
          fugitiveSpeed: this.config.fugitiveSpeed,
          biomeIndex: startBiomeSpec.index,
          lastCheckpoint: startBiomeSpec.index,
          bannerText: startBiomeSpec.name,
        })
      );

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

      const worldRenderEntity = this.world.createEntity();
      this.world.addComponent(worldRenderEntity, createTransformComponent(0, 0));
      this.world.addComponent(worldRenderEntity, {
        type: "Render",
        shape: "shogun_world",
        order: 0,
        visible: true,
        opacity: 1,
        rotation: 0,
        angularVelocity: 0,
        hitFlashFrames: 0,
      });

      const hudRenderEntity = this.world.createEntity();
      this.world.addComponent(hudRenderEntity, createTransformComponent(0, 0));
      this.world.addComponent(hudRenderEntity, {
        type: "Render",
        shape: "shogun_hud",
        order: 100,
        visible: true,
        opacity: 1,
        rotation: 0,
        angularVelocity: 0,
        hitFlashFrames: 0,
        ignoreCamera: true,
      });

      const fugitiveEntity = this.world.createEntity();
      this.world.addComponent(fugitiveEntity, {
        type: "RoadObstacle",
        kind: "fugitive",
        laneX: 0.12,
        z: initialFugitiveZ,
        speed: this.config.fugitiveSpeed,
        halfWidth: 0.22,
        variant: 0,
        passed: false,
        walkDir: 0,
      });

      const density = Math.max(0.4, Math.min(2.0, this.config.trafficDensity));
      const count = Math.round(SHOGUN_BASE_TRAFFIC_COUNT * density);
      const spacing = 1750;
      for (let i = 0; i < count; i++) {
        const z = startZ + 4200 + i * spacing + this.world.gameplayRandom.nextFloat() * 720;
        if (z < SHOGUN_FINISH_Z - 600) {
          const spec = pickShogunObstacleSpec(this.world);
          const obsEntity = this.world.createEntity();
          this.world.addComponent(obsEntity, createRoadObstacleComponent(spec, z));
        }
      }
    });
  }

  protected override onTeardown(): void {
    const session = this.world.getResource<ShogunPresentationSession>(
      SHOGUN_PRESENTATION_SESSION_RESOURCE
    );
    if (session) {
      session.disposed = true;
    }
  }

  /**
   * Registers Canvas2D world and HUD shape drawers for Shogun.
   */
  public initializeRenderer(
    renderer: Renderer<ShogunComponentRegistry, CanvasRenderingContext2D>
  ): void {
    if (renderer.type === "canvas") {
      initializeShogunRenderer(renderer);
    }
  }

  protected override onApplyInputFrame(input: CompactInputFrame): void {
    this.world.setResource("CurrentInputFrame", {
      actions: {
        accelerate: (input.b & SHOGUN_INPUT_BITS.ACCELERATE) !== 0,
        brake: (input.b & SHOGUN_INPUT_BITS.BRAKE) !== 0,
        left: (input.b & SHOGUN_INPUT_BITS.LEFT) !== 0,
        right: (input.b & SHOGUN_INPUT_BITS.RIGHT) !== 0,
        boost: (input.b & SHOGUN_INPUT_BITS.BOOST) !== 0,
      },
      axes: input.a ? { steer: input.a[0], throttle: input.a[1] } : undefined,
    });
  }

  public getGameState(): ShogunStateComponent {
    const state = this.world.getSingleton("ShogunState");
    if (state) return { ...state };
    return createDefaultShogunState({
      maxSpeed: this.config.maxSpeed,
      fugitiveSpeed: this.config.fugitiveSpeed,
      bannerText: SHOGUN_BIOMES[0]!.name,
    });
  }

  public override update(dt: number): void {
    this.world.update(dt);
  }

  public override isGameOver(): boolean {
    const state = this.world.getSingleton("ShogunState");
    return state?.isGameOver ?? false;
  }

  protected override async onPreloadAssets(): Promise<void> {
    await preloadSharedAudioManifest(this.audio);
  }
}

export const ShogunDefinition = {
  name: "shogun",
  createSimulation: (seed: number) => new ShogunGame({ seed, headless: true }),
  inputSchema: {
    actions: ["accelerate", "brake", "left", "right", "boost"] as const,
    axes: ["steer", "throttle"] as const,
  },
  assets: {
    sprites: [],
    sounds: SHARED_AUDIO_MANIFEST,
  },
};
