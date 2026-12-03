import {
  Scene,
  World,
  EventBus,
  BaseGame,
  MovementSystem,
  TTLSystem,
  JuiceSystem,
  RenderUpdateSystem,
  BoundarySystem,
  CollisionSystem2D,
  MutatorSystem,
  Mutator,
  System,
  SystemPhase,
  HierarchySystem,
  BlueprintRegistryMap
} from "@tiny-aster/core";
import { BENEFICIAL_MUTATORS } from "../../../utils/MutatorRegistry";
import { ComboSystem } from "@tiny-aster/core";
import { LootSystem, PowerUpSystem, DifficultyDirectorSystem, AchievementSystem } from "@tiny-aster/gameplay-kit";
import { SpaceInvadersComponentRegistry, SpaceInvadersEventRegistry } from "../types/SpaceInvadersTypes";
import { SpaceInvadersInputSystem } from "../systems/SpaceInvadersInputSystem";
import { SpaceInvadersFormationSystem } from "../systems/SpaceInvadersFormationSystem";
import { SpaceInvadersCollisionSystem } from "../systems/SpaceInvadersCollisionSystem";
import { SpaceInvadersGameStateSystem } from "../systems/SpaceInvadersGameStateSystem";
import { SpaceInvadersRenderSystem } from "../systems/SpaceInvadersRenderSystem";
import { ComboHUDRenderSystem } from "../systems/ComboHUDRenderSystem";
import { THEME_RESOURCE_KEY, Theme } from "@tiny-aster/core";
import type { SpaceInvadersGameplayMod, SpaceInvadersThemeModule } from "../mods";
import { InvulnerabilitySystem } from "../systems/InvulnerabilitySystem";
import { CombatSystem } from "@tiny-aster/gameplay-kit";
import { WaveTransitionSystem } from "../systems/WaveTransitionSystem";
import { SpawnDirectorSystem } from "@tiny-aster/gameplay-kit";
import { KamikazeSystem } from "../systems/KamikazeSystem";
import { BossSystem } from "../systems/BossSystem";
import { PlayerBulletPool, EnemyBulletPool, ParticlePool } from "../EntityPool";
import {
  createPlayer,
  createGameState,
  createFormationController,
  spawnInvaderWave,
  spawnShields
} from "../EntityFactory";
import { SpaceInvadersConfig } from "../types/SpaceInvadersConfigSchema";
import { GAME_CONFIG } from "../types/SpaceInvadersTypes";
import { ISpaceInvadersGame } from "../types/GameInterfaces";
import { getFormationSize } from "../utils/SpaceInvadersFormationUtils";
import { KineticFlowSystem } from "../../shared/rendering/KineticFlowSystem";

/**
 * Main gameplay scene for Space Invaders.
 */
export class SpaceInvadersGameScene extends Scene<SpaceInvadersComponentRegistry, SpaceInvadersEventRegistry> {
  private game: ISpaceInvadersGame;
  private playerBulletPool: PlayerBulletPool;
  private enemyBulletPool: EnemyBulletPool;
  private particlePool: ParticlePool;
  private config: SpaceInvadersConfig;

  constructor(
    game: ISpaceInvadersGame,
    playerBulletPool: PlayerBulletPool,
    enemyBulletPool: EnemyBulletPool,
    particlePool: ParticlePool,
    config?: SpaceInvadersConfig,
    world?: World<SpaceInvadersComponentRegistry, SpaceInvadersEventRegistry>
  ) {
    const targetWorld = world || new World<SpaceInvadersComponentRegistry, SpaceInvadersEventRegistry>();
    super(targetWorld);
    this.game = game;
    this.playerBulletPool = playerBulletPool;
    this.enemyBulletPool = enemyBulletPool;
    this.particlePool = particlePool;
    this.config = config || targetWorld.getResource<SpaceInvadersConfig>("GameConfig")!;
  }

  public onEnter(): void {
    // Inject resources into the scene world
    this.world.setResource("GameConfig", this.config);
    this.world.setResource("ScreenConfig", { width: GAME_CONFIG.worldWidth, height: GAME_CONFIG.worldHeight });

    // Generate procedural Wave Definitions
    interface WaveSpawnDef {
      blueprintId: string;
      args?: Record<string, unknown>;
      delay?: number;
    }
    interface WaveDefinition {
      id: string;
      cooldown?: number;
      isBossWave?: boolean;
      totalInvaders: number;
      spawns: WaveSpawnDef[];
    }

    const waveDefs: WaveDefinition[] = [];
    const maxLevels = 50;
    const config = this.config || GAME_CONFIG;
    const startX = config.INVADER_START_X;
    const startY = config.INVADER_START_Y;
    const spacingX = config.INVADER_SPACING_X;
    const spacingY = config.INVADER_SPACING_Y;

    for (let lvl = 1; lvl <= maxLevels; lvl++) {
      const isBoss = lvl % 5 === 0;
      if (isBoss) {
        waveDefs.push({
          id: `level_${lvl}`,
          cooldown: 2.0,
          isBossWave: true,
          totalInvaders: 0,
          spawns: [
            { blueprintId: "boss", args: { level: lvl }, delay: 0.0 }
          ]
        });
      } else {
        const { rows, cols } = getFormationSize(lvl, config);
        const totalInvaders = rows * cols;
        const offsetX = ((config.INVADER_COLS - cols) * spacingX) / 2;
        const spawns: WaveSpawnDef[] = [];
        for (let row = 0; row < rows; row++) {
          for (let col = 0; col < cols; col++) {
            spawns.push({
              blueprintId: "invader",
              args: {
                x: startX + offsetX + col * spacingX,
                y: startY + row * spacingY,
                row,
                col
              },
              delay: 0.0
            });
          }
        }
        waveDefs.push({
          id: `level_${lvl}`,
          cooldown: 2.0,
          totalInvaders,
          spawns
        });
      }
    }
    this.world.setResource("WaveDefinitions", waveDefs);

    type GameInternal = ISpaceInvadersGame & {
      eventBus?: EventBus;
      blueprints?: BlueprintRegistryMap<SpaceInvadersComponentRegistry>;
      unifiedInput?: unknown;
      _config?: {
        headless?: boolean;
        gameOptions?: {
          mutators?: (string | { id: string })[];
          activeMutators?: (string | { id: string })[];
          beneficialMutators?: string[];
        };
      };
    };
    const gameInternal = this.game as GameInternal;

    if (gameInternal.eventBus) {
      this.world.setResource("EventBus", gameInternal.eventBus);
    }
    if (gameInternal.blueprints) {
      this.world.setResource("BlueprintRegistry", gameInternal.blueprints);
    }
    if (gameInternal.unifiedInput) {
      this.world.setResource("InputSystem", gameInternal.unifiedInput);
    }

    this.world.setResource("PlayerBulletPool", this.playerBulletPool);
    this.world.setResource("EnemyBulletPool", this.enemyBulletPool);
    this.world.setResource("ParticlePool", this.particlePool);

    // 1. Systems registration
    const inputSys = new SpaceInvadersInputSystem(this.playerBulletPool);
    if (this.game.isMultiplayer) inputSys.setMultiplayerMode(true);

    // HitStopSystem is registered by SpaceInvadersGame.onRegisterSystems (headless parity).
    this.world.addSystem(inputSys, { phase: SystemPhase.Simulation, group: "simulation" });
    this.world.addSystem(new MovementSystem(), { phase: SystemPhase.Simulation, group: "simulation" });
    this.world.addSystem(new BoundarySystem(), { phase: SystemPhase.Simulation, group: "simulation" });
    this.world.addSystem(new HierarchySystem(), { phase: SystemPhase.Transform, group: "simulation" });
    this.world.addSystem(new SpaceInvadersFormationSystem(this.enemyBulletPool), { phase: SystemPhase.Simulation, group: "simulation" });
    this.world.addSystem(new InvulnerabilitySystem(), { phase: SystemPhase.Simulation, group: "simulation" });
    this.world.addSystem(new SpawnDirectorSystem(), { phase: SystemPhase.Simulation, group: "simulation" });
    this.world.addSystem(new CollisionSystem2D(), { phase: SystemPhase.Collision, group: "simulation" });
    this.world.addSystem(new CombatSystem<SpaceInvadersComponentRegistry, SpaceInvadersEventRegistry>(), { phase: SystemPhase.Collision, group: "simulation" });
    this.world.addSystem(new SpaceInvadersCollisionSystem(this.particlePool), { phase: SystemPhase.GameRules, group: "simulation" });
    this.world.addSystem(new KamikazeSystem(), { phase: SystemPhase.Simulation, group: "simulation" });
    this.world.addSystem(new BossSystem(), { phase: SystemPhase.Simulation, group: "simulation" });
    this.world.addSystem(new ComboSystem(), { phase: SystemPhase.Simulation, group: "simulation" });
    this.world.addSystem(new LootSystem(), { phase: SystemPhase.GameRules, group: "simulation" });
    this.world.addSystem(new PowerUpSystem(), { phase: SystemPhase.Simulation, group: "simulation" });
    this.world.addSystem(new TTLSystem(), { phase: SystemPhase.Simulation, group: "simulation" });
    this.world.addSystem(new SpaceInvadersGameStateSystem(this.game), { phase: SystemPhase.GameRules, group: "simulation" });
    this.world.addSystem(new DifficultyDirectorSystem(), { phase: SystemPhase.GameRules, group: "simulation" });
    this.world.addSystem(new AchievementSystem(), { phase: SystemPhase.Simulation, group: "simulation" });
    this.world.addSystem(new KineticFlowSystem(), { phase: SystemPhase.Presentation, priority: 50, group: "simulation" });

    const mutators = gameInternal._config?.gameOptions?.mutators || gameInternal._config?.gameOptions?.activeMutators || [];
    this.world.addSystem(new MutatorSystem(mutators as unknown as Mutator<SpaceInvadersComponentRegistry>[]), { phase: SystemPhase.Simulation, group: "simulation" });

    // New WaveTransitionSystem
    this.world.addSystem(new WaveTransitionSystem(), { phase: SystemPhase.Simulation, group: "transition" });

    // Visual / Presentation Systems
    this.world.addSystem(new JuiceSystem(), { phase: SystemPhase.Presentation, group: "presentation" });
    this.world.addSystem(new RenderUpdateSystem(), { phase: SystemPhase.Presentation, group: "presentation" }); // No trails
    this.world.addSystem(new SpaceInvadersRenderSystem(), { phase: SystemPhase.Presentation, group: "presentation" });
    this.world.addSystem(new ComboHUDRenderSystem(), { phase: SystemPhase.Presentation, group: "presentation" });

    // Mod-specific systems are registered by SpaceInvadersGame.onRegisterSystems (single owner).
    // Read the already-resolved GameplayMod resource instead of re-resolving from Theme.
    const gameplayMod = this.world.getResource<SpaceInvadersGameplayMod>("GameplayMod");
    gameplayMod?.registerSystems?.(this.world);

    // Theme-specific presentation systems (visual-only, don't affect gameplay determinism).
    const themeModule = this.world.getResource<SpaceInvadersThemeModule>("SpaceInvadersThemeModule");
    themeModule?.registerPresentationSystems?.(this.world);

    // 2. Initial entities
    if (this.game.isMultiplayer) return; // Wait for server state

    // Apply beneficial mutators if any are active before creating entities so they can set resources (e.g. HasComboHeadStart)
    const activeMutators = gameInternal._config?.gameOptions?.mutators || gameInternal._config?.gameOptions?.activeMutators || [];
    const beneficial = gameInternal._config?.gameOptions?.beneficialMutators || [];

    const beneficialSet = new Set<string>();
    for (const m of activeMutators) {
      const id = typeof m === "string" ? m : m?.id;
      if (id && BENEFICIAL_MUTATORS[id]) {
        beneficialSet.add(id);
      }
    }
    for (const bId of beneficial) {
      if (typeof bId === "string" && BENEFICIAL_MUTATORS[bId]) {
        beneficialSet.add(bId);
      }
    }

    for (const bId of beneficialSet) {
      BENEFICIAL_MUTATORS[bId].apply(this.world);
    }

    const isHeadless = gameInternal._config?.headless === true;
    this.world.setResource("IsHeadless", isHeadless);

    createGameState(this.world);
    createPlayer(this.world, GAME_CONFIG.worldWidth / 2, GAME_CONFIG.worldHeight - 50);
    createFormationController(this.world);
    spawnShields(this.world);
  }

  public override onExit(world: World): void {
    this.playerBulletPool.clear();
    this.enemyBulletPool.clear();
    this.particlePool.clear();

    world.deleteResource("PlayerBulletPool");
    world.deleteResource("EnemyBulletPool");
    world.deleteResource("ParticlePool");
  }
}
