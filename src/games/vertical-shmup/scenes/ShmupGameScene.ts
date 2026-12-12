import { Scene, World, System, SystemPhase, MovementSystem, BoundarySystem, TTLSystem, CollisionSystem2D, Camera2DSystem, RenderUpdateSystem, JuiceSystem, SpatialPartitioningSystem, HierarchySystem, ComboSystem } from "@tiny-aster/core";
import { CombatSystem } from "@tiny-aster/gameplay-kit";
import { ShmupComponentRegistry, ShmupEventRegistry } from "../types/ShmupTypes";
import { ShmupConfig } from "../types/ShmupConfigSchema";
import {
  PlayerBulletPool,
  EnemyBulletPool,
  ParticlePool,
  SHMUP_PLAYER_BULLET_POOL_ID,
  SHMUP_ENEMY_BULLET_POOL_ID,
  SHMUP_PARTICLE_POOL_ID
} from "../EntityPool";
import { ShmupInputSystem } from "../systems/ShmupInputSystem";
import { ScrollSystem } from "../systems/ScrollSystem";
import { EnemyPathSystem } from "../systems/EnemyPathSystem";
import { ShmupCollisionSystem } from "../systems/ShmupCollisionSystem";
import { ShmupSingleHitGuardSystem } from "../systems/ShmupSingleHitGuardSystem";
import { ShmupBulletPatternSystem } from "../systems/BulletPatternSystem";
import { ShmupBossPhaseSystem } from "../systems/ShmupBossPhaseSystem";
import { ShmupSpawnSystem } from "../systems/ShmupSpawnSystem";
import { ShmupGrazeSystem } from "../systems/ShmupGrazeSystem";
import { ShmupBombSystem } from "../systems/ShmupBombSystem";
import { ShmupParticleFadeSystem } from "../systems/ShmupParticleFadeSystem";
import { ShmupJuicePresentationSystem } from "../systems/ShmupJuicePresentationSystem";
import { ShmupWaveAnnouncementSystem } from "../systems/ShmupWaveAnnouncementSystem";
import { StageRuntimeSystem } from "../systems/StageRuntimeSystem";
import { SHMUP_STAGE_CONFIG_RESOURCE, parseShmupStageConfig, type ShmupStageConfig } from "../types/ShmupStageSchema";
import stage1Raw from "../config/stage-1.json";
import { createPlayer, createEnemy } from "../EntityFactory";
import { selectShmupEnemyArchetype } from "../EnemyArchetypes";
import { createMainCamera2D } from "../../shared/componentBuilders";
import { runWithUnlockedRandomAndMutators } from "../../shared/configHelper";
import { registerSharedJuiceSystems } from "../../shared/rendering/registerSharedJuiceSystems";

export class ShmupGameScene extends Scene<ShmupComponentRegistry, ShmupEventRegistry> {
  constructor(
    private readonly config: ShmupConfig,
    private readonly playerPool: PlayerBulletPool,
    private readonly enemyPool: EnemyBulletPool,
    world: World<ShmupComponentRegistry, ShmupEventRegistry>,
    private readonly gameOptions?: Record<string, unknown>,
    private readonly particlePool: ParticlePool = new ParticlePool()
  ) { super(world); }

  public onEnter(): void {
    this.world.setResource("GameConfig", {
      ...this.config,
      worldWidth: this.config.WORLD_WIDTH,
      worldHeight: this.config.WORLD_HEIGHT,
      viewportWidth: this.config.WORLD_WIDTH,
      viewportHeight: this.config.WORLD_HEIGHT
    });
    this.world.setResource(
      "ShmupVisualTheme",
      this.gameOptions?.visualTheme === "aerial-fantasy" ? "aerial-fantasy" : "sumi-e"
    );
    this.world.setResource(SHMUP_PLAYER_BULLET_POOL_ID, this.playerPool);
    this.world.setResource(SHMUP_ENEMY_BULLET_POOL_ID, this.enemyPool);
    this.world.setResource(SHMUP_PARTICLE_POOL_ID, this.particlePool);

    // Slice mode runs the authored stage flow instead of the endless spawner.
    // The stage definition is validated here so a malformed schema fails fast
    // at load; `gameOptions.stageConfig` may override the bundled Stage 1.
    const sliceMode = this.gameOptions?.sliceMode === true;
    const stageConfig: ShmupStageConfig | undefined = sliceMode
      ? parseShmupStageConfig(this.gameOptions?.stageConfig ?? stage1Raw)
      : undefined;
    if (stageConfig) {
      this.world.setResource(SHMUP_STAGE_CONFIG_RESOURCE, stageConfig);
    }

    const state = this.world.createEntity();
    this.world.addComponent(state, {
      type: "ShmupGameState",
      score: 0,
      wave: 1,
      lives: 3,
      scrollDistance: 0,
      isGameOver: false,
      spawnTimer: 0,
      grazeCount: 0,
      bombsRemaining: this.config.BOMB_STOCK_INITIAL ?? 3,
      ...(stageConfig
        ? {
            stageId: stageConfig.stageId,
            stageSection: "A" as const,
            stageTick: 0,
            sectionTick: 0,
            stageResult: null,
            midBossSeen: false,
            midBossResolved: false
          }
        : {})
    });
    const player = createPlayer(this.world, this.config.WORLD_WIDTH / 2, this.config.WORLD_HEIGHT - 100);
    this.world.setResource("ScreenConfig", { width: this.config.WORLD_WIDTH, height: this.config.WORLD_HEIGHT });

    const cam = createMainCamera2D(this.world, player, { smoothingX: 0, smoothingY: 0 });
    this.world.mutateComponent(cam, "Camera2D", c => {
      c.x = 0;
      c.y = 0;
      c.targetX = 0;
      c.targetY = 0;
      c.followEntity = undefined;
    });

    this.registerSystems(sliceMode);

    runWithUnlockedRandomAndMutators(this.world, this.gameOptions, () => {
      const rng = this.world.gameplayRandom;
      for (let i = 0; i < 6; i += 1) {
        createEnemy(this.world, 55 + rng.next() * (this.config.WORLD_WIDTH - 110), 80 + i * 45, i % 3 === 0 ? "sine" : "straight", 1, selectShmupEnemyArchetype(1, i));
      }
    });
  }

  private registerSystems(sliceMode: boolean): void {
    // Authoritative Juice hit-stop registration at game boot (headless parity).
    registerSharedJuiceSystems(this.world, { kineticFlow: false });

    this.world.addSystem(new ShmupInputSystem(), { phase: SystemPhase.Input });
    this.world.addSystem(new ShmupBombSystem(), { phase: SystemPhase.Input });
    this.world.addSystem(new MovementSystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new EnemyPathSystem(), { phase: SystemPhase.Simulation });
    // Slice mode replaces the endless spawner with the authored stage runtime;
    // endless (prototype menu) behavior is unchanged when the flag is absent.
    if (!sliceMode) {
      this.world.addSystem(new ShmupSpawnSystem(), { phase: SystemPhase.Simulation });
    }
    this.world.addSystem(new ScrollSystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new BoundarySystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new TTLSystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new ComboSystem() as System<ShmupComponentRegistry>, { phase: SystemPhase.Simulation });
    this.world.addSystem(new HierarchySystem() as System<ShmupComponentRegistry>, { phase: SystemPhase.Transform });
    this.world.addSystem(new SpatialPartitioningSystem(), { phase: SystemPhase.Collision });
    this.world.addSystem(new CollisionSystem2D(), { phase: SystemPhase.Collision });
    this.world.addSystem(new ShmupSingleHitGuardSystem(), { phase: SystemPhase.Collision });
    this.world.addSystem(new CombatSystem<ShmupComponentRegistry, ShmupEventRegistry>(), { phase: SystemPhase.Collision });
    // Resolve boss phase before the pattern system fires this tick's volley.
    this.world.addSystem(new ShmupBossPhaseSystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new ShmupBulletPatternSystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new ShmupGrazeSystem(), { phase: SystemPhase.GameRules });
    this.world.addSystem(new ShmupCollisionSystem(), { phase: SystemPhase.GameRules });
    // Stage transitions resolve after combat/collision so a mid-boss death in
    // this tick is observed by the gate below.
    if (sliceMode) {
      this.world.addSystem(new StageRuntimeSystem(), { phase: SystemPhase.GameRules });
    }
    this.world.addSystem(new ShmupParticleFadeSystem(), { phase: SystemPhase.Presentation });
    this.world.addSystem(new ShmupWaveAnnouncementSystem(), { phase: SystemPhase.Presentation });
    this.world.addSystem(new ShmupJuicePresentationSystem(), { phase: SystemPhase.Presentation });
    this.world.addSystem(new Camera2DSystem(), { phase: SystemPhase.Presentation });
    this.world.addSystem(new JuiceSystem(), { phase: SystemPhase.Presentation });
    this.world.addSystem(new RenderUpdateSystem(), { phase: SystemPhase.Presentation });
  }
}
