import { System, World } from "@arcadekernel/core";
import { CentipedeComponentRegistry, CentipedeEventRegistry } from "../types/CentipedeTypes";
import { CentipedeConfig, DEFAULT_CENTIPEDE_CONFIG } from "../types/CentipedeConfigSchema";
import { CentipedeEntityFactory } from "../EntityFactory";
import { gridToWorldCenter, cellColOf } from "../utils/CentipedeHelpers";
import { resolveLooseHeadDelayFrames, MAX_LIVES } from "../utils/CentipedeArcadeRules";

/**
 * Wave / life / score rules (arcade rev4 SHOOT, CENTPC, NEWHD, RESTOR):
 * - Wave clear  -> 64-frame freeze, then the next composition spawns (level+1).
 * - Player death -> 48-frame freeze, damaged/poisoned mushrooms restored (+5 pts each),
 *   spider/flea/scorpion removed, player respawned, and the SAME wave composition
 *   is rebuilt with all of its segments alive.
 * - While a head has reached the bottom row, destroyed segments are replaced by
 *   loose heads entering from the side edges (NEWHD) on a shrinking timer.
 * - Bonus life every BONUS_LIFE_THRESHOLD points, capped at MAX_LIVES.
 *
 * All mutable state lives in the CentipedeState component (serializable), never
 * in system instance fields, so snapshots/rollback stay deterministic.
 */
export class WaveSystem extends System<CentipedeComponentRegistry, CentipedeEventRegistry> {
  public update(world: World<CentipedeComponentRegistry, CentipedeEventRegistry>, dt: number): void {
    const config = world.getResource<CentipedeConfig>("GameConfig") || DEFAULT_CENTIPEDE_CONFIG;
    const stateEntity = world.query("CentipedeState")[0];
    const state = stateEntity !== undefined ? world.getMutableComponent(stateEntity, "CentipedeState") : undefined;
    const eventBus = world.getEventBus();
    if (!state) return;

    const framesDelta = dt * 60;

    if (state.status === "dying") {
      state.respawnTimerMs -= dt * 1000;
      if (state.respawnTimerMs <= 0) {
        if (state.lives > 0) {
          this.restoreMushrooms(world, state, config);
          this.clearEnemies(world);
          this.respawnPlayer(world, config);
          // The whole wave restarts from the top with the same composition (DEAD=12 in the ROM).
          for (const segEntity of world.query("CentipedeSegment")) {
            world.commands.removeEntity(segEntity);
          }
          CentipedeEntityFactory.createWave(world, state.level, state.score);
          state.status = "playing";
        } else {
          state.status = "game_over";
          eventBus?.emit("game:over", { score: state.score });
        }
      }
      return;
    }

    if (state.status === "level_complete") {
      state.respawnTimerMs -= dt * 1000;
      if (state.respawnTimerMs <= 0) {
        CentipedeEntityFactory.createWave(world, state.level, state.score);
        state.status = "playing";
      }
      return;
    }

    if (state.status !== "playing") return;

    // Bonus life (DIP-configured threshold, capped at 6 lives).
    while (state.score >= state.nextBonusLifeAt) {
      if (state.lives < Math.min(config.MAX_LIVES, MAX_LIVES)) {
        state.lives += 1;
        eventBus?.emit("bonus:life", { lives: state.lives, score: state.score });
      }
      state.nextBonusLifeAt += config.BONUS_LIFE_THRESHOLD;
    }

    const segments = world.query("CentipedeSegment", "GridPos");

    // NEWHD: once a head reaches the bottom row, dead segments start being
    // replaced by loose heads entering from the side edges.
    for (const segEntity of segments) {
      const seg = world.getComponent(segEntity, "CentipedeSegment");
      const pos = world.getComponent(segEntity, "GridPos");
      if (seg && pos && seg.isHead && pos.row >= config.GRID_ROWS - 1) {
        state.looseHeadsActive = true;
        break;
      }
    }

    if (state.looseHeadsActive && segments.length < config.CENTIPEDE_TOTAL_SEGMENTS) {
      state.looseHeadTimerFrames -= framesDelta;
      if (state.looseHeadTimerFrames <= 0) {
        const delay = resolveLooseHeadDelayFrames(state.headsSpawnedThisWave, state.score, config);
        this.spawnLooseHead(world, config);
        state.headsSpawnedThisWave += 1;
        state.looseHeadTimerFrames = delay;
      }
    }

    // Wave cleared: freeze briefly, then advance to the next composition.
    if (segments.length === 0) {
      state.level += 1;
      state.status = "level_complete";
      state.respawnTimerMs = (config.WAVE_TRANSITION_FRAMES / 60) * 1000;
      eventBus?.emit("wave:cleared", { level: state.level });
    }
  }

  /** NEWHD: loose head enters from a side edge, 8 rows above the bottom (ROM V=0x40). */
  private spawnLooseHead(
    world: World<CentipedeComponentRegistry, CentipedeEventRegistry>,
    config: CentipedeConfig
  ): void {
    const fromLeft = world.gameplayRandom.next() < 0.5;
    const col = fromLeft ? 0 : config.GRID_COLS - 1;
    const dirX: 1 | -1 = fromLeft ? 1 : -1;
    const row = Math.max(0, config.GRID_ROWS - 1 - 8);
    CentipedeEntityFactory.createLooseHead(world, row, col, dirX, config.CENTIPEDE_SPEED_FAST);
    world.getEventBus()?.emit("loose:head", { row, col });
  }

  /** RESTOR: every damaged or poisoned mushroom is restored and scores +5. */
  private restoreMushrooms(
    world: World<CentipedeComponentRegistry, CentipedeEventRegistry>,
    state: CentipedeComponentRegistry["CentipedeState"],
    config: CentipedeConfig
  ): void {
    for (const mushroomEntity of world.query("Mushroom")) {
      const mushroom = world.getMutableComponent(mushroomEntity, "Mushroom");
      if (!mushroom) continue;

      if (mushroom.hp < mushroom.maxHp || mushroom.isPoisoned) {
        state.score += config.MUSHROOM_RESTORE_BONUS;
        mushroom.hp = mushroom.maxHp;
      }
      mushroom.isPoisoned = false;
    }
  }

  /** BUGOFF + ANTPC: remove spider, flea and scorpion on player death. */
  private clearEnemies(world: World<CentipedeComponentRegistry, CentipedeEventRegistry>): void {
    for (const tag of ["Spider", "Flea", "Scorpion"] as const) {
      for (const entity of world.query(tag)) {
        world.commands.removeEntity(entity);
      }
    }
  }

  private respawnPlayer(world: World<CentipedeComponentRegistry, CentipedeEventRegistry>, config: CentipedeConfig): void {
    const players = world.query("Shooter", "Transform", "GridPos");
    const pRow = config.GRID_ROWS - 2;
    const pCol = Math.floor(config.GRID_COLS / 2);
    const pos = gridToWorldCenter(config, pRow, pCol);

    for (const pEntity of players) {
      const transform = world.getMutableComponent(pEntity, "Transform");
      const gridPos = world.getMutableComponent(pEntity, "GridPos");
      if (transform && gridPos) {
        transform.x = pos.x;
        transform.y = pos.y;
        transform.dirty = true;
        gridPos.row = pRow;
        gridPos.col = cellColOf(pos.x, config);
      }
    }
  }
}
