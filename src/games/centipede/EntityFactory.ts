import { World, ShapeType, CircleShape, BoxShape, VelocityComponent, RenderComponent, ColliderComponent, Component, createTransformComponent } from "@tiny-aster/core";
import { CollisionLayers } from "@tiny-aster/gameplay-kit";
import { CentipedeConfig, DEFAULT_CENTIPEDE_CONFIG } from "./types/CentipedeConfigSchema";
import { CentipedeComponentRegistry, CentipedeEventRegistry, CentipedeStateComponent } from "./types/CentipedeTypes";
import { gridToWorldCenter, hashCellSeed, cellKey } from "./utils/CentipedeHelpers";
import { resolveWaveComposition, resolveLooseHeadDelayFrames } from "./utils/CentipedeArcadeRules";

type CentipedeWorld = World<CentipedeComponentRegistry, CentipedeEventRegistry>;

function spawnEntity(world: CentipedeWorld): number {
  if (world.isUpdating) {
    const id = world.reserveEntityId();
    world.commands.createEntity(id);
    return id;
  }
  return world.createEntity();
}

function attachComponent<T extends Component>(
  world: CentipedeWorld,
  entity: number,
  component: T
): void {
  if (world.isUpdating) {
    world.commands.addComponent(entity, component as Component);
  } else {
    world.addComponent(entity, component as Component);
  }
}

function createCollisionEventsComponent() {
  return {
    type: "CollisionEvents" as const,
    collisions: [],
    activeTriggers: [],
    triggersEntered: [],
    triggersExited: [],
  };
}

function createBoxCollider(
  width: number,
  height: number,
  layer: number,
  mask: number
): ColliderComponent {
  return {
    type: "Collider",
    shape: { type: ShapeType.Box, width, height } as BoxShape,
    layer,
    mask,
    enabled: true,
    isTrigger: false,
  };
}

function createDefaultRender(shape: string, size: number, color: string, order: number): RenderComponent {
  return {
    type: "Render",
    shape,
    size,
    color,
    order,
    visible: true,
    opacity: 1,
    rotation: 0,
    angularVelocity: 0,
    hitFlashFrames: 0,
  };
}

export class CentipedeEntityFactory {
  public static createPlayer(world: CentipedeWorld): void {
    const config = world.getResource<CentipedeConfig>("GameConfig") || DEFAULT_CENTIPEDE_CONFIG;
    const playerRow = config.GRID_ROWS - 2;
    const playerCol = Math.floor(config.GRID_COLS / 2);
    const pos = gridToWorldCenter(config, playerRow, playerCol);

    const entity = spawnEntity(world);

    const velocity: VelocityComponent = {
      type: "Velocity",
      vx: 0,
      vy: 0,
      angularVelocity: 0,
    };

    const render: RenderComponent = {
      type: "Render",
      shape: "shooter",
      size: config.CELL_SIZE,
      color: "player",
      order: 10,
      visible: true,
      opacity: 1,
      rotation: 0,
      angularVelocity: 0,
      hitFlashFrames: 0,
    };

    const collider: ColliderComponent = {
      type: "Collider",
      shape: { type: ShapeType.Box, width: config.CELL_SIZE * 0.8, height: config.CELL_SIZE * 0.8 } as BoxShape,
      layer: CollisionLayers.PLAYER,
      mask: CollisionLayers.ENEMY,
      enabled: true,
      isTrigger: false,
    };

    attachComponent(world, entity, createTransformComponent(pos.x, pos.y));
    attachComponent(world, entity, velocity);
    attachComponent(world, entity, render);
    attachComponent(world, entity, collider);
    attachComponent(world, entity, createCollisionEventsComponent());

    attachComponent(world, entity, {
      type: "Shooter",
      fireCooldownMs: 0,
    });
    attachComponent(world, entity, {
      type: "GridPos",
      row: playerRow,
      col: playerCol,
    });
    attachComponent(world, entity, { type: "Tag", tags: ["Player", "Shooter"] });
  }

  public static createDart(world: CentipedeWorld, x: number, y: number): void {
    const config = world.getResource<CentipedeConfig>("GameConfig") || DEFAULT_CENTIPEDE_CONFIG;
    const entity = spawnEntity(world);

    const velocity: VelocityComponent = {
      type: "Velocity",
      vx: 0,
      vy: -config.DART_SPEED,
      angularVelocity: 0,
    };

    const render: RenderComponent = {
      type: "Render",
      shape: "dart",
      size: config.CELL_SIZE * 0.3,
      color: "playerAccent",
      order: 12,
      visible: true,
      opacity: 1,
      rotation: 0,
      angularVelocity: 0,
      hitFlashFrames: 0,
    };

    const collider: ColliderComponent = {
      type: "Collider",
      shape: { type: ShapeType.Box, width: 3, height: 8 } as BoxShape,
      layer: CollisionLayers.PROJECTILE,
      mask: CollisionLayers.ENEMY,
      enabled: true,
      isTrigger: false,
    };

    attachComponent(world, entity, createTransformComponent(x, y));
    attachComponent(world, entity, velocity);
    attachComponent(world, entity, render);
    attachComponent(world, entity, collider);
    attachComponent(world, entity, createCollisionEventsComponent());

    attachComponent(world, entity, { type: "Dart" });
    attachComponent(world, entity, { type: "Tag", tags: ["Dart"] });
  }

  public static createMushroom(world: CentipedeWorld, row: number, col: number, isPoisoned = false, hp = 4, growProgress = 0.0): void {
    const config = world.getResource<CentipedeConfig>("GameConfig") || DEFAULT_CENTIPEDE_CONFIG;
    const pos = gridToWorldCenter(config, row, col);

    const seed = world.getResource<number>("RandomSeed") ?? 12345;
    const cellHash = hashCellSeed(row, col, seed);

    const entity = spawnEntity(world);

    const render = createDefaultRender("mushroom", config.CELL_SIZE, isPoisoned ? "toxin" : "mushroomA", 2);
    const collider = createBoxCollider(config.CELL_SIZE, config.CELL_SIZE, CollisionLayers.ENEMY, CollisionLayers.PROJECTILE | CollisionLayers.PLAYER);

    attachComponent(world, entity, createTransformComponent(pos.x, pos.y));
    attachComponent(world, entity, render);
    attachComponent(world, entity, collider);
    attachComponent(world, entity, createCollisionEventsComponent());

    attachComponent(world, entity, {
      type: "Mushroom",
      hp,
      maxHp: config.MUSHROOM_HP,
      isPoisoned,
      row,
      col,
      hashSeed: cellHash,
    });
    attachComponent(world, entity, {
      type: "MushroomVisual",
      growProgress,
      flashTimerMs: 0,
    });
    attachComponent(world, entity, {
      type: "GridPos",
      row,
      col,
    });
    attachComponent(world, entity, { type: "Tag", tags: ["Mushroom"] });
  }

  public static createCentipedeSegment(
    world: CentipedeWorld,
    chainId: string,
    segmentIndex: number,
    totalInChain: number,
    isHead: boolean,
    row: number,
    col: number,
    dirX: 1 | -1 = 1,
    dirY: 1 | -1 = 1,
    speedCps: number = (world.getResource<CentipedeConfig>("GameConfig") || DEFAULT_CENTIPEDE_CONFIG).CENTIPEDE_SPEED_FAST
  ) {
    const config = world.getResource<CentipedeConfig>("GameConfig") || DEFAULT_CENTIPEDE_CONFIG;
    const pos = gridToWorldCenter(config, row, col);

    const entity = spawnEntity(world);

    const velocity: VelocityComponent = {
      type: "Velocity",
      vx: 0,
      vy: 0,
      angularVelocity: 0,
    };

    const render: RenderComponent = {
      type: "Render",
      shape: isHead ? "centipede_head" : "centipede_body",
      size: config.CELL_SIZE,
      color: isHead ? "centipedeHead" : "centipedeBody",
      order: 5,
      visible: true,
      opacity: 1,
      rotation: 0,
      angularVelocity: 0,
      hitFlashFrames: 0,
    };

    const collider: ColliderComponent = {
      type: "Collider",
      shape: { type: ShapeType.Circle, radius: config.CELL_SIZE * 0.45 } as CircleShape,
      layer: CollisionLayers.ENEMY,
      mask: CollisionLayers.PROJECTILE | CollisionLayers.PLAYER,
      enabled: true,
      isTrigger: false,
    };

    attachComponent(world, entity, createTransformComponent(pos.x, pos.y));
    attachComponent(world, entity, velocity);
    attachComponent(world, entity, render);
    attachComponent(world, entity, collider);
    attachComponent(world, entity, createCollisionEventsComponent());

    attachComponent(world, entity, {
      type: "CentipedeSegment",
      chainId,
      segmentIndex,
      totalInChain,
      isHead,
      dirX,
      dirY,
      targetRow: row,
      targetCol: col,
      moveProgress: 1.0,
      isDiving: false,
      speedCps,
    });
    attachComponent(world, entity, {
      type: "GridPos",
      row,
      col,
    });
    attachComponent(world, entity, {
      type: "SegmentVisual",
      visualX: pos.x,
      visualY: pos.y,
      vx: 0,
      vy: 0,
      popTimerMs: 0,
      angle: dirX >= 0 ? 0 : Math.PI,
    });
    attachComponent(world, entity, { type: "Tag", tags: ["CentipedeSegment", isHead ? "Head" : "Body"] });

    return entity;
  }

  public static createCentipedeChain(
    world: CentipedeWorld,
    chainId: string,
    length: number,
    startRow = 0,
    startCol = 0,
    dirX: 1 | -1 = 1,
    speedCps?: number
  ): void {
    const config = world.getResource<CentipedeConfig>("GameConfig") || DEFAULT_CENTIPEDE_CONFIG;
    const chainSpeed = speedCps ?? config.CENTIPEDE_SPEED_FAST;

    for (let i = 0; i < length; i++) {
      let col = startCol - i * dirX;
      let row = startRow;
      if (col < 0) {
        col = -col;
        row = Math.min(config.GRID_ROWS - 1, row + 1);
      } else if (col >= config.GRID_COLS) {
        col = config.GRID_COLS - 1 - (col - config.GRID_COLS);
        row = Math.min(config.GRID_ROWS - 1, row + 1);
      }

      this.createCentipedeSegment(
        world,
        chainId,
        i,
        length,
        i === 0,
        row,
        col,
        dirX,
        1,
        chainSpeed
      );
    }
  }

  /**
   * A single independent head (arcade NEWHD / CENTPC loose head).
   * Independent heads always move at the fast speed (2 px/frame).
   */
  public static createLooseHead(
    world: CentipedeWorld,
    row: number,
    col: number,
    dirX: 1 | -1,
    speedCps?: number
  ): number {
    const config = world.getResource<CentipedeConfig>("GameConfig") || DEFAULT_CENTIPEDE_CONFIG;
    const chainId = `head_loose_${row}_${col}_${Math.floor(world.gameplayRandom.next() * 1000000)}`;
    return this.createCentipedeSegment(
      world,
      chainId,
      0,
      1,
      true,
      row,
      col,
      dirX,
      1,
      speedCps ?? config.CENTIPEDE_SPEED_FAST
    );
  }

  /**
   * Spawn a full wave composition for `level` (1-based) at the current score,
   * exactly like the arcade CENTPC routine: main chain at the top centre plus
   * the composition's independent heads entering from the top at random columns.
   * Also resets the per-wave fields on the CentipedeState component.
   */
  public static createWave(world: CentipedeWorld, level: number, score: number): void {
    const config = world.getResource<CentipedeConfig>("GameConfig") || DEFAULT_CENTIPEDE_CONFIG;
    const composition = resolveWaveComposition(level, score);
    const speedCps = composition.speed === 2 ? config.CENTIPEDE_SPEED_FAST : config.CENTIPEDE_SPEED_SLOW;
    const dirX: 1 | -1 = world.gameplayRandom.next() < 0.5 ? -1 : 1;

    this.createCentipedeChain(
      world,
      `chain_wave_${level}_0`,
      composition.chainLength,
      0,
      Math.floor(config.GRID_COLS / 2),
      dirX,
      speedCps
    );

    for (let h = 0; h < composition.looseHeads; h++) {
      const col = Math.floor(world.gameplayRandom.next() * config.GRID_COLS);
      const headDirX: 1 | -1 = world.gameplayRandom.next() < 0.5 ? -1 : 1;
      this.createLooseHead(world, 0, col, headDirX, speedCps);
    }

    const stateEntity = world.query("CentipedeState")[0];
    const state = stateEntity !== undefined ? world.getMutableComponent(stateEntity, "CentipedeState") : undefined;
    if (state) {
      state.waveChainLength = composition.chainLength;
      state.waveSpeed = composition.speed;
      state.looseHeadsActive = false;
      state.headsSpawnedThisWave = 0;
      state.looseHeadTimerFrames = resolveLooseHeadDelayFrames(0, score, config);
      state.spiderCooldownFrames = config.SPIDER_FIRST_SPAWN_FRAMES;
      world.getEventBus()?.emit("wave:started", {
        level,
        chainLength: composition.chainLength,
        looseHeads: composition.looseHeads,
        speed: composition.speed,
      });
    }
  }

  /**
   * Arcade initial mushroom field (INITSC): `perRow` mushrooms in each row
   * from `firstRow` to `lastRow` (top-down coordinates), skipping occupied cells.
   */
  public static createInitialMushroomField(world: CentipedeWorld): void {
    const config = world.getResource<CentipedeConfig>("GameConfig") || DEFAULT_CENTIPEDE_CONFIG;
    const occupied = new Set<string>();
    for (const mEntity of world.query("Mushroom")) {
      const m = world.getComponent(mEntity, "Mushroom");
      if (m) occupied.add(cellKey(m.row, m.col));
    }

    const firstRow = Math.max(0, Math.min(config.INITIAL_MUSHROOM_FIRST_ROW, config.INITIAL_MUSHROOM_LAST_ROW));
    const lastRow = Math.min(config.GRID_ROWS - 1, Math.max(config.INITIAL_MUSHROOM_FIRST_ROW, config.INITIAL_MUSHROOM_LAST_ROW));

    for (let row = firstRow; row <= lastRow; row++) {
      for (let k = 0; k < config.INITIAL_MUSHROOMS_PER_ROW; k++) {
        const col = Math.floor(world.gameplayRandom.next() * config.GRID_COLS);
        const key = cellKey(row, col);
        if (occupied.has(key)) continue;
        occupied.add(key);
        this.createMushroom(world, row, col, false, config.MUSHROOM_HP, 1.0);
      }
    }
  }

  public static createSpider(world: CentipedeWorld, x: number, y: number, entryDirX: 1 | -1 = 1, dirY: 1 | -1 = 1): void {
    const config = world.getResource<CentipedeConfig>("GameConfig") || DEFAULT_CENTIPEDE_CONFIG;
    const entity = spawnEntity(world);

    // The SpiderSystem drives the transform directly; velocity is kept in sync for consumers.
    const velocity: VelocityComponent = {
      type: "Velocity",
      vx: 0,
      vy: 0,
      angularVelocity: 0,
    };

    const render = createDefaultRender("spider", config.CELL_SIZE * 1.2, "amber", 8);
    const collider = createBoxCollider(config.CELL_SIZE, config.CELL_SIZE, CollisionLayers.ENEMY, CollisionLayers.PROJECTILE | CollisionLayers.PLAYER);

    attachComponent(world, entity, createTransformComponent(x, y));
    attachComponent(world, entity, velocity);
    attachComponent(world, entity, render);
    attachComponent(world, entity, collider);
    attachComponent(world, entity, createCollisionEventsComponent());

    attachComponent(world, entity, {
      type: "Spider",
      dirX: entryDirX,
      dirY,
      changeTimer: 0,
      entryDirX,
    });
    attachComponent(world, entity, { type: "Tag", tags: ["Spider", "Enemy"] });
  }

  public static createFlea(world: CentipedeWorld, col: number): void {
    const config = world.getResource<CentipedeConfig>("GameConfig") || DEFAULT_CENTIPEDE_CONFIG;
    const pos = gridToWorldCenter(config, 0, col);
    const entity = spawnEntity(world);

    // The FleaSystem computes the speed from hits/score every tick.
    const velocity: VelocityComponent = {
      type: "Velocity",
      vx: 0,
      vy: 0,
      angularVelocity: 0,
    };

    const render: RenderComponent = {
      type: "Render",
      shape: "flea",
      size: config.CELL_SIZE * 1.1,
      color: "amber",
      order: 7,
      visible: true,
      opacity: 1,
      rotation: 0,
      angularVelocity: 0,
      hitFlashFrames: 0,
    };

    const collider: ColliderComponent = {
      type: "Collider",
      shape: { type: ShapeType.Box, width: config.CELL_SIZE * 0.8, height: config.CELL_SIZE * 1.2 } as BoxShape,
      layer: CollisionLayers.ENEMY,
      mask: CollisionLayers.PROJECTILE | CollisionLayers.PLAYER,
      enabled: true,
      isTrigger: false,
    };

    attachComponent(world, entity, createTransformComponent(pos.x, 0));
    attachComponent(world, entity, velocity);
    attachComponent(world, entity, render);
    attachComponent(world, entity, collider);
    attachComponent(world, entity, createCollisionEventsComponent());

    attachComponent(world, entity, {
      type: "Flea",
      hp: config.FLEA_HP,
      maxHp: config.FLEA_HP,
      lastMushroomRow: -1,
      hits: 0,
      frameCounter: 0,
    });
    attachComponent(world, entity, {
      type: "GridPos",
      row: 0,
      col,
    });
    attachComponent(world, entity, { type: "Tag", tags: ["Flea", "Enemy"] });
  }

  public static createScorpion(world: CentipedeWorld, row: number, dirX: 1 | -1, speedPx?: number): void {
    const config = world.getResource<CentipedeConfig>("GameConfig") || DEFAULT_CENTIPEDE_CONFIG;
    const startCol = dirX === 1 ? 0 : config.GRID_COLS - 1;
    const pos = gridToWorldCenter(config, row, startCol);
    const speed = speedPx ?? config.CENTIPEDE_SPEED_FAST * config.CELL_SIZE;

    const entity = spawnEntity(world);

    const velocity: VelocityComponent = {
      type: "Velocity",
      vx: dirX * speed,
      vy: 0,
      angularVelocity: 0,
    };

    const render = createDefaultRender("scorpion", config.CELL_SIZE * 1.2, "toxin", 6);
    const collider = createBoxCollider(config.CELL_SIZE * 1.2, config.CELL_SIZE * 0.8, CollisionLayers.ENEMY, CollisionLayers.PROJECTILE | CollisionLayers.PLAYER);

    attachComponent(world, entity, createTransformComponent(pos.x, pos.y));
    attachComponent(world, entity, velocity);
    attachComponent(world, entity, render);
    attachComponent(world, entity, collider);
    attachComponent(world, entity, createCollisionEventsComponent());

    attachComponent(world, entity, {
      type: "Scorpion",
      dirX,
      speedPx: speed,
    });
    attachComponent(world, entity, {
      type: "GridPos",
      row,
      col: startCol,
    });
    attachComponent(world, entity, { type: "Tag", tags: ["Scorpion", "Enemy"] });
  }

  /**
   * Canonical initial CentipedeState — single source of truth shared by the
   * game (getGameState fallback) and the React hook (initialState).
   */
  public static createInitialState(config: CentipedeConfig): CentipedeStateComponent {
    return {
      type: "CentipedeState",
      score: 0,
      lives: config.PLAYER_INITIAL_LIVES,
      level: 1,
      status: "playing",
      mushroomsRemaining: 0,
      respawnTimerMs: 0,
      // Wave 1 starts fast (arcade INITSC sets CENTIS = 2) with a full 12-segment chain.
      waveChainLength: config.CENTIPEDE_TOTAL_SEGMENTS,
      waveSpeed: 2,
      looseHeadsActive: false,
      looseHeadTimerFrames: resolveLooseHeadDelayFrames(0, 0, config),
      headsSpawnedThisWave: 0,
      nextBonusLifeAt: config.BONUS_LIFE_THRESHOLD,
      spiderCooldownFrames: config.SPIDER_FIRST_SPAWN_FRAMES,
      scorpionCheckTimerFrames: config.SCORPION_CHECK_FRAMES,
    };
  }

  public static createGameState(world: CentipedeWorld): void {
    const config = world.getResource<CentipedeConfig>("GameConfig") || DEFAULT_CENTIPEDE_CONFIG;
    const stateEntity = spawnEntity(world);
    attachComponent(world, stateEntity, this.createInitialState(config));
  }
}
