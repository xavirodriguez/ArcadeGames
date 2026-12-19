import {
  BaseGame,
  ConfigService,
  GameDefinition,
  NullBaseGame,
  Renderer,
  RenderContext,
  SystemPhase,
  MovementSystem,
  HierarchySystem,
  VehicleSteeringSystem,
  CollisionSystem2D,
  SpatialPartitioningSystem,
  RenderUpdateSystem,
  ScreenShakeSystem,
  FeedbackSystem,
  JuiceSystem,
  TrailSystem,
  Camera2DSystem,
  RemoteInterpolationSystem,
  LocalPredictionSystem,
  NetworkManager,
  NetworkController,
  NullTransport,
  INetworkGame,
  preloadSharedAudioWithTimeout,
  SHARED_AUDIO_MANIFEST,
  WebAudioPlayer,
  hasInputAction,
  CanonicalActionName
} from "@tiny-aster/core";
import { createThemeFromGameAccents } from "../../theme/gameAccents";
import { loadAndMutateConfig } from "../shared/configHelper";
import { RacingConfigSchema, RacingConfig } from "./types/RacingConfigSchema";
import { RacingComponentRegistry, RacingEventRegistry, RacingBlueprintMap } from "./types/RacingRegistry";
import { RacingGameState, RacingInputState, AIPersonalityPreset } from "./types/RacingTypes";
import { TrackSpecSchema, TrackSpec } from "./types/TrackSpecSchema";
import { registerRacingBlueprints, spawnBlueprint } from "./EntityFactory";
import { TRACKS, DEFAULT_TRACK_ID } from "./config/tracks";
import { RacingInputSystem } from "./systems/RacingInputSystem";
import { RacingSurfaceSystem } from "./systems/RacingSurfaceSystem";
import { RacingParticleSystem } from "./systems/RacingParticleSystem";
import { RacingWallSystem } from "./systems/RacingWallSystem";
import { LapSystem } from "./systems/LapSystem";
import { RaceStateSystem } from "./systems/RaceStateSystem";
import { RacingEventsSystem } from "./systems/RacingEventsSystem";
import { RacingAudioSystem } from "./systems/RacingAudioSystem";
import { HeadToHeadStateSystem } from "./systems/HeadToHeadStateSystem";
import { VehicleAISystem } from "./systems/VehicleAISystem";
import { VehicleCollisionSystem } from "./systems/VehicleCollisionSystem";
import { computeCarPhysics } from "./physics/CarPhysics";
import { initializeRacingRenderer } from "./rendering/RacingRenderer";
import { createMainCamera2D } from "../shared/componentBuilders";
import racingConfigRaw from "./config/racing.json";

function resolveAIDifficulty(options: Record<string, unknown> | undefined): AIPersonalityPreset {
  const raw = options?.aiDifficulty;
  if (raw === "easy" || raw === "normal" || raw === "hard") return raw;
  return "normal";
}

export class RacingGame extends BaseGame<
  RacingGameState,
  RacingInputState,
  RacingComponentRegistry,
  RacingEventRegistry,
  RacingBlueprintMap
> implements INetworkGame {
  public readonly gameId = "racing";
  private config: RacingConfig;
  private baseConfig: RacingConfig;
  private network?: NetworkController<RacingComponentRegistry>;

  constructor(config: {
    isMultiplayer?: boolean;
    seed?: number;
    gameOptions?: Record<string, unknown>;
    audio?: import("@tiny-aster/core").IAudioPlayer;
  } = {}) {
    super({
      pauseKey: "Escape",
      isMultiplayer: config.isMultiplayer,
      theme: createThemeFromGameAccents("racing"),
      gameOptions: { ...config.gameOptions, seed: config.gameOptions?.seed ?? config.seed },
      audio: config.audio ?? new WebAudioPlayer()
    });
    this.baseConfig = ConfigService.load<RacingConfig>(
      this.gameId,
      RacingConfigSchema,
      racingConfigRaw,
      { viewportWidth: racingConfig.viewportWidth, viewportHeight: racingConfig.viewportHeight }
    );
    this.config = this.baseConfig;
  }

  public get networkManager(): NetworkManager<RacingComponentRegistry> | undefined {
    return this.network?.networkManager;
  }

  public set networkManager(value: NetworkManager<RacingComponentRegistry> | undefined) {
    if (!this.network) this.network = new NetworkController<RacingComponentRegistry>(this.world);
    this.network.networkManager = value;
  }

  protected override async onRegisterSystems(): Promise<void> {
    this.config = loadAndMutateConfig(this.gameId, RacingConfigSchema, racingConfigRaw, this._config.gameOptions);
    this.world.setResource("GameConfig", this.config);

    registerRacingBlueprints(this.world, this.blueprints);

    this.network ??= new NetworkController<RacingComponentRegistry>(this.world);
    this.networkManager ??= NetworkManager.registerGame(this.gameId, this, {
      strategy: "full",
      interpolationDelay: 100,
      transport: this._config.isMultiplayer ? undefined : new NullTransport()
    });

    this.world.addSystem(new RacingInputSystem(this.config), { phase: SystemPhase.Simulation });
    this.world.addSystem(new MovementSystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new HierarchySystem(), { phase: SystemPhase.Transform });
    this.world.addSystem(new RacingSurfaceSystem(this.config), { phase: SystemPhase.Simulation });
    this.world.addSystem(new RacingWallSystem(), { phase: SystemPhase.Collision });
    this.world.addSystem(new VehicleCollisionSystem(), { phase: SystemPhase.Collision });
    this.world.addSystem(new CollisionSystem2D(), { phase: SystemPhase.Collision });
    this.world.addSystem(new SpatialPartitioningSystem(), { phase: SystemPhase.Collision });
    this.world.addSystem(new VehicleAISystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new VehicleSteeringSystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new LapSystem(this.config), { phase: SystemPhase.GameRules });
    this.world.addSystem(new HeadToHeadStateSystem(), { phase: SystemPhase.GameRules });
    this.world.addSystem(new RaceStateSystem(this.config), { phase: SystemPhase.GameRules });
    this.world.addSystem(new RacingEventsSystem(), { phase: SystemPhase.GameRules });

    if (!this.isHeadless) {
      this.world.addSystem(new RacingParticleSystem(), { phase: SystemPhase.Presentation });
      this.world.addSystem(new RacingAudioSystem(this.audio), { phase: SystemPhase.Presentation });
      this.world.addSystem(new ScreenShakeSystem(), { phase: SystemPhase.Presentation });
      this.world.addSystem(new FeedbackSystem(), { phase: SystemPhase.Presentation });
      this.world.addSystem(new JuiceSystem(), { phase: SystemPhase.Presentation });
      this.world.addSystem(new RenderUpdateSystem(), { phase: SystemPhase.Presentation });
      this.world.addSystem(new TrailSystem(), { phase: SystemPhase.Presentation });
      this.world.addSystem(new Camera2DSystem(), { phase: SystemPhase.Presentation });
    }

    if (this._config.isMultiplayer && this.networkManager) {
      this.world.addSystem(new LocalPredictionSystem<RacingComponentRegistry>(this.networkManager, {
        simulateFn: (world, _input, dt) => {
          const state = world.getSingleton("RacingState");
          if (!state || state.phase !== "racing") return;

          const cars = world.query("LocalPlayer", "Transform", "Velocity");
          for (let i = 0; i < cars.length; i += 1) {
            const entity = cars[i];
            const transform = world.getComponent(entity, "Transform");
            const velocity = world.getComponent(entity, "Velocity");
            const inputComp = world.getComponent(entity, "Input");
            if (!transform || !velocity) continue;
            const result = computeCarPhysics(
              transform,
              velocity,
              {
                moveX: inputComp?.axes?.moveX ?? 0,
                moveY: inputComp?.axes?.moveY ?? 0,
                boost: hasInputAction(inputComp?.actions, "boost"),
                brake: hasInputAction(inputComp?.actions, "brake")
              },
              this.config,
              dt
            );
            const nextVelocity = world.getMutableComponent(entity, "Velocity");
            const nextTransform = world.getMutableComponent(entity, "Transform");
            if (nextVelocity) {
              nextVelocity.vx = result.vx;
              nextVelocity.vy = result.vy;
            }
            if (nextTransform) {
              nextTransform.rotation = result.rotation;
              nextTransform.dirty = true;
            }
          }
        }
      }), { phase: SystemPhase.Input });
      this.world.addSystem(new RemoteInterpolationSystem<RacingComponentRegistry>(this.networkManager), { phase: SystemPhase.Presentation });
    }
  }

  protected override async onInitializeEntities(): Promise<void> {
    const config = this.config;
    const trackId = (this._config.gameOptions?.trackId as string | undefined) ?? DEFAULT_TRACK_ID;
    const trackData = TRACKS[trackId] ?? TRACKS[DEFAULT_TRACK_ID];
    const trackSpec: TrackSpec = TrackSpecSchema.parse(trackData);
    this.world.setResource("ActiveTrackSpec", trackSpec);

    const state = spawnBlueprint(this.world, "state", {});

    const h2hEntity = this.world.createEntity();
    this.world.addComponent(h2hEntity, {
      type: "HeadToHeadState",
      leaderEntity: null,
      scores: { player_1: 0, player_2: 0 },
      targetScore: 4,
      phase: "countdown",
      roundCountdown: config.COUNTDOWN_SECONDS,
      winner: null
    });

    spawnBlueprint(this.world, "track_surface", { width: trackSpec.width, height: trackSpec.height });
    spawnBlueprint(this.world, "track_ribbon", {});
    spawnBlueprint(this.world, "skid_marks", {});
    spawnBlueprint(this.world, "smoke", {});
    spawnBlueprint(this.world, "collision_sparks", {});

    for (let i = 0; i < trackSpec.waypoints.length; i += 1) {
      const point = trackSpec.waypoints[i];
      spawnBlueprint(this.world, "checkpoint", {
        index: i,
        x: point.x,
        y: point.y,
        width: point.radius * 2,
        height: point.radius * 2,
        isFinish: i === 0
      });
    }

    for (let i = 0; i < trackSpec.walls.length; i += 1) {
      spawnBlueprint(this.world, "wall", trackSpec.walls[i]);
    }

    for (let i = 0; i < trackSpec.zones.length; i += 1) {
      const zone = trackSpec.zones[i];
      spawnBlueprint(this.world, "track_zone", {
        id: zone.id,
        x: zone.x,
        y: zone.y,
        width: zone.width,
        height: zone.height,
        surface: zone.surface
      });
    }

    for (let i = 0; i < trackSpec.obstacles.length; i += 1) {
      const obs = trackSpec.obstacles[i];
      spawnBlueprint(this.world, "track_obstacle", {
        id: obs.id,
        x: obs.x,
        y: obs.y,
        radius: obs.radius,
        kind: obs.kind
      });
    }

    const spawnPt1 = trackSpec.spawnPoints[0] ?? { x: 800, y: 200, rotation: 0 };
    const car1 = spawnBlueprint(this.world, "car", {
      x: spawnPt1.x,
      y: spawnPt1.y,
      rotation: spawnPt1.rotation
    });

    const lap = this.world.getMutableComponent(car1, "Lap");
    if (lap) lap.lapStartedAt = 0;

    const spawnPt2 = trackSpec.spawnPoints[1] ?? { x: 800, y: 240, rotation: 0 };
    const aiDifficulty = resolveAIDifficulty(this._config.gameOptions);
    const car2 = spawnBlueprint(this.world, "car", {
      x: spawnPt2.x,
      y: spawnPt2.y,
      rotation: spawnPt2.rotation,
      isAI: true,
      aiDifficulty
    });

    createMainCamera2D(this.world, car1, {
      smoothingX: 6,
      smoothingY: 6,
      zoom: 1
    });

    // Usar viewport explícito del config si está disponible, para consistencia
    // en todas las resoluciones. Fallback a cálculo automático si no están definidos.
    const explicitViewport = racingConfig.viewportWidth && racingConfig.viewportHeight
      ? { width: racingConfig.viewportWidth, height: racingConfig.viewportHeight }
      : undefined;

    const cam = this.world.query("Camera2D")[0];
    if (cam !== undefined) {
      const { viewportWidth, viewportHeight } =
        explicitViewport ?? Camera2DSystem.getViewportAndWorldDimensions(this.world);
      this.world.mutateComponent(cam, "Camera2D", (m) => {
        m.x = spawnPt1.x - viewportWidth / 2;
        m.y = spawnPt1.y - viewportHeight / 2;
        m.targetX = m.x;
        m.targetY = m.y;
      });
    }

    void state;
  }

  public override update(dt: number): void {
    this.world.update(dt);
  }

  public setInputState(input: Record<string, unknown> | Partial<RacingInputState>): void {
    const car = this.world.query("LocalPlayer", "Input")[0];
    if (car === undefined) return;
    const component = this.world.getMutableComponent(car, "Input");
    if (!component) return;

    const inp = input as Record<string, unknown>;

    let moveX = component.axes.moveX ?? 0;
    if (typeof inp.moveX === "number") {
      moveX = inp.moveX;
    } else if (
      inp.rotateLeft !== undefined ||
      inp.rotateRight !== undefined ||
      inp.moveLeft !== undefined ||
      inp.moveRight !== undefined ||
      inp.p1Left !== undefined ||
      inp.p1Right !== undefined
    ) {
      const left = inp.rotateLeft === true || inp.moveLeft === true || inp.p1Left === true;
      const right = inp.rotateRight === true || inp.moveRight === true || inp.p1Right === true;
      moveX = (right ? 1 : 0) - (left ? 1 : 0);
    }

    let moveY = component.axes.moveY ?? 0;
    if (typeof inp.moveY === "number") {
      moveY = inp.moveY;
    } else if (
      inp.thrust !== undefined ||
      inp.moveUp !== undefined ||
      inp.moveDown !== undefined ||
      inp.p1Up !== undefined ||
      inp.p1Down !== undefined ||
      inp.p1Launch !== undefined ||
      inp.brake !== undefined
    ) {
      const up = inp.thrust === true || inp.moveUp === true || inp.p1Up === true || inp.p1Launch === true;
      const down = inp.moveDown === true || inp.p1Down === true || inp.brake === true;
      moveY = up ? -1 : (down ? 1 : 0);
    }

    component.axes.moveX = moveX;
    component.axes.moveY = moveY;

    const activeActions = new Set<CanonicalActionName>(component.actions);
    if (typeof inp.boost === "boolean") {
      if (inp.boost) activeActions.add("boost"); else activeActions.delete("boost");
    }
    if (typeof inp.brake === "boolean") {
      if (inp.brake) activeActions.add("brake"); else activeActions.delete("brake");
    }
    component.actions = Array.from(activeActions).sort();
  }

  public initializeRenderer(renderer: Renderer<RacingComponentRegistry, RenderContext>): void {
    initializeRacingRenderer(renderer);
  }

  public getGameState(): RacingGameState {
    const state = this.world.getSingleton("RacingState");
    return state
      ? { ...state }
      : {
          type: "RacingState",
          phase: "countdown",
          countdownRemaining: this.config.COUNTDOWN_SECONDS,
          currentLap: 1,
          totalLaps: this.config.TOTAL_LAPS,
          lastLapTime: 0,
          bestLapTime: null,
          raceTime: 0,
          isGameOver: false,
          position: 1
        };
  }

  public isGameOver(): boolean {
    return this.getGameState().isGameOver;
  }

  protected override async onPreloadAssets(): Promise<void> {
    if (this.audio) {
      try {
        await preloadSharedAudioWithTimeout(this.audio, 2000);
      } catch (e) {
        console.warn("[RacingGame] Audio preloading failed or timed out:", e);
      }
    }
  }
}

export class NullRacingGame extends NullBaseGame<RacingGameState, RacingInputState, RacingComponentRegistry> {
  public readonly gameId = "racing";

  public getGameState(): RacingGameState {
    return {
      type: "RacingState",
      phase: "finished",
      countdownRemaining: 0,
      currentLap: 1,
      totalLaps: 3,
      lastLapTime: 0,
      bestLapTime: null,
      raceTime: 0,
      isGameOver: false,
      position: 1
    };
  }

  public setInput(input: Partial<RacingInputState>): void {
    this.setInputState(input);
  }
}

export const RacingDefinition: GameDefinition = {
  name: "racing",
  createSimulation: (seed: number) => new RacingGame({ gameOptions: { seed } }),
  inputSchema: {
    actions: ["boost", "brake", "pause"],
    axes: ["moveX", "moveY"]
  },
  assets: {
    sprites: [],
    sounds: SHARED_AUDIO_MANIFEST
  }
};
