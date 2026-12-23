/* eslint-disable @typescript-eslint/no-require-imports */
import {
  World,
  getWorldSize,
  BaseGame,
  BaseGameConfig,
  AssetLoader,
  JuiceSystem,
  MutatorSystem,
  SpatialPartitioningSystem,
  SpatialCullingSystem,
  RenderUpdateSystem,
  PhysicsIntegrateSystem,
  BoundarySystem,
  FrictionSystem,
  ScreenShakeSystem,
  TTLSystem,
  InvulnerabilitySystem,
  CollisionSystem2D,
  CCDSystem,
  FeedbackSystem,
  TrailSystem,
  ParticleSystem,
  AnimationSystem,
  InputFrame,
  Renderer,
  NetworkManager,
  NetworkTransport,
  NullTransport,
  LocalPredictionSystem,
  RemoteInterpolationSystem,
  NetworkController,
  computeShipPhysics,
  INetworkGame,
  ConfigService,
  SystemPhase,
  ServerUpdatePayload,
  HierarchySystem,
  WebAudioPlayer,
  WebAssetProvider,
  RenderContext,
  Mutator,
  CompactInputFrame,
  CanonicalInputState,
  CanonicalActionName,
  hasInputAction,
  preloadSharedAudioManifest,
  isCanonicalActionName
} from "@tiny-aster/core";

import { ComboSystem } from "@tiny-aster/core";
import { LootSystem, PowerUpSystem, DifficultyDirectorSystem, AchievementSystem, PowerUpRegistry } from "@tiny-aster/gameplay-kit";
import { MissionSystem } from "../shared/missions/MissionSystem";
import { ASTEROIDS_MINI_MISSIONS } from "./AsteroidsMissions";
import { applyMissionReward } from "../shared/missions/MissionHelpers";
import { StoryDirectorSystem } from "../shared/story/StoryDirectorSystem";
import { DialogueSystem } from "../shared/story/DialogueSystem";
import { StoryRuntime } from "@tiny-aster/core";
import type { AsteroidsGameOptions } from "./types/AsteroidsGameOptions";
import { registerHitStopSystem } from "@tiny-aster/gameplay-kit";
import { AsteroidsComponentRegistry, AsteroidsEventRegistry, AsteroidsBlueprintMap } from "./types/AsteroidRegistry";
import { AsteroidGameStateSystem } from "./systems/AsteroidGameStateSystem";
import { AsteroidInputSystem } from "./systems/AsteroidInputSystem";
import { AsteroidCollisionSystem } from "./systems/AsteroidCollisionSystem";
import { HumanInputSystem, LOCAL_HUMAN_INPUT_LOCKED, LocalHumanInputResource } from "./systems/HumanInputSystem";
import { CombatSystem } from "@tiny-aster/gameplay-kit";
import { MagneticCollectionSystem } from "./systems/MagneticCollectionSystem";
import { ResourceCollectionSystem } from "./systems/ResourceCollectionSystem";
import { AsteroidVariantSystem, handleAsteroidVariantDestroyed } from "./systems/AsteroidVariantSystem";
import { SectorDirectorSystem } from "./systems/SectorDirectorSystem";
import { SectorProgressSystem } from "./systems/SectorProgressSystem";
import { getSectorSpec } from "./levels/sectorCatalog";
import { initializeSectorEntities } from "./levels/spawnSectorEntities";
import { INITIAL_GAME_STATE } from "./types/AsteroidTypes";
import { createShip, createPowerUp, spawnAsteroidWave, registerAsteroidsBlueprints } from "./EntityFactory";
import { createPlayerSlot } from "./PlayerIdentity";
import { LOCAL_HUMAN_PLAYER_ID } from "./types/AsteroidTypes";
import type { IAsteroidsGame } from "./types/GameInterfaces";
import { BulletPool, ParticlePool, AsteroidPool } from "./EntityPool";
import { applyVisualMod } from "./mods/applyVisualMod";
import { ASTEROIDS_RENDERER_HOOK_RESOURCE, type AsteroidsRendererHook } from "./mods/types";
import { classicGameplayMod } from "./mods/classic/ClassicGameplayMod";
import { AsteroidConfigSchema, AsteroidConfig } from "./types/AsteroidConfigSchema";
import { GameStateComponent, InputState } from "./types/AsteroidTypes";
import { getStoryBeatForLevel } from "./story/StoryBeats";
import { loadAndMutateConfig, runWithUnlockedRandomAndMutators } from "../shared/configHelper";
import { createThemeFromGameAccents } from "@tiny-aster/gameplay-kit";
import { markLocalPlayerEntity } from "../shared/networkUtils";
import asteroidsConfigRaw from "./config/asteroids.json";

/**
 * Multiplayer snapshots are delivered by useMultiplayerGame/Colyseus directly,
 * not through NetworkTransport.onMessage. This ingress adapter lets the
 * NetworkManager apply those already-delivered snapshots to the Asteroids World.
 */
class AsteroidsSnapshotIngressTransport implements NetworkTransport {
  public readonly isOffline = false;

  public async connect(_url: string): Promise<void> {}

  public send<K extends keyof Record<string, unknown>>(
    _type: K,
    _message: Record<string, unknown>[K]
  ): void {}

  public onMessage<K extends keyof Record<string, unknown>>(
    _type: K,
    _handler: (message: Record<string, unknown>[K]) => void
  ): void {}

  public disconnect(): void {}
}

const __DEV__ = process.env.NODE_ENV !== "production";

/**
 * Main game controller for Asteroids.
 * Manages the ECS world, systems, and lifecycle.
 * @public
 */
export class AsteroidsGame
  extends BaseGame<GameStateComponent, InputState, AsteroidsComponentRegistry, AsteroidsEventRegistry, AsteroidsBlueprintMap>
  implements IAsteroidsGame, INetworkGame {

  private gameStateSystem!: AsteroidGameStateSystem;
  private missionSystem!: MissionSystem<AsteroidsComponentRegistry>;
  private assetLoader!: AssetLoader;
  private bulletPool!: BulletPool;
  private particlePool!: ParticlePool;
  private asteroidPool!: AsteroidPool;
  private network!: NetworkController<AsteroidsComponentRegistry>;
  public readonly gameId = "asteroids";
  private baseConfig: AsteroidConfig;
  private config: AsteroidConfig;
  public mode: "deathmatch" | "story" = "deathmatch";
  /** Active visual presentation mod (classic | iceberg). */
  private visualMod: unknown = classicGameplayMod;
  private activeRenderer: Renderer<AsteroidsComponentRegistry, RenderContext> | undefined;
  private readonly networkRole: "server" | "client" | "single";

  public get networkManager(): NetworkManager<AsteroidsComponentRegistry> | undefined { return this.network.networkManager; }
  public set networkManager(val: NetworkManager<AsteroidsComponentRegistry> | undefined) { this.network.networkManager = val; }
  public get lastProcessedFullStateVersion(): number { return this.network.lastProcessedFullStateVersion; }
  public set lastProcessedFullStateVersion(val: number) { this.network.lastProcessedFullStateVersion = val; }
  public get isMultiplayer(): boolean { return this.network.isMultiplayer; }
  public set isMultiplayer(val: boolean) { this.network.isMultiplayer = val; }

  constructor(config: BaseGameConfig<AsteroidsComponentRegistry, AsteroidsEventRegistry, InputState> = {}) {
    if (!config.audio) {
      config.audio = new WebAudioPlayer();
    }
    if (!config.theme) {
      config.theme = createThemeFromGameAccents("asteroids");
    }
    super(config);
    this.mode = (config.gameOptions as AsteroidsGameOptions)?.mode || "deathmatch";
    this.network = new NetworkController<AsteroidsComponentRegistry>(this.world);
    this.isMultiplayer = config.isMultiplayer || false;
    const gameOptions = config.gameOptions as AsteroidsGameOptions | undefined;
    this.networkRole = gameOptions?.networkRole ?? (this.isMultiplayer ? "client" : "single");
    this.baseConfig = ConfigService.load<AsteroidConfig>(this.gameId, AsteroidConfigSchema, asteroidsConfigRaw);
    this.config = this.baseConfig;
    this.assetLoader = new AssetLoader(config.assetProvider);
  }

  protected override async onRegisterSystems(): Promise<void> {
    this.config = loadAndMutateConfig(this.gameId, AsteroidConfigSchema, asteroidsConfigRaw, this._config.gameOptions);

    this.visualMod = applyVisualMod(
      this.world,
      this.config,
      this._config.gameOptions as { mod?: string } | undefined,
      this._config.theme
    );

    this.world.setResource("GameConfig", this.config);
    this.world.setResource("NetworkRole", this.networkRole);
    this.world.setResource("IsHeadless", this.isHeadless);
    this.world.setResource("LocalHumanInput", {
      keyboard: { actions: new Set<string>(), axes: {} },
      touch: { actions: new Set<string>(), axes: {} },
      gamepad: { actions: new Set<string>(), axes: {} }
    } as LocalHumanInputResource);
    this.world.setResource("PowerUpEffects", new PowerUpRegistry());

    this.eventBus.on("loot:spawn", (event) => {
      createPowerUp({
        world: this.world,
        x: event.x,
        y: event.y,
        lootType: event.lootType || "shield"
      });
    });

    this.setupCommonArcadeResources();

    // C2: `HumanInputSystem` es el único escritor del componente `Input` del
    // slot humano (LocalPlayer). Corre en fase Input con prioridad alta para
    // escribir el input fusionado (teclado + touch + gamepad) antes de que
    // LocalPredictionSystem lo consuma para la física del cliente.
    this.world.addSystem(new HumanInputSystem(), {
      phase: SystemPhase.Input,
      priority: 1000
    });

    // Hit-stop is authoritative simulation state: collision producers request it even
    // when running headless on the server, so the policy system must exist in every world.
    // KineticFlow is a presentation-only mirror and stays behind the headless guard.
    registerHitStopSystem(this.world);

    if (!this.bulletPool) this.bulletPool = new BulletPool();
    if (!this.particlePool) this.particlePool = new ParticlePool();
    if (!this.asteroidPool) this.asteroidPool = new AsteroidPool();
    if (!this.assetLoader) {
      const provider = this._config.assetProvider || (typeof window !== "undefined" ? new WebAssetProvider() : undefined);
      this.assetLoader = new AssetLoader(provider);
    } else if (!this.assetLoader.hasProvider()) {
      const provider = this._config.assetProvider || (typeof window !== "undefined" ? new WebAssetProvider() : undefined);
      if (provider) {
        this.assetLoader.setProvider(provider);
      }
    }

    registerAsteroidsBlueprints(this.world, this.blueprints);

    if (!this.networkManager) {
      this.networkManager = NetworkManager.registerGame(this.gameId, this, {
        strategy: 'full',
        interpolationDelay: 100,
        transport: this.isMultiplayer ? new AsteroidsSnapshotIngressTransport() : new NullTransport(),
        world: this.world
      });
    } else if (!this.isMultiplayer) {
      this.networkManager.setTransport(new NullTransport());
    }

    this.networkManager.world = this.world;
    if (this.isMultiplayer && this.networkManager.getTransport().isOffline) {
      this.networkManager.setTransport(new AsteroidsSnapshotIngressTransport());
    }

    this.world.setResource("BulletPool", this.bulletPool);
    this.world.setResource("ParticlePool", this.particlePool);
    this.world.setResource("AsteroidPool", this.asteroidPool);
    this.world.setResource("AssetLoader", this.assetLoader);

    this.gameStateSystem = new AsteroidGameStateSystem(this);

    this.world.setResource("SpatialCullingEnabled", true);

    this.world.addSystem(new SpatialCullingSystem({ margin: 100 }), { phase: SystemPhase.Simulation, priority: 100 });
    this.world.addSystem(new AsteroidInputSystem(this.config), { phase: SystemPhase.Simulation });
    this.world.addSystem(new MagneticCollectionSystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new PhysicsIntegrateSystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new BoundarySystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new FrictionSystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new CCDSystem(), { phase: SystemPhase.Simulation, priority: -10 });
    this.world.addSystem(new HierarchySystem(), { phase: SystemPhase.Transform });
    this.world.addSystem(new CollisionSystem2D(), { phase: SystemPhase.Collision });
    this.world.addSystem(new CombatSystem<AsteroidsComponentRegistry, AsteroidsEventRegistry>(), { phase: SystemPhase.Collision });
    this.world.setResource("HasCombatSystem", true);
    this.world.addSystem(new AsteroidCollisionSystem(), { phase: SystemPhase.GameRules });
    this.world.addSystem(new ResourceCollectionSystem(), { phase: SystemPhase.GameRules });
    this.world.addSystem(new TTLSystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new InvulnerabilitySystem(), { phase: SystemPhase.Simulation });
    if (this.networkRole !== "client") {
      this.world.addSystem(this.gameStateSystem, { phase: SystemPhase.GameRules });
    }

    this.world.addSystem(new SpatialPartitioningSystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new LootSystem(), { phase: SystemPhase.GameRules });
    this.world.addSystem(new PowerUpSystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new ComboSystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new DifficultyDirectorSystem(), { phase: SystemPhase.GameRules });
    this.world.addSystem(new AchievementSystem(), { phase: SystemPhase.Simulation });

    this.missionSystem = new MissionSystem<AsteroidsComponentRegistry>();
    this.world.addSystem(this.missionSystem, { phase: SystemPhase.GameRules });

    this.eventBus.on("mission:completed", (event) => {
      if (this.world.isReSimulating) return;
      const payload = event as { reward?: { scoreBonus?: number; mutatorId?: string } };
      applyMissionReward(this.world, payload?.reward, "GameState");
    });

    if (this.mode === "story") {
      const options = this._config.gameOptions as AsteroidsGameOptions | undefined;
      const graph = options?.storyGraph ?? options?.graphOverride;
      if (!graph) {
        throw new Error("AsteroidsGame requires gameOptions.storyGraph when mode is 'story'.");
      }
      const storyRuntime = new StoryRuntime(graph);
      this.world.setResource("StoryRuntime", storyRuntime);
      this.world.addSystem(new StoryDirectorSystem(storyRuntime), { phase: SystemPhase.GameRules });
      this.world.addSystem(new DialogueSystem(), { phase: SystemPhase.Simulation });
    }

    const activeMutators = (this._config.gameOptions?.mutators as Mutator<AsteroidsComponentRegistry>[]) || [];
    this.world.addSystem(new MutatorSystem(activeMutators), { phase: SystemPhase.Simulation });

    const options = this._config.gameOptions as AsteroidsGameOptions | undefined;
    if (typeof options?.sectorId === "number" && options.sectorId >= 1) {
      this.world.addSystem(new SectorDirectorSystem(), { phase: SystemPhase.Simulation });
      this.world.addSystem(new AsteroidVariantSystem(), { phase: SystemPhase.GameRules });
      this.world.addSystem(new SectorProgressSystem(), { phase: SystemPhase.GameRules });
      this.eventBus.on("asteroid:destroyed", (ev) => {
        if (this.world.isReSimulating) return;
        handleAsteroidVariantDestroyed(
          this.world,
          ev as { entity: number; size: "large" | "medium" | "small"; x?: number; y?: number }
        );
      });
    }

    if (!this.isHeadless) {
      this.world.addSystem(new ScreenShakeSystem(), { phase: SystemPhase.Presentation });
      this.world.addSystem(new FeedbackSystem(), { phase: SystemPhase.Presentation });
      this.world.addSystem(new JuiceSystem(), { phase: SystemPhase.Presentation });
      this.world.addSystem(new RenderUpdateSystem(), { phase: SystemPhase.Presentation });
      this.world.addSystem(new TrailSystem(), { phase: SystemPhase.Presentation });
      this.world.addSystem(new ParticleSystem(this.particlePool), { phase: SystemPhase.Presentation });
      this.world.addSystem(new AnimationSystem(), { phase: SystemPhase.Presentation });
    }

    // C2: client-side prediction solo tiene sentido cuando hay un servidor al
    // que reconciliar (rol client). En single (rol single / NullTransport)
    // registrarla hacía que computeShipPhysics se ejecutara dos veces por tick
    // (fase Input de predicción + fase Simulation de AsteroidInputSystem).
    if (this.networkManager && this.networkRole === "client") {
      this.world.addSystem(new LocalPredictionSystem(this.networkManager, {
        simulateFn: (world, input, dt) => {
          const localQuery = world.query("Transform", "LocalPlayer", "Velocity");
          for (const entity of localQuery) {
              const velocity  = world.getComponent(entity, "Velocity");
              const transform = world.getComponent(entity, "Transform");
              if (!velocity || !transform) continue;

              const tPlane = { rotation: transform.rotation };
              const vPlane = { vx: velocity.vx, vy: velocity.vy };

              const phys = computeShipPhysics(tPlane, vPlane, input as unknown as Parameters<typeof computeShipPhysics>[2], this.config, dt);

              world.mutateComponent(entity, "Velocity", (v) => {
                  v.vx = phys.vx;
                  v.vy = phys.vy;
              });
              world.mutateComponent(entity, "Transform", (t) => {
                  t.rotation = phys.rotation;
              });
          }
        }
      }), { phase: SystemPhase.Input });
      this.world.addSystem(new RemoteInterpolationSystem(this.networkManager), { phase: SystemPhase.Presentation });
    }
  }

  protected override async onInitializeEntities(): Promise<void> {
    if (this.isMultiplayer) return;

    runWithUnlockedRandomAndMutators(this.world, this._config.gameOptions, () => {
      const gameStateEntity = this.world.createEntity();
      const beat = this.mode === "story" ? getStoryBeatForLevel(1) : null;
      this.world.addComponent(gameStateEntity, {
        type: "GameState",
        score: 0,
        level: 1,
        lives: 3,
        isGameOver: false,
        mode: this.mode,
        readyRemaining: this.mode === "story" ? 3.0 : 0,
        intermissionRemaining: 0,
        storyBeatText: beat ? beat.readyText : undefined
      } as GameStateComponent);

      const worldSize = getWorldSize(this.world);
      // C1: persistent local slot. The slot survives ship destruction/respawn;
      // the ship only carries PlayerOwner back to this identity.
      createPlayerSlot(this.world, { playerId: LOCAL_HUMAN_PLAYER_ID, kind: "human" });
      const ship = createShip({
        world: this.world,
        x: worldSize.width / 2,
        y: worldSize.height / 2,
        playerId: LOCAL_HUMAN_PLAYER_ID
      });

      this.world.addComponent(ship, { type: "LocalPlayer" });
      this.world.addComponent(ship, {
        type: "Input",
        actions: [],
        axes: {}
      });

      const options = this._config.gameOptions as AsteroidsGameOptions | undefined;
      if (typeof options?.sectorId === "number" && options.sectorId >= 1) {
        const spec = getSectorSpec(options.sectorId, options.sectorSpecs);
        initializeSectorEntities(this.world, spec);
      } else {
        spawnAsteroidWave(this.world, 1);
      }

      if (this.missionSystem) {
        const selectedMission = ASTEROIDS_MINI_MISSIONS[0];
        this.missionSystem.setActiveMission(this.world, selectedMission);
      }
    });
  }

  public update(dt: number): void {
      this.world.update(dt);
  }

  protected override async onPreloadAssets(): Promise<void> {
    const loader = this.assetLoader;
    try {
      if (loader) {
        await loader.load([
          { id: "ship_sprite", type: "image", path: require("../../../../assets/ship.png") }
        ]);
      }
      if (this.audio) {
        await preloadSharedAudioManifest(this.audio);
      }
    } catch (e) {
      console.error("[Asset] Failed to load asset ship_sprite:", e);
    }
  }

  public setMultiplayerMode(active: boolean) {
    this.network.setMultiplayerMode(active);
    if (!active || !this.networkManager) return;

    this.networkManager.world = this.world;
    if (this.networkManager.getTransport().isOffline) {
      this.networkManager.setTransport(new AsteroidsSnapshotIngressTransport());
    }
  }

  public applyInputToEntity(entityId: number, input: InputFrame) {
    this.network.applyInputToEntity(entityId, input);
  }

  public predictLocalPlayer(input: InputFrame, deltaTime: number): void {
    // C2: durante la predicción local de red el frame recibido es el único
    // escritor efectivo del tick para LocalPlayer. Bloquea HumanInputSystem
    // para que no fusione dispositivos y sobreescriba el Input.
    this.world.setResource(LOCAL_HUMAN_INPUT_LOCKED, true);
    try {
      this.network.predictLocalPlayer(input, deltaTime);
    } finally {
      this.world.setResource(LOCAL_HUMAN_INPUT_LOCKED, false);
    }
  }

  public runSimulationStep(deltaTime: number, isResimulating: boolean) {
    this.network.runSimulationStep(deltaTime, isResimulating);
  }

  public updateFromServer(payload: ServerUpdatePayload, localSessionId?: string) {
    this.network.updateFromServer(payload, localSessionId);

    if (this.networkRole !== "client" || !localSessionId) return;

    const ships = this.world.query("Ship");
    for (let i = 0; i < ships.length; i++) {
      const entity = ships[i];
      const ship = this.world.getComponent(entity, "Ship");
      if (!ship || ship.sessionId !== localSessionId) continue;

      if (!this.world.hasComponent(entity, "LocalPlayer")) {
        markLocalPlayerEntity(this.world, entity);
        this.world.flush();
      }
      return;
    }
  }

  /** Change the presentation/gameplay adapter in-place without recreating the World or systems. */
  public setVisualMod(id: string): void {
    this.visualMod = applyVisualMod(this.world, this.config, { mod: id }, this._config.theme);
    if (this.activeRenderer && !this.isHeadless) {
      const hook = this.world.getResource<AsteroidsRendererHook>(ASTEROIDS_RENDERER_HOOK_RESOURCE);
      if (hook) hook(this.activeRenderer, this.world, this.visualMod);
    }
  }

  public initializeRenderer(renderer: Renderer<AsteroidsComponentRegistry, RenderContext>): void {
    if (this.isHeadless) return;
    this.activeRenderer = renderer;
    // El registro de visuals/VFX vive en presentación (hook registrado por la app).
    const hook = this.world.getResource<AsteroidsRendererHook>(ASTEROIDS_RENDERER_HOOK_RESOURCE);
    if (hook) hook(renderer, this.world, this.visualMod);
  }

  public isGameOver(): boolean {
    return this.world.getSingleton("GameState")?.isGameOver ?? false;
  }

  public getMissionSystem(): MissionSystem<AsteroidsComponentRegistry> {
    return this.missionSystem;
  }

  private cachedComboEntityId: number | undefined;
  private cachedDialogueBoxEntityId: number | undefined;

  public getGameState(): GameStateComponent {
    const state = this.world.getSingleton("GameState");
    if (!state) return INITIAL_GAME_STATE;

    let combo = 0;
    let multiplier = 1;
    let comboTimerRemaining = 0;

    if (this.cachedComboEntityId === undefined || !this.world.hasComponent(this.cachedComboEntityId, "Combo")) {
      const comboEntities = this.world.query("Combo");
      this.cachedComboEntityId = comboEntities[0];
    }

    if (this.cachedComboEntityId !== undefined) {
      const comboComp = this.world.getComponent(this.cachedComboEntityId, "Combo");
      if (comboComp) {
        combo = comboComp.combo ?? 0;
        multiplier = comboComp.multiplier ?? 1;
        comboTimerRemaining = comboComp.timerRemaining ?? 0;
      }
    }

    return {
      ...state,
      combo,
      multiplier,
      comboTimerRemaining
    } as GameStateComponent;
  }

  protected override onApplyInputFrame(input: CompactInputFrame): void {
    const nextState: InputState = {
      thrust: (input.b & 1) !== 0,
      rotateLeft: (input.b & 2) !== 0,
      rotateRight: (input.b & 4) !== 0,
      shoot: (input.b & 8) !== 0,
      hyperspace: (input.b & 16) !== 0,
      ...(input.a && typeof input.a[0] === "number" ? { rotationAmount: input.a[0] } : {})
    };
    // BUG-001: durante la re-simulación de rollback, HumanInputSystem salta su
    // merge (guard isReSimulating, contrato C2: no leer dispositivos), así que
    // delegar en setInputState dejaría el frame corregido solo en el recurso
    // LocalHumanInput y nunca llegaría al componente Input (la bala del tick
    // corregido no se respawneaba). El frame de rollback es el único escritor
    // efectivo del tick: escritura directa al componente, igual que la ruta
    // locked. La ruta de dispositivos (setInputState) no se toca.
    if (this.world.isReSimulating === true) {
      this.mutateLocalPlayerInput(this.world, nextState);
      return;
    }
    this.setInputState(nextState);
  }

  public setInputState(input: InputState | CompactInputFrame | CanonicalInputState | Record<string, unknown>): void {
    const world = this.world;
    const locked = world.getResource(LOCAL_HUMAN_INPUT_LOCKED) === true;
    const networkRole = this.networkRole;

    // Durante predicción/reconciliación de red (predictLocalPlayer) o para
    // frames de red crudos (CompactInputFrame) el input es el único escritor
    // efectivo del tick: se escribe directamente en el componente Input y
    // HumanInputSystem salta para no sobreescribirlo ni mezclar dispositivos.
    if (locked || this.isCompactInputFrame(input)) {
      this.mutateLocalPlayerInput(world, input);
      return;
    }

    // Rol local (single / client): el teclado se escribe en el recurso
    // adaptador LocalHumanInput para que HumanInputSystem lo fusione con
    // touch/gamepad y sobrescriba el Input una sola vez por tick (C0 §4.2).
    // El servidor nunca escribe input local aquí: su único escritor es el
    // puente de transporte (sessionId -> entidad).
    if (networkRole === "server") return;
    const resource = world.getResource<LocalHumanInputResource>("LocalHumanInput");
    if (!resource) return;

    const kb = resource.keyboard;
    kb.actions.clear();
    kb.axes = {};
    const inputObj = input as Record<string, unknown>;

    // Camino de ejes/array (bridge de teclado / red): las acciones del array
    // definen el conjunto; no hay borrados por campos booleanos ausentes.
    if (inputObj.axes && typeof inputObj.axes === "object") {
      if (Array.isArray(inputObj.actions)) {
        for (const act of inputObj.actions) {
          if (typeof act === "string") kb.actions.add(act);
        }
      }
      const actions = inputObj.actions as readonly CanonicalActionName[] | undefined;
      if (hasInputAction(actions, "fire")) kb.actions.add("shoot");
      if (hasInputAction(actions, "hyperspace")) kb.actions.add("hyperspace");
      if (typeof inputObj.rotationAmount === "number") kb.axes["rotate_x"] = inputObj.rotationAmount;
      const axes = inputObj.axes as Record<string, number>;
      if (typeof axes.moveX === "number") kb.axes["moveX"] = axes.moveX;
      if (typeof axes.moveY === "number") kb.axes["moveY"] = axes.moveY;
      if (typeof axes.target_angle === "number") kb.axes["target_angle"] = axes.target_angle;
    } else {
      // Camino de booleanos individuales (pantalla táctil / teclado directo).
      const add = (act: string, active: boolean) => {
        if (isCanonicalActionName(act)) {
          if (active) kb.actions.add(act); else kb.actions.delete(act);
        }
      };
      if (Array.isArray(inputObj.actions)) {
        for (const act of inputObj.actions) {
          if (typeof act === "string") kb.actions.add(act);
        }
      }
      add("thrust", inputObj.thrust === true);
      add("rotateLeft", inputObj.rotateLeft === true);
      add("rotateRight", inputObj.rotateRight === true);
      add("shoot", inputObj.shoot === true);
      add("hyperspace", inputObj.hyperspace === true);
      if (hasInputAction(inputObj.actions as readonly CanonicalActionName[], "fire")) kb.actions.add("shoot");
      if (hasInputAction(inputObj.actions as readonly CanonicalActionName[], "hyperspace")) kb.actions.add("hyperspace");
      if (typeof inputObj.rotationAmount === "number") kb.axes["rotate_x"] = inputObj.rotationAmount;
    }
  }

  private isCompactInputFrame(input: InputState | CompactInputFrame | CanonicalInputState | Record<string, unknown>): boolean {
    const obj = input as Record<string, unknown>;
    return obj !== null && typeof obj === "object" && typeof obj.b === "number";
  }

  private mutateLocalPlayerInput(world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>, input: InputState | CompactInputFrame | CanonicalInputState | Record<string, unknown>): void {
    const players = world.query("LocalPlayer", "Input");
    for (const entity of players) {
      const inputComp = world.getComponent(entity, "Input");
      if (!inputComp) continue;

      world.mutateComponent(entity, "Input", (comp) => {
        const actsSet = new Set<string>(comp.actions || []);
        const inputObj = input as Record<string, unknown>;

        if (this.isCompactInputFrame(input)) {
          const b = inputObj.b;
          const a = inputObj.a;
          if (typeof b === "number") {
            if ((b & 1) !== 0) actsSet.add("thrust"); else actsSet.delete("thrust");
            if ((b & 2) !== 0) actsSet.add("rotateLeft"); else actsSet.delete("rotateLeft");
            if ((b & 4) !== 0) actsSet.add("rotateRight"); else actsSet.delete("rotateRight");
            if ((b & 8) !== 0) actsSet.add("shoot"); else actsSet.delete("shoot");
            if ((b & 16) !== 0) actsSet.add("hyperspace"); else actsSet.delete("hyperspace");
          }
          if (Array.isArray(a) && typeof a[0] === "number") {
            comp.axes["rotate_x"] = a[0];
            comp.axes["horizontal"] = a[0];
          }
        } else {
          if (inputObj && typeof inputObj.axes === "object") {
            const axes = inputObj.axes as Record<string, number>;
            if (typeof axes.moveX === "number") {
              if (axes.moveX < 0) actsSet.add("rotateLeft"); else actsSet.delete("rotateLeft");
              if (axes.moveX > 0) actsSet.add("rotateRight"); else actsSet.delete("rotateRight");
            }
            if (typeof axes.moveY === "number") {
              if (axes.moveY < 0) actsSet.add("thrust"); else actsSet.delete("thrust");
            }
            if (Array.isArray(inputObj.actions)) {
              for (const act of inputObj.actions) {
                if (typeof act === "string") actsSet.add(act);
              }
            }
            const actions = inputObj.actions as readonly CanonicalActionName[] | undefined;
            if (hasInputAction(actions, "fire")) actsSet.add("shoot");
            if (hasInputAction(actions, "hyperspace")) actsSet.add("hyperspace");
          } else if (inputObj) {
            if (typeof inputObj.rotateLeft === "boolean") {
              if (inputObj.rotateLeft) actsSet.add("rotateLeft"); else actsSet.delete("rotateLeft");
            }
            if (typeof inputObj.rotateRight === "boolean") {
              if (inputObj.rotateRight) actsSet.add("rotateRight"); else actsSet.delete("rotateRight");
            }
            if (typeof inputObj.thrust === "boolean") {
              if (inputObj.thrust) actsSet.add("thrust"); else actsSet.delete("thrust");
            }
            if (typeof inputObj.shoot === "boolean") {
              if (inputObj.shoot) actsSet.add("shoot"); else actsSet.delete("shoot");
            }
            if (typeof inputObj.hyperspace === "boolean") {
              if (inputObj.hyperspace) actsSet.add("hyperspace"); else actsSet.delete("hyperspace");
            }

            if (typeof inputObj.rotationAmount === "number") {
              comp.axes["rotate_x"] = inputObj.rotationAmount;
              comp.axes["horizontal"] = inputObj.rotationAmount;
            }
          }
        }

        const sorted: CanonicalActionName[] = Array.from(actsSet).filter(isCanonicalActionName).sort();
        comp.actions = sorted;
      });
    }
  }

  protected override onTeardown(): void {
    this.bulletPool?.clear();
    this.particlePool?.clear();
    this.asteroidPool?.clear();
  }
}
