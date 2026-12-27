import {
  BaseGame,
  GameDefinition,
  World,
  SystemPhase,
  System,
  BlueprintDefinition,
  Component,
  CoreComponentRegistry,
  EventRegistry,
  ConfigService,
  WebAudioPlayer,
  TTLSystem,
  Renderer,
  RenderContext,
  registerEnemyStateMachines,
  AnimationSystem,
  RunState,
  SegmentTemplate,
  SegmentGenerator,
  LevelPlan,
  BoxShape,
  ShapeType,
  HealthComponent,
  Theme,
  resolveThemeColorStrict,
  EntityBuilder,
  preloadSharedAudioManifest,
  SHARED_AUDIO_MANIFEST,
  LOCOMOTION_PROFILE_PRESETS
} from "@arcadekernel/core";
import { setupPlatformerMovementComponents, registerPlatformerTilemapBlueprint, createMainCamera2D, syncLevelWorldDimensions, registerCollectibleTriggerBlueprint, registerPowerUpTriggerBlueprint } from "../shared/componentBuilders";
import { PlatformerInputSystem } from "./systems/PlatformerInputSystem";
import { resolveAndApplyMutators } from "../../config/MutatorConfig";
import { PlatformerGoalSystem, LevelGoalComponent } from "./systems/PlatformerGoalSystem";
import { PlatformerStompSystem } from "./systems/PlatformerStompSystem";
import { PlatformerDamageSystem } from "./systems/PlatformerDamageSystem";
import { PlatformerDashSystem } from "./systems/PlatformerDashSystem";
import { PlatformerWallJumpSystem } from "./systems/PlatformerWallJumpSystem";
import {
  OnboardingSegmentSystem,
  OnboardingSegmentBounds,
  SEGMENT_INPUT_GATES,
  buildOnboardingSegmentBounds
} from "./systems/OnboardingSegmentSystem";
import { OnboardingHintSystem, OnboardingActiveHint } from "./systems/OnboardingHintSystem";
import { PowerUpSystem, PowerUpRegistry, PowerUpComponent, ArcadeEntityBuilder, registerPlatformerEnemyBlueprints, registerPlatformerEnvironmentBlueprints, mutatePlatformerInputState, registerCommonPlatformerSystems } from "@arcadekernel/gameplay-kit";
import { drawPlatformerPlayer, drawPlatformerGoal, drawPlatformerTilemap } from "./rendering/PlatformerCanvasVisuals";
import { drawMemoryFragment, drawCheckpointNode, drawSentinel, drawHopper, drawCharger } from "../shared/rendering/PlatformerSharedVisuals";
import { createThemeFromGameAccents } from "../../theme/gameAccents";
import locomotionCampaignData from "./levels/locomotion-campaign.json";
import {
  PlatformerLevelEntry,
  PlatformerLevelSet,
  resolvePlatformerLevelSequence
} from "./levels/LevelCatalog";
import { PlatformerConfigSchema, PlatformerConfig as PlatformerConfigType, DEFAULT_PLATFORMER_CONFIG } from "./types/PlatformerConfigSchema";
import { PlatformerArcadeGame, loadPlatformerArcadeConfig, DEFAULT_PLATFORMER_TILE_DEFINITIONS } from "../shared/PlatformerArcadeGame";
import * as SharedVFX from "../shared/rendering/SharedVFX";
import { JuiceOrchestrator } from "../shared/rendering/JuiceOrchestrator";
import { registerSharedJuiceSystems } from "../shared/rendering/registerSharedJuiceSystems";

export interface PlatformerConfig {
  seed?: number;
  gameOptions?: Record<string, unknown>;
  theme?: Theme;
  levelData?: { templates: SegmentTemplate[]; grammar: string[] };
}

export interface PlatformerInput {
  moveLeft: boolean;
  moveRight: boolean;
  jump: boolean;
  dash?: boolean;
  slide?: boolean;
  brake?: boolean;
  [key: string]: unknown;
}

export interface PlatformerOnboardingHudState {
  active: boolean;
  segmentIndex: number;
  totalSegments: number;
  segmentId: string;
  mechanicLabel: string;
  progress: number;
  allowedInputs: readonly string[];
  activeHint: OnboardingActiveHint | null;
  skipAllowed: boolean;
}

export interface PlatformerGameState extends Component {
  type: "PlatformerGameState";
  score: number;
  lives: number;
  attempts: number;
  level: number;
  totalLevels: number;
  isGameOver: boolean;
  isVictory: boolean;
  onboarding?: PlatformerOnboardingHudState;
}

export interface PlatformerBlueprintMap extends Record<string, BlueprintDefinition<CoreComponentRegistry, EventRegistry, unknown>> {
  player: BlueprintDefinition<CoreComponentRegistry, EventRegistry, { x: number; y: number }>;
  tilemap: BlueprintDefinition<CoreComponentRegistry, EventRegistry, { data: number[][]; tileDefinitions: Record<number, unknown> }>;
}

export const PLATFORMER_CONFIG = DEFAULT_PLATFORMER_CONFIG;

export interface PlatformerComponentRegistry extends CoreComponentRegistry {
  PowerUp: PowerUpComponent;
}

export class PlatformerGame extends PlatformerArcadeGame<PlatformerGameState, PlatformerInput, PlatformerComponentRegistry, EventRegistry, PlatformerBlueprintMap, PlatformerConfigType> {
  public readonly gameId = "platformer";
  private gameOver = false;
  private victory = false;
  private levelPlan!: LevelPlan;
  private levelSequence: PlatformerLevelEntry[] = [];
  private currentLevelIndex = 0;
  private bankedScore = 0;
  private pendingNextLevelIndex: number | null = null;

  constructor(config: PlatformerConfig = {}) {
    super({
      pauseKey: "KeyP",
      restartKey: "KeyR",
      gameOptions: config.gameOptions,
      seed: config.seed,
      theme: config.theme ?? createThemeFromGameAccents("platformer"),
      audio: new WebAudioPlayer()
    });
    this.levelSequence = resolvePlatformerLevelSequence(
      config.gameOptions?.levelSet as PlatformerLevelSet | undefined,
      config.levelData,
      config.gameOptions?.includeOnboarding === true
    );
    this.initPlatformerConfig<PlatformerConfigType>(
      PlatformerConfigSchema,
      config.gameOptions,
      config.levelData ?? (config.gameOptions?.levelSet === "locomotion" ? locomotionCampaignData : undefined)
    );
    if (this.config.ONBOARDING_ENABLED === false && this.levelSequence[0]?.id === "onboarding" && this.levelSequence.length > 1) {
      this.levelSequence = this.levelSequence.slice(1);
    }
  }

  protected override async onRegisterSystems(): Promise<void> {
    this.config = this.setupArcadeGameConfig(this.baseConfig, resolveAndApplyMutators);
    await super.onRegisterSystems();

    // Register PowerUp effects
    const powerUpRegistry = new PowerUpRegistry({
      double_jump: {
        apply(world: World<CoreComponentRegistry>, player: number) {
          if (world.hasComponent(player, "PlatformerJumper")) {
            world.mutateComponent(player, "PlatformerJumper", (j: unknown) => {
              const jumper = j as { maxJumps: number; jumpsRemaining: number };
              jumper.maxJumps = 2;
              jumper.jumpsRemaining = 2;
            });
          }
        }
      },
      dash_unlock: {
        apply(world: World<CoreComponentRegistry>, player: number) {
          world.commands.addComponent(player, {
            type: "DashUnlocked",
            unlocked: true,
            dashSpeed: 500,
            cooldown: 0,
            cooldownMax: 0.8,
            dashTimeRemaining: 0
          } as unknown as Component);
        }
      },
      wall_jump_unlock: {
        apply(world: World<CoreComponentRegistry>, player: number) {
          world.commands.addComponent(player, {
            type: "WallJumpUnlocked",
            unlocked: true
          } as unknown as Component);
        }
      }
    });
    this.world.setResource("PowerUpEffects", powerUpRegistry);

    // Event bus listeners
    const eventBus = this.getEventBus();
    if (eventBus) {
      const pickupJuice = new JuiceOrchestrator(this.world);
      eventBus.on("platformer:stage_cleared", () => {
        const isOnboarding = this.levelSequence[this.currentLevelIndex]?.id === "onboarding";
        if (isOnboarding) {
          const players = this.world.query("OnboardingState");
          for (let i = 0; i < players.length; i++) {
            const state = this.world.getMutableComponent(players[i], "OnboardingState");
            if (state) {
              state.onboardingComplete = true;
            }
          }
          if (!this.world.isReSimulating) {
            this.audio.playSFX("onboarding_fanfare");
          }
          eventBus.emit("onboarding:completed", {
            level: this.currentLevelIndex + 1
          });
        } else if (!this.world.isReSimulating) {
          this.audio.playSFX("score");
        }
        if (this.currentLevelIndex + 1 < this.levelSequence.length) {
          this.pendingNextLevelIndex = this.currentLevelIndex + 1;
        }
      });
      eventBus.on("level:completed", () => {
        if (this.gameOver) return;
        this.gameOver = true;
        this.victory = true;
        eventBus.emit("game:over", {
          state: this.getGameState(),
          completed: true,
          isVictory: true,
          level: this.currentLevelIndex + 1
        });
      });
      eventBus.on("PlaySFX", (event: unknown) => {
        const sfx = event as { name?: string } | undefined;
        if (sfx && sfx.name) {
          this.audio.playSFX(sfx.name);
        }
      });
      eventBus.on("CollectiblePickedUp", (event: unknown) => {
        this.audio.playSFX("score");
        if (this.world.isReSimulating) return;
        const payload = event as { playerEntity?: number } | undefined;
        if (payload?.playerEntity === undefined) return;
        const transform = this.world.getComponent(payload.playerEntity, "Transform");
        if (!transform) return;
        pickupJuice.spawn("pixelfx_pickup", {
          x: transform.x,
          y: transform.y - 8,
          scale: 0.85,
          tint: "#f2c14e",
          ttl: 0.38
        });
      });
      eventBus.on("locomotion:slide_started", (event) => {
        pickupJuice.triggerEvent("platformer", "player:slide", {
          x: event.x,
          y: event.y,
          rotation: Math.atan2(event.velocityY, event.velocityX)
        });
      });
      eventBus.on("locomotion:platform_reversed", (event) => {
        pickupJuice.triggerEvent("platformer", "platform:reversed", {
          x: event.x,
          y: event.y,
          rotation: Math.atan2(event.velocityY, event.velocityX)
        });
      });
      eventBus.on("PlayerDied", () => {
        if (!this.world.isReSimulating) {
          this.audio.playSFX("game_over");
        }
        const runState = this.world.getResource<RunState>("RunState");
        if (runState && runState.lives <= 0 && !this.gameOver) {
          this.gameOver = true;
          this.victory = false;
          this.world.setResource("IsPaused", true);
          eventBus.emit("game:over", {
            state: this.getGameState(),
            completed: false,
            isVictory: false,
            level: this.currentLevelIndex + 1
          });
        }
      });
    }

    // Register state machines
    registerEnemyStateMachines(this.world);

    registerCollectibleTriggerBlueprint(this.blueprints, {
      id: "collectible_fragment",
      kind: "fragment",
      value: 10,
      size: 16,
      halfSize: 10,
      shape: "fragment",
      persistent: false,
      collectOnce: false
    });
    registerCollectibleTriggerBlueprint(this.blueprints, {
      id: "collectible_coin",
      kind: "coin",
      value: 20,
      size: 16,
      halfSize: 10,
      shape: "fragment",
      persistent: false,
      collectOnce: false
    });

    registerPlatformerEnvironmentBlueprints(this.blueprints);
    registerPlatformerEnemyBlueprints(this.blueprints);

    registerPowerUpTriggerBlueprint(this.blueprints, "powerup_double_jump", "double_jump");
    registerPowerUpTriggerBlueprint(this.blueprints, "powerup_dash", "dash_unlock");

    this.blueprints.register("locomotion_ceiling", {
      spawn: (world, entity, args: { x: number; y: number; width: number; height: number }) => {
        ArcadeEntityBuilder.fromEntity(world, entity)
          .withTransform({ x: args.x, y: args.y })
          .withCollider2D({
            shape: { type: "aabb", halfWidth: args.width / 2, halfHeight: args.height / 2 },
            layer: 2
          })
          .withRender({ shape: "box", size: args.width, color: "#64748b", order: 1 });
        world.addComponent(entity, { type: "Tag", tags: ["LocomotionCeiling"] });
      }
    });

    this.blueprints.register("goal", {
      spawn: (world, entity, args: { x: number; y: number }) => {
        ArcadeEntityBuilder.fromEntity(world, entity)
          .withTransform({ x: args.x, y: args.y })
          .withCollider2D({
            shape: { type: "aabb", halfWidth: 16, halfHeight: 24 },
            isTrigger: true
          })
          .withCollisionEvents()
          .withRender({ shape: "goal", size: 32, order: 1 });

        world.addComponent(entity, { type: "LevelGoal", reached: false } as LevelGoalComponent);
      }
    });

    this.blueprints.register("player", {
      spawn: (world, entity, args: { x: number; y: number }) => {
        const theme = world.getResource<Theme>("Theme");
        const assetKey = theme?.spriteMap["player"] ?? "player_sprite";
        const tint = resolveThemeColorStrict(world, "player");

        EntityBuilder.fromEntity(world, entity)
          .withTransform({ x: args.x, y: args.y })
          .withVelocity()
          .withCollider({ shape: { type: ShapeType.Box, width: 20, height: 30 } as BoxShape })
          .withRender({ shape: "player", size: 24, color: tint, order: 2 });

        world.addComponent(entity, { type: "Health", current: 3, max: 3 } as HealthComponent);
        world.addComponent(entity, { type: "StompState", combo: 0, bonusScore: 0 });
        world.addComponent(entity, { type: "Tag", tags: ["TileCollider", "Player"] });
        world.addComponent(entity, { type: "Sprite", assetKey, anchor: { x: 0.5, y: 0.5 } });
        const config = world.getResource<PlatformerConfigType>("GameConfig") || DEFAULT_PLATFORMER_CONFIG;

        setupPlatformerMovementComponents(world, entity, config);
        // Platformer opts into the momentum-oriented profile used by the locomotion campaign.
        const locomotionProfile = world.getMutableComponent(entity, "LocomotionProfile") as {
          ground: Record<string, number>;
          air: Record<string, number>;
          momentum: Record<string, number>;
          slide?: Record<string, number>;
        } | undefined;
        if (locomotionProfile) {
          const momentumProfile = LOCOMOTION_PROFILE_PRESETS.momentum;
          locomotionProfile.ground = {
            ...momentumProfile.ground,
            maxSpeed: config.PLAYER_SPEED,
            acceleration: config.PLAYER_ACCEL,
            deceleration: config.PLAYER_DECEL,
            brakingAcceleration: 1800,
            turnAcceleration: 1400
          };
          locomotionProfile.air = {
            ...momentumProfile.air,
            maxSpeed: config.PLAYER_SPEED,
            acceleration: config.PLAYER_AIR_ACCEL,
            deceleration: config.PLAYER_AIR_DECEL,
            turnAcceleration: 300,
            steeringMultiplier: 0.55
          };
          locomotionProfile.momentum = { ...momentumProfile.momentum };
          locomotionProfile.slide = momentumProfile.slide ? { ...momentumProfile.slide } : undefined;
        }
        // PlatformCarrySystem consumes Collider2D; keep the legacy Collider as a compatibility contract.
        ArcadeEntityBuilder.fromEntity(world, entity).withCollider2D({
          shape: { type: "aabb", halfWidth: 10, halfHeight: 15 },
          layer: 1,
          mask: 0xffff
        });
        world.addComponent(entity, {
          type: "PlatformerInput",
          moveDir: 0,
          jumpPressed: false,
          jumpHeld: false,
          jumpReleased: false,
          dash: false,
          slideHeld: false
        } as { type: string; [key: string]: unknown });
        world.addComponent(entity, {
          type: "DashUnlocked",
          unlocked: true,
          dashSpeed: 500,
          cooldown: 0,
          cooldownMax: 0.8,
          dashTimeRemaining: 0
        } as { type: string; [key: string]: unknown });
        world.addComponent(entity, { type: "WallJumpUnlocked", unlocked: true } as { type: string; [key: string]: unknown });
        world.addComponent(entity, {
          type: "PlatformerJumper",
          coyoteTimer: 0,
          jumpBufferTimer: 0,
          coyoteTimeMax: 0.15,
          jumpBufferMax: 0.1,
          maxJumps: 2,
          jumpsRemaining: 2
        } as { type: string; [key: string]: unknown });
        world.addComponent(entity, {
          type: "Animator",
          isPlaying: true,
          current: "idle",
          elapsed: 0,
          frame: 0,
          animations: {
            idle: { name: "idle", frameRate: 4, loop: true, frames: [0, 1] },
            run: { name: "run", frameRate: 8, loop: true, frames: [2, 3, 4, 5] },
            jump: { name: "jump", frameRate: 6, loop: false, frames: [6] },
            fall: { name: "fall", frameRate: 6, loop: false, frames: [7] }
          }
        } as { type: string; [key: string]: unknown });
      }
    });

    registerPlatformerTilemapBlueprint(this.blueprints, DEFAULT_PLATFORMER_CONFIG);

    // Add Input Systems
    this.world.addSystem(new PlatformerInputSystem(), { phase: SystemPhase.Input });
    this.world.addSystem(new PlatformerDashSystem(), { phase: SystemPhase.Input });

    // Register HitStopSystem so "enemy:stomp" juice hit-stop expires deterministically
    registerSharedJuiceSystems(this.world, { hitStop: true, kineticFlow: false });

    // Register common platformer systems
    registerCommonPlatformerSystems(this.world, { includeMovingPlatforms: true });

    // Game-specific simulation systems
    this.world.addSystem(new PlatformerWallJumpSystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new PlatformerStompSystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new PlatformerDamageSystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new OnboardingSegmentSystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new OnboardingHintSystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new TTLSystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new PlatformerGoalSystem(), { phase: SystemPhase.Simulation });

    // Game-specific collision systems
    this.world.addSystem(new PowerUpSystem<PlatformerComponentRegistry>(), { phase: SystemPhase.Collision });

    // Game-specific presentation systems
    this.world.addSystem(new AnimationSystem(), { phase: SystemPhase.Presentation });

  }

  public initializeRenderer(renderer: Renderer<CoreComponentRegistry, RenderContext>): void {
    SharedVFX.registerSharedVFX(renderer);
    renderer.registerShape("tilemap", drawPlatformerTilemap);
    renderer.registerShape("player", drawPlatformerPlayer);
    renderer.registerShape("goal", drawPlatformerGoal);
    renderer.registerShape("fragment", drawMemoryFragment);
    renderer.registerShape("node", drawCheckpointNode);
    renderer.registerShape("sentinel", drawSentinel);
    renderer.registerShape("hopper", drawHopper);
    renderer.registerShape("charger", drawCharger);
  }

  protected override async onInitializeEntities(): Promise<void> {
    this.gameOver = false;
    this.victory = false;
    this.bankedScore = 0;
    this.currentLevelIndex = 0;
    this.pendingNextLevelIndex = null;
    this.loadLevelAtIndex(0);
  }

  private loadLevelAtIndex(index: number): void {
    const tileDefinitions = DEFAULT_PLATFORMER_TILE_DEFINITIONS;
    let carriedBonusScore = 0;

    if (index > 0) {
      const players = this.world.query("PlatformerInput", "StompState");
      for (let i = 0; i < players.length; i++) {
        const stompState = this.world.getComponent(players[i], "StompState");
        if (stompState && stompState.bonusScore > 0) {
          carriedBonusScore = Math.min(Number.MAX_SAFE_INTEGER, carriedBonusScore + stompState.bonusScore);
        }
      }

      const runState = this.world.getResource<RunState>("RunState");
      if (runState) {
        this.bankedScore += runState.collectedTemporalIds.length * 10;
        runState.collectedTemporalIds = [];
        runState.activeCheckpoint = null;
      }

      const existingEntities = [...this.world.getAllEntities()];
      for (let i = 0; i < existingEntities.length; i++) {
        this.world.commands.removeEntity(existingEntities[i]);
      }
      this.world.flush();
    }

    const safeIndex = Math.max(0, Math.min(index, this.levelSequence.length - 1));
    this.currentLevelIndex = safeIndex;
    this.world.setResource("CurrentLevel", safeIndex + 1);
    this.world.setResource("TotalLevels", this.levelSequence.length);

    const levelData = this.levelSequence[safeIndex].data;
    const templates = levelData.templates as SegmentTemplate[];
    const grammar = levelData.grammar as string[];
    const baseSeed = this.getSeed() || 41873;
    const levelSeed = safeIndex === 0 ? baseSeed : baseSeed + safeIndex * 9973;
    this.levelPlan = SegmentGenerator.generatePlan(templates, grammar, levelSeed);

    syncLevelWorldDimensions(this.world, this.levelPlan, DEFAULT_PLATFORMER_CONFIG);

    const config = this.world.getResource<PlatformerConfigType>("GameConfig") || DEFAULT_PLATFORMER_CONFIG;
    const isOnboardingLevel = this.levelSequence[safeIndex]?.id === "onboarding";
    const onboardingSegments = isOnboardingLevel
      ? buildOnboardingSegmentBounds(this.levelPlan, config.TILE_SIZE)
      : [];
    const firstSeg = onboardingSegments[0];
    const startPoint = firstSeg ? { x: firstSeg.spawnX, y: firstSeg.spawnY } : { x: 100, y: 350 };

    this.world.setResource("PlayerStartPoint", startPoint);
    SegmentGenerator.instantiatePlan(this.world, this.levelPlan, config.TILE_SIZE, tileDefinitions);
    this.world.flush();

    // Spawn player
    const playerEntity = this.world.createEntity();
    this.blueprints.get("player")?.spawn(this.world, playerEntity, startPoint);
    if (carriedBonusScore > 0) {
      const stompState = this.world.getMutableComponent(playerEntity, "StompState");
      if (stompState) {
        stompState.combo = 0;
        stompState.bonusScore = carriedBonusScore;
      }
    }

    if (isOnboardingLevel && firstSeg) {
      const runState = this.world.getResource<RunState>("RunState");
      this.world.setResource("OnboardingMode", true);
      this.world.setResource("OnboardingInfiniteLives", config.ONBOARDING_LIVES_INFINITE);
      this.world.setResource("OnboardingSegments", onboardingSegments);
      this.world.setResource("OnboardingSegmentProgress", 0);
      this.world.setResource("OnboardingActiveHint", null);
      this.world.setResource(
        "OnboardingAllowedInputs",
        SEGMENT_INPUT_GATES[firstSeg.id] ?? SEGMENT_INPUT_GATES.first_steps
      );
      this.world.setResource("OnboardingRespawnPoint", { x: firstSeg.spawnX, y: firstSeg.spawnY });
      this.world.addComponent(playerEntity, {
        type: "OnboardingState",
        currentSegment: firstSeg.id,
        currentSegmentIndex: 0,
        mechanicsLearned: [],
        hintsShown: {},
        hintLastShownTime: {},
        stuckTimer: 0,
        lastProgressX: startPoint.x,
        segmentStartTime: runState?.elapsedTime ?? 0,
        segmentAttempts: 0,
        onboardingComplete: false
      });
    } else {
      this.world.setResource("OnboardingMode", false);
      this.world.deleteResource("OnboardingSegments");
      this.world.deleteResource("OnboardingAllowedInputs");
      this.world.deleteResource("OnboardingRespawnPoint");
      this.world.setResource("OnboardingActiveHint", null);
    }

    // Spawn Main Follow Camera
    createMainCamera2D(this.world, playerEntity, {
      lookAheadX: 90,
      lookAheadMaxSpeed: 200,
      smoothingX: 9,
      smoothingY: 3.5,
      verticalDeadzone: 45
    });

    this.world.flush();
  }

  protected override async onPreloadAssets(): Promise<void> {
    if (this.audio) {
      await preloadSharedAudioManifest(this.audio);
    }
  }

  public override update(dt: number): void {
    if (this.gameOver) return;

    const runState = this.world.getResource<RunState>("RunState");
    if (runState) {
      runState.elapsedTime += dt;
    }

    this.world.update(dt);

    if (this.pendingNextLevelIndex !== null && !this.gameOver) {
      const nextIndex = this.pendingNextLevelIndex;
      this.pendingNextLevelIndex = null;
      this.loadLevelAtIndex(nextIndex);
    }
  }

  public override setInputState(input: Partial<PlatformerInput>): void {
    mutatePlatformerInputState(this.getWorld(), input);
  }

  /**
   * Skips active onboarding immediately, unlocks all inputs, and loads Level 1.
   */
  public skipOnboarding(): void {
    if (this.levelSequence[this.currentLevelIndex]?.id !== "onboarding") return;

    const players = this.world.query("OnboardingState");
    for (let i = 0; i < players.length; i++) {
      const state = this.world.getMutableComponent(players[i], "OnboardingState");
      if (state) {
        state.onboardingComplete = true;
      }
    }

    const eventBus = this.getEventBus();
    if (eventBus) {
      eventBus.emit("onboarding:skipped", {
        fromLevel: this.currentLevelIndex + 1
      });
    }

    const nextIndex = this.currentLevelIndex + 1;
    if (nextIndex < this.levelSequence.length) {
      this.pendingNextLevelIndex = null;
      this.loadLevelAtIndex(nextIndex);
    } else {
      this.world.setResource("OnboardingMode", false);
      this.world.deleteResource("OnboardingAllowedInputs");
      this.world.setResource("OnboardingActiveHint", null);
    }
  }

  public getGameState(): PlatformerGameState {
    const runState = this.world.getResource<RunState>("RunState");
    const currentTemporalScore = runState ? runState.collectedTemporalIds.length * 10 : 0;
    const permanentScore = runState ? runState.collectedPermanentIds.length * 100 : 0;
    let stompBonusScore = 0;
    const players = this.world.query("PlatformerInput", "StompState");
    for (let i = 0; i < players.length; i++) {
      const stompState = this.world.getComponent(players[i], "StompState");
      if (stompState) {
        stompBonusScore = Math.min(Number.MAX_SAFE_INTEGER, stompBonusScore + stompState.bonusScore);
      }
    }
    const score = Math.min(
      Number.MAX_SAFE_INTEGER,
      this.bankedScore + currentTemporalScore + permanentScore + stompBonusScore
    );
    const lives = runState ? runState.lives : 3;
    const attempts = runState ? runState.attempt : 1;

    let onboarding: PlatformerOnboardingHudState | undefined;
    if (this.world.getResource("OnboardingMode") === true) {
      const segments = this.world.getResource<OnboardingSegmentBounds[]>("OnboardingSegments") ?? [];
      const onbPlayers = this.world.query("OnboardingState");
      const onbState = onbPlayers.length > 0 ? this.world.getComponent(onbPlayers[0], "OnboardingState") : undefined;
      if (onbState && !onbState.onboardingComplete && segments.length > 0) {
        const seg = segments[onbState.currentSegmentIndex] ?? segments[0];
        const allowedInputs =
          this.world.getResource<readonly string[]>("OnboardingAllowedInputs") ??
          SEGMENT_INPUT_GATES[seg.id] ??
          [];
        onboarding = {
          active: true,
          segmentIndex: onbState.currentSegmentIndex,
          totalSegments: segments.length,
          segmentId: seg.id,
          mechanicLabel: seg.label,
          progress: this.world.getResource<number>("OnboardingSegmentProgress") ?? 0,
          allowedInputs,
          activeHint: this.world.getResource<OnboardingActiveHint | null>("OnboardingActiveHint") ?? null,
          skipAllowed: this.config.ONBOARDING_SKIP_ALLOWED
        };
      }
    }

    return {
      type: "PlatformerGameState",
      score,
      lives,
      attempts,
      level: this.currentLevelIndex + 1,
      totalLevels: this.levelSequence.length,
      isGameOver: this.gameOver,
      isVictory: this.victory,
      onboarding
    };
  }

  public isGameOver(): boolean {
    return this.gameOver;
  }
}

export const PlatformerDefinition: GameDefinition = {
  name: "platformer",
  createSimulation: (seed: number) => {
    const game = new PlatformerGame({ gameOptions: { seed } });
    return game;
  },
  inputSchema: {
    actions: ["moveLeft", "moveRight", "jump", "dash", "slide", "brake"]
  },
  assets: {
    sprites: [],
    sounds: SHARED_AUDIO_MANIFEST
  }
};
