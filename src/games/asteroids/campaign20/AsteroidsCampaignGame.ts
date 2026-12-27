import {
  BaseGame,
  BoundarySystem,
  CollisionSystem2D,
  ComboSystem,
  HierarchySystem,
  JuiceSystem,
  PhysicsIntegrateSystem,
  ScreenShakeSystem,
  SystemPhase,
  TTLSystem,
  TouchInputState,
  TrailSystem,
  type BaseGameConfig,
  type CompactInputFrame,
  type Renderer,
} from '@arcadekernel/core';
import { registerAsteroidsCampaignVisuals } from './rendering/AsteroidsCanvasVisuals';
import type { SkCanvas } from '@shopify/react-native-skia';
import rawConfig from './config/asteroids.json';
import {
  AsteroidsConfigSchema,
  type AsteroidsConfig,
  type AsteroidsLevelConfig,
} from './types/config';
import type { AsteroidsComponentRegistry, AsteroidsPlayMode } from './types/components';
import type { AsteroidsEvents } from './types/events';
import type { AsteroidsInputMap, AsteroidsStateSnapshot } from './types/state';
import {
  createCameraEntity,
  createGameStateEntity,
  createPlayerEntity,
  spawnInitialScenario,
} from './EntityFactory';
import { AsteroidsInputSystem } from './systems/AsteroidsInputSystem';
import { AsteroidsEnvironmentSystem } from './systems/AsteroidsEnvironmentSystem';
import { AsteroidsShipSystem } from './systems/AsteroidsShipSystem';
import { AsteroidsEnemySystem } from './systems/AsteroidsEnemySystem';
import { AsteroidsSaucerSystem } from './systems/AsteroidsSaucerSystem';
import { AsteroidsInteractableSystem } from './systems/AsteroidsInteractableSystem';
import { AsteroidsCollisionSystem } from './systems/AsteroidsCollisionSystem';
import { AsteroidsRulesSystem } from './systems/AsteroidsRulesSystem';

export interface AsteroidsCampaignGameOptions
  extends BaseGameConfig<AsteroidsComponentRegistry, AsteroidsEvents, AsteroidsInputMap> {
  configOverride?: Partial<AsteroidsConfig>;
  initialScenario?: number;
  playMode?: AsteroidsPlayMode;
}

const INPUT_BITS = {
  LEFT: 1 << 0,
  RIGHT: 1 << 1,
  THRUST: 1 << 2,
  BRAKE: 1 << 3,
  FIRE: 1 << 4,
  SHIELD: 1 << 5,
  HYPERSPACE: 1 << 6,
} as const;

/**
 * Portable 20-scenario combinatorial Asteroids implementation built on ArcadeKernel ECS.
 *
 * Portability contract:
 * - Imports strictly from `@arcadekernel/core`, `@arcadekernel/gameplay-kit`, and `@arcadekernel/renderer-canvas`.
 * - No DOM, React, `localStorage`, `AudioContext`, `Math.random`, or `Date.now` inside simulation code.
 * - Fixed logical arena (`800x540`) is published through `GameConfig`; `ScreenConfig` tracks the host render surface.
 *
 * Engine notes (see `/ENGINE_FEEDBACK.md`):
 * - Uses `PhysicsIntegrateSystem` (replaces deprecated `MovementSystem`).
 * - Registers `HierarchySystem` in `SystemPhase.Transform` so `worldX/worldY/worldRotation` stay synced
 *   for both `CollisionSystem2D` and `CanvasRenderer`.
 * - Re-registers `AsteroidsConfig`, `GameConfig`, and `TouchInputState` in `onRegisterSystems()`
 *   because `BaseGame.restart()` creates a fresh `World`.
 * - `CanvasRenderer` exclusively publishes the live `ScreenConfig` and `ViewportSnapshot`.
 */
export class AsteroidsCampaignGame extends BaseGame<
  AsteroidsStateSnapshot,
  AsteroidsInputMap,
  AsteroidsComponentRegistry,
  AsteroidsEvents
> {
  public readonly gameConfig: AsteroidsConfig;
  public readonly touchInput: TouchInputState;
  private currentScenario: number;
  private playMode: AsteroidsPlayMode;

  /**
   * Publishes the fixed arena independently from the host render surface.
   * CanvasRenderer updates ScreenConfig to the measured fieldRect; render-plan
   * dimensions must continue to describe the 800x540 logical game world.
   */
  private syncGameConfigResource(): void {
    const { width, height } = this.gameConfig.arena;
    this.world.setResource('GameConfig', {
      ...this.gameConfig,
      worldWidth: width,
      worldHeight: height,
      viewportWidth: width,
      viewportHeight: height,
      aspectRatioPolicy: 'contain' as const,
    });
  }

  constructor(options: AsteroidsCampaignGameOptions = {}) {
    super({
      ...options,
      gameId: options.gameId ?? 'asteroids-campaign20',
    });

    const parsed = AsteroidsConfigSchema.parse({
      ...rawConfig,
      ...(options.configOverride ?? {}),
    });
    this.gameConfig = parsed;
    this.touchInput = new TouchInputState();
    this.currentScenario = Math.max(
      1,
      Math.min(parsed.waves.levels.length, Math.trunc(options.initialScenario ?? 1)),
    );
    this.playMode = options.playMode ?? 'campaign';

    this.world.setResource('AsteroidsConfig', this.gameConfig);
    this.world.setResource('TouchInputState', this.touchInput);
    this.syncGameConfigResource();
  }

  protected override async onRegisterSystems(): Promise<void> {
    this.world.setResource('AsteroidsConfig', this.gameConfig);
    this.world.setResource('TouchInputState', this.touchInput);
    this.syncGameConfigResource();

    // Input phase
    this.world.addSystem(new AsteroidsInputSystem(), {
      phase: SystemPhase.Input,
      priority: 10,
    });

    // Simulation phase
    this.world.addSystem(new AsteroidsEnvironmentSystem(), {
      phase: SystemPhase.Simulation,
      priority: 14,
    });
    this.world.addSystem(new AsteroidsShipSystem(), {
      phase: SystemPhase.Simulation,
      priority: 10,
    });
    this.world.addSystem(new AsteroidsEnemySystem(), {
      phase: SystemPhase.Simulation,
      priority: 9,
    });
    this.world.addSystem(new AsteroidsSaucerSystem(), {
      phase: SystemPhase.Simulation,
      priority: 8,
    });
    this.world.addSystem(new AsteroidsInteractableSystem(), {
      phase: SystemPhase.Simulation,
      priority: 7,
    });
    this.world.addSystem(new PhysicsIntegrateSystem(), {
      phase: SystemPhase.Simulation,
      priority: 0,
    });
    this.world.addSystem(new BoundarySystem(), {
      phase: SystemPhase.Simulation,
      priority: -10,
    });
    this.world.addSystem(new TTLSystem(), {
      phase: SystemPhase.Simulation,
      priority: -20,
    });
    this.world.addSystem(new ComboSystem(), {
      phase: SystemPhase.Simulation,
      priority: -30,
    });
    this.world.addSystem(new JuiceSystem(), {
      phase: SystemPhase.Simulation,
      priority: -40,
    });

    // Transform phase (syncs worldX/worldY/worldRotation for rendering and CollisionSystem2D)
    this.world.addSystem(new HierarchySystem(), {
      phase: SystemPhase.Transform,
      priority: 0,
    });

    // Collision phase
    this.world.addSystem(new CollisionSystem2D(), {
      phase: SystemPhase.Collision,
      priority: 10,
    });

    // Game rules phase
    this.world.addSystem(new AsteroidsCollisionSystem(), {
      phase: SystemPhase.GameRules,
      priority: 10,
    });
    this.world.addSystem(new AsteroidsRulesSystem(), {
      phase: SystemPhase.GameRules,
      priority: 0,
    });

    // Presentation phase
    this.world.addSystem(new ScreenShakeSystem(), {
      phase: SystemPhase.Presentation,
      priority: 0,
    });
    this.world.addSystem(new TrailSystem(), {
      phase: SystemPhase.Presentation,
      priority: -5,
    });
  }

  protected override async onInitializeEntities(): Promise<void> {
    createCameraEntity(this.world, this.gameConfig);
    createGameStateEntity(this.world, this.gameConfig, this.currentScenario, this.playMode);
    createPlayerEntity(this.world, this.gameConfig);
    spawnInitialScenario(this.world, this.gameConfig, this.getSeed(), this.currentScenario);
  }

  protected override onApplyInputFrame(input: CompactInputFrame): void {
    const bits = input.b ?? 0;
    this.touchInput.setButton('left', (bits & INPUT_BITS.LEFT) !== 0);
    this.touchInput.setButton('right', (bits & INPUT_BITS.RIGHT) !== 0);
    this.touchInput.setButton('thrust', (bits & INPUT_BITS.THRUST) !== 0);
    this.touchInput.setButton('brake', (bits & INPUT_BITS.BRAKE) !== 0);
    this.touchInput.setButton('fire', (bits & INPUT_BITS.FIRE) !== 0);
    this.touchInput.setButton('shield', (bits & INPUT_BITS.SHIELD) !== 0);
    this.touchInput.setButton('hyperspace', (bits & INPUT_BITS.HYPERSPACE) !== 0);
  }

  /**
   * Registers Canvas2D or native React Native Skia drawers for the 20-scenario campaign.
   * Skia visuals are loaded lazily inside the `skia` branch so Canvas/headless tests
   * never pull native Skia modules.
   */
  public initializeRenderer(
    renderer:
      | Renderer<AsteroidsComponentRegistry, CanvasRenderingContext2D>
      | Renderer<AsteroidsComponentRegistry, SkCanvas>,
  ): void {
    if (renderer.type === 'canvas') {
      registerAsteroidsCampaignVisuals(
        renderer as Renderer<AsteroidsComponentRegistry, CanvasRenderingContext2D>,
      );
    } else if (renderer.type === 'skia') {
      const { registerAsteroidsCampaignSkiaVisuals } = require('./rendering/AsteroidsSkiaVisuals') as typeof import('./rendering/AsteroidsSkiaVisuals');
      registerAsteroidsCampaignSkiaVisuals(
        renderer as Renderer<AsteroidsComponentRegistry, SkCanvas>,
      );
    }
  }

  public override update(dt: number): void {
    const clampedDt = Math.min(Math.max(dt, 0), 0.05);
    this.runDeterministicStep(clampedDt);
  }

  protected override onTeardown(): void {
    this.touchInput.reset();
  }

  public async selectScenario(level: number, mode?: AsteroidsPlayMode): Promise<void> {
    this.currentScenario = Math.max(
      1,
      Math.min(this.gameConfig.waves.levels.length, Math.trunc(level)),
    );
    if (mode) this.playMode = mode;
    await this.restart(this.getSeed());
  }

  public setPlayMode(mode: AsteroidsPlayMode): void {
    this.playMode = mode;
    const states = this.world.query('AsteroidsGameState');
    if (states.length > 0) {
      const gs = this.world.getMutableComponent(states[0], 'AsteroidsGameState');
      if (gs) gs.mode = mode;
    }
  }

  public getScenarios(): readonly AsteroidsLevelConfig[] {
    return this.gameConfig.waves.levels;
  }

  public override getGameState(): AsteroidsStateSnapshot {
    const states = this.world.query('AsteroidsGameState');
    const gs = states.length > 0 ? this.world.getComponent(states[0], 'AsteroidsGameState') : undefined;
    const combo = states.length > 0 ? this.world.getComponent(states[0], 'Combo') : undefined;
    const players = this.world.query('AsteroidsPlayer');
    const player = players.length > 0 ? this.world.getComponent(players[0], 'AsteroidsPlayer') : undefined;
    const asteroidsRemaining = this.world.query('AsteroidsAsteroid').length;
    const enemiesRemaining = this.world
      .query('AsteroidsEnemy')
      .filter((e) => this.world.getComponent(e, 'AsteroidsEnemy')?.kind !== 'leviathan_body').length;
    const interactablesRemaining = this.world.query('AsteroidsInteractable').length;

    const phase = gs?.phase ?? 'playing';
    return {
      phase,
      mode: gs?.mode ?? this.playMode,
      score: gs?.score ?? 0,
      bestScore: gs?.bestScore ?? 0,
      lives: gs?.lives ?? 0,
      maxLives: gs?.maxLives ?? this.gameConfig.player.startingLives,
      level: gs?.level ?? this.currentScenario,
      maxLevels: gs?.maxLevels ?? this.gameConfig.waves.levels.length,
      levelName: gs?.levelName ?? '',
      levelSubtitle: gs?.levelSubtitle ?? '',
      family: gs?.family ?? 'space',
      biome: gs?.biome ?? 'deep-indigo',
      objectiveKind: gs?.objectiveKind ?? 'destroy_all',
      objectiveLabel: gs?.objectiveLabel ?? 'Despejar sector',
      objectiveProgress: gs?.objectiveProgress ?? 0,
      objectiveTarget: gs?.objectiveTarget ?? 1,
      survivalRemaining: gs?.survivalRemaining ?? 0,
      combo: combo?.combo ?? 0,
      multiplier: combo?.multiplier ?? 1,
      shieldEnergy: player?.shieldEnergy ?? 0,
      shieldMax: player?.shieldMax ?? this.gameConfig.player.shieldMax,
      shieldActive: player?.shieldActive ?? false,
      hyperspaceCooldown: player?.hyperspaceCooldown ?? 0,
      asteroidsRemaining,
      enemiesRemaining,
      interactablesRemaining,
      asteroidsDestroyed: gs?.asteroidsDestroyed ?? 0,
      saucersDestroyed: gs?.saucersDestroyed ?? 0,
      enemiesDestroyed: gs?.enemiesDestroyed ?? 0,
      shardsCollected: gs?.shardsCollected ?? 0,
      lastStars: gs?.lastStars ?? 0,
      solarPhase: gs?.solarPhase ?? 'calm',
      elapsedTime: gs?.elapsedTime ?? 0,
      tick: this.world.tick,
      entityCount: this.world.entities.length,
      isVictory: phase === 'victory',
      isGameOver: phase === 'gameover',
    };
  }

  public override isGameOver(): boolean {
    const state = this.getGameState();
    return state.isGameOver || state.isVictory;
  }

  public getTouchInput(): TouchInputState {
    return this.touchInput;
  }
}

export const ASTEROIDS_CAMPAIGN_CONFIG: AsteroidsConfig = AsteroidsConfigSchema.parse(rawConfig);
export const ASTEROIDS_CAMPAIGN_SCENARIOS: readonly AsteroidsLevelConfig[] =
  ASTEROIDS_CAMPAIGN_CONFIG.waves.levels;

export { INPUT_BITS as ASTEROIDS_INPUT_BITS };
