import { Scene, World, System, SystemPhase, PhysicsIntegrateSystem, BoundarySystem, TTLSystem, CollisionSystem2D, Camera2DSystem, RenderUpdateSystem, JuiceSystem, SpatialPartitioningSystem, HierarchySystem, ComboSystem } from "@arcadekernel/core";
import { CombatSystem } from "@arcadekernel/gameplay-kit";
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
import { ShmupBossSystem } from "../systems/ShmupBossSystem";
import { ShmupSpawnSystem } from "../systems/ShmupSpawnSystem";
import { ShmupGrazeSystem } from "../systems/ShmupGrazeSystem";
import { ScoringSystem } from "../systems/ScoringSystem";
import { ShmupOptionSystem } from "../systems/ShmupOptionSystem";
import { grantLives, DEFAULT_PLAYER_MAX_LIVES, DEFAULT_PLAYER_START_LIVES } from "../player/powerMath";
import { ShmupBombSystem } from "../systems/ShmupBombSystem";
import { RESOLVED_INPUT_FRAME_RESOURCE } from "../input/arbitration";
import { ShmupParticleFadeSystem } from "../systems/ShmupParticleFadeSystem";
import { ShmupJuicePresentationSystem } from "../systems/ShmupJuicePresentationSystem";
import { ShmupWaveAnnouncementSystem } from "../systems/ShmupWaveAnnouncementSystem";
import { StageRuntimeSystem } from "../systems/StageRuntimeSystem";
import { StageWaveDirectorSystem } from "../systems/StageWaveDirectorSystem";
import { ShmupPowerPickupSystem } from "../systems/ShmupPowerPickupSystem";
import { ShmupBulletBudgetSystem } from "../systems/ShmupBulletBudgetSystem";
import { SHMUP_BULLET_BUDGET_RESOURCE, createShmupBulletBudget } from "../bullets/ShmupBulletBudget";
import { SHMUP_BOSS_RESULT_RESOURCE, SHMUP_STAGE_CONFIG_RESOURCE, parseShmupStageConfig, type ShmupStageConfig } from "../types/ShmupStageSchema";
import { SHMUP_WAVES_RESOURCE, parseShmupStage1WavesConfig, type ShmupStage1WavesConfig } from "../types/ShmupWavesSchema";
import stage1Raw from "../config/stage-1.json";
import stage1WavesRaw from "../config/stage1-waves.json";
import { createPlayer, createPlayerOptions, createEnemy } from "../EntityFactory";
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
    // ADR-011 §2 (ST-094A): active bullet budget (512 enemy / 128 player by
    // default, caps read from config). The pools themselves are prewarmed at
    // construction (onInit, never on the first tick) with initialSize = cap and
    // maxSize = idle cap — see EntityPool.ts. The counters on this resource are
    // DERIVED: ShmupBulletBudgetSystem reconciles them from entity queries once
    // per tick, so the resource is deliberately NOT registered as a snapshot
    // resource and a stale counter never survives more than one tick.
    this.world.setResource(
      SHMUP_BULLET_BUDGET_RESOURCE,
      createShmupBulletBudget(this.config.ENEMY_BULLET_CAP, this.config.PLAYER_BULLET_CAP)
    );

    // Slice mode runs the authored stage flow instead of the endless spawner.
    // The stage definition is validated here so a malformed schema fails fast
    // at load; `gameOptions.stageConfig` may override the bundled Stage 1.
    const sliceMode = this.gameOptions?.sliceMode === true;
    const stageConfig: ShmupStageConfig | undefined = sliceMode
      ? parseShmupStageConfig(this.gameOptions?.stageConfig ?? stage1Raw)
      : undefined;
    if (stageConfig) {
      this.world.setResource(SHMUP_STAGE_CONFIG_RESOURCE, stageConfig);
      // Stage 1 waves (ST-093A) are validated here too so a malformed wave
      // table — including an authored carrier sum outside 36-40 — fails fast
      // at load; `gameOptions.wavesConfig` may override the bundled table.
      const wavesConfig: ShmupStage1WavesConfig = parseShmupStage1WavesConfig(
        this.gameOptions?.wavesConfig ?? stage1WavesRaw
      );
      this.world.setResource(SHMUP_WAVES_RESOURCE, wavesConfig);
      // The boss outcome drives authoritative stage state, so it must rewind
      // with snapshots/rollback (ADR-001): an unregistered resource would
      // survive a restore and instantly re-clear a restored BOSS section,
      // diverging from the component timeline undetectably by hash.
      if (!this.world.isSnapshotResourceRegistered(SHMUP_BOSS_RESULT_RESOURCE)) {
        this.world.registerSnapshotResource(SHMUP_BOSS_RESULT_RESOURCE);
      }
    }

    // ADR-012 / ST-098A: the resolved input frame is the `prev` input for
    // `ShmupInputSystem` arbitration. Register it as a snapshot resource so it
    // survives snapshot restore during ghost playback, keeping `prev.bomb`
    // edge detection bit-identical across the restore boundary.
    if (!this.world.isSnapshotResourceRegistered(RESOLVED_INPUT_FRAME_RESOURCE)) {
      this.world.registerSnapshotResource(RESOLVED_INPUT_FRAME_RESOURCE);
    }

    const practiceMode = this.gameOptions?.practiceMode as "arcade" | "training" | undefined;
    const isTraining = practiceMode === "training";
    const isArcade = practiceMode === "arcade";

    const state = this.world.createEntity();
    this.world.addComponent(state, {
      type: "ShmupGameState",
      score: 0,
      wave: 1,
      lives: isTraining
        ? Number.MAX_SAFE_INTEGER
        : grantLives(
            0,
            this.config.PLAYER_START_LIVES ?? DEFAULT_PLAYER_START_LIVES,
            this.config.PLAYER_MAX_LIVES ?? DEFAULT_PLAYER_MAX_LIVES
          ),
      scrollDistance: 0,
      isGameOver: false,
      spawnTimer: 0,
      grazeCount: 0,
      bombsRemaining: isTraining
        ? Number.MAX_SAFE_INTEGER
        : this.config.BOMB_STOCK_INITIAL ?? 3,
      practiceMode,
      ghostEligible: isArcade ? true : isTraining ? false : undefined,
      rankingEligible: isArcade ? true : isTraining ? false : undefined,
      ...(stageConfig
        ? {
            stageId: stageConfig.stageId,
            stageSection: "A" as const,
            stageTick: 0,
            sectionTick: 0,
            stageResult: null,
            midBossSeen: false,
            midBossResolved: false,
            stageSeed: this.world.gameplayRandom.getSeed(),
            spawnId: 0
          }
        : {})
    });
    const player = createPlayer(this.world, this.config.WORLD_WIDTH / 2, this.config.WORLD_HEIGHT - 100);
    createPlayerOptions(this.world, player, this.config.WORLD_WIDTH / 2, this.config.WORLD_HEIGHT - 100);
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

    // ADR-011 §2 (ST-094A): reconcile the bullet-budget counters in the Input
    // phase BEFORE any spawn system, in both slice and endless mode. Priority 100
    // puts it ahead of every default-priority Input system (incl. ShmupInputSystem).
    this.world.addSystem(new ShmupBulletBudgetSystem(), { phase: SystemPhase.Input, priority: 100 });
    this.world.addSystem(new ShmupInputSystem(), { phase: SystemPhase.Input });
    this.world.addSystem(new ShmupBombSystem(), { phase: SystemPhase.Input });
    this.world.addSystem(new PhysicsIntegrateSystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new ShmupOptionSystem(), { phase: SystemPhase.Simulation });
    this.world.addSystem(new EnemyPathSystem(), { phase: SystemPhase.Simulation });
    // Slice mode replaces the endless spawner with the authored stage runtime;
    // endless (prototype menu) behavior is unchanged when the flag is absent.
    if (!sliceMode) {
      this.world.addSystem(new ShmupSpawnSystem(), { phase: SystemPhase.Simulation });
    } else {
      // Slice mode spawns exclusively from the authored Stage 1 wave table
      // (ST-093A); endless (prototype menu) behavior is unchanged.
      this.world.addSystem(new StageWaveDirectorSystem(), { phase: SystemPhase.Simulation });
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
    // ScoringSystem owns all score mutation (graze, kills, bonuses, extends).
    // Priority -1 runs after ShmupGrazeSystem so same-tick grazeCount is observed.
    this.world.addSystem(new ScoringSystem(), { phase: SystemPhase.GameRules, priority: -1 });
    this.world.addSystem(new ShmupCollisionSystem(), { phase: SystemPhase.GameRules });
    // Stage transitions resolve after combat/collision so a mid-boss death in
    // this tick is observed by the gate below.
    if (sliceMode) {
      // Carrier pickups resolve after enemy-death drops (ShmupCollisionSystem)
      // and before stage transitions observe the same tick's outcome.
      this.world.addSystem(new ShmupPowerPickupSystem(), { phase: SystemPhase.GameRules });
      this.world.addSystem(new StageRuntimeSystem(), { phase: SystemPhase.GameRules });
      // Boss phase machine: tick timers, timeouts, capture/timeout results.
      // Priority -1 runs after ShmupBossPhaseSystem (priority 0) so HP-driven
      // phase transitions are observed before tick bookkeeping.
      this.world.addSystem(new ShmupBossSystem(), {
        phase: SystemPhase.Simulation,
        priority: -1,
      });
    }
    this.world.addSystem(new ShmupParticleFadeSystem(), { phase: SystemPhase.Presentation });
    this.world.addSystem(new ShmupWaveAnnouncementSystem(), { phase: SystemPhase.Presentation });
    this.world.addSystem(new ShmupJuicePresentationSystem(), { phase: SystemPhase.Presentation });
    this.world.addSystem(new Camera2DSystem(), { phase: SystemPhase.Presentation });
    this.world.addSystem(new JuiceSystem(), { phase: SystemPhase.Presentation });
    this.world.addSystem(new RenderUpdateSystem(), { phase: SystemPhase.Presentation });
  }
}
