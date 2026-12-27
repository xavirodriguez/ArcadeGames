import { System, World } from "@arcadekernel/core";
import { CentipedeComponentRegistry, CentipedeEventRegistry } from "../types/CentipedeTypes";
import { CentipedeConfig, DEFAULT_CENTIPEDE_CONFIG } from "../types/CentipedeConfigSchema";
import { CentipedeEntityFactory } from "../EntityFactory";
import {
  arcadePxPerFrameToPxPerSec,
  resolveSpiderSpeedPxPerFrame,
  resolveSpiderUpperBoundRows,
} from "../utils/CentipedeArcadeRules";

/**
 * Spider (arcade BUGMV / BUGOFF):
 * - Appears from the left or right edge at the top of its vertical range,
 *   first 96 frames after a wave starts, 128 frames after being killed.
 * - Moves diagonally (45°) and eats every mushroom in its cell.
 * - Never leaves the screen horizontally and NEVER reverses its horizontal
 *   direction: at an edge dirX becomes 0 (it bounces vertically) until a
 *   direction change restores the entry direction.
 * - Changes direction every 48 frames (50% chance): dirY flips.
 * - Its upper bound shrinks from 12 to 7 rows (from the bottom) between 60k–180k;
 *   speed goes 1 -> 2 px/frame at 5000 pts (1000 in hard mode).
 * The spawn cooldown lives in CentipedeState.spiderCooldownFrames (deterministic).
 */
export class SpiderSystem extends System<CentipedeComponentRegistry, CentipedeEventRegistry> {
  public update(world: World<CentipedeComponentRegistry, CentipedeEventRegistry>, dt: number): void {
    const config = world.getResource<CentipedeConfig>("GameConfig") || DEFAULT_CENTIPEDE_CONFIG;
    const stateEntity = world.query("CentipedeState")[0];
    const state = stateEntity !== undefined ? world.getMutableComponent(stateEntity, "CentipedeState") : undefined;
    const spiders = world.query("Spider", "Transform", "Velocity");

    const mushroomsByCell = new Map<number, number[]>();
    if (spiders.length > 0) {
      for (const mushroomEntity of world.query("Mushroom")) {
        const mushroom = world.getComponent(mushroomEntity, "Mushroom");
        if (!mushroom) continue;
        const cellKey = mushroom.row * config.GRID_COLS + mushroom.col;
        const list = mushroomsByCell.get(cellKey);
        if (list) list.push(mushroomEntity);
        else mushroomsByCell.set(cellKey, [mushroomEntity]);
      }
    }

    // Spawn countdown while no spider is alive.
    if (spiders.length === 0 && state && state.status === "playing") {
      state.spiderCooldownFrames -= dt * 60;
      if (state.spiderCooldownFrames <= 0) {
        const fromLeft = world.gameplayRandom.next() < 0.5;
        const entryDirX: 1 | -1 = fromLeft ? 1 : -1;
        const upperBoundRows = resolveSpiderUpperBoundRows(state.score);
        const spawnRow = Math.max(0, config.GRID_ROWS - upperBoundRows);
        const startX = fromLeft ? 0 : config.worldWidth;
        const startY = spawnRow * config.CELL_SIZE + config.CELL_SIZE / 2;
        const dirY: 1 | -1 = world.gameplayRandom.next() < 0.5 ? 1 : -1;
        CentipedeEntityFactory.createSpider(world, startX, startY, entryDirX, dirY);
        state.spiderCooldownFrames = config.SPIDER_RESPAWN_FRAMES;
      }
    }

    const upperBoundRows = resolveSpiderUpperBoundRows(state?.score ?? 0);
    const minY = Math.max(0, config.GRID_ROWS - upperBoundRows) * config.CELL_SIZE + config.CELL_SIZE / 2;
    const maxY = config.worldHeight - config.CELL_SIZE / 2;
    const score = state?.score ?? 0;
    const pxPerFrame = resolveSpiderSpeedPxPerFrame(score, config.SPIDER_HARD_MODE);
    const speed = arcadePxPerFrameToPxPerSec(pxPerFrame, config.CELL_SIZE);

    for (const entity of spiders) {
      const spider = world.getMutableComponent(entity, "Spider");
      const transform = world.getMutableComponent(entity, "Transform");
      const velocity = world.getMutableComponent(entity, "Velocity");

      if (!spider || !transform || !velocity) continue;
      if (state && state.status !== "playing") continue; // freeze frame

      // Direction change every N frames.
      spider.changeTimer += dt * 60;
      if (spider.changeTimer >= config.SPIDER_DIRECTION_CHANGE_FRAMES) {
        spider.changeTimer = 0;
        if (world.gameplayRandom.next() < config.SPIDER_DIRECTION_CHANGE_CHANCE) {
          spider.dirY = spider.dirY === 1 ? -1 : 1;
          // A spider parked at an edge may resume its entry direction, never the reverse.
          if (spider.dirX === 0 && world.gameplayRandom.next() < 0.5) {
            spider.dirX = spider.entryDirX;
          }
        }
      }

      let newX = transform.x + spider.dirX * speed * dt;
      let newY = transform.y + spider.dirY * speed * dt;

      // Horizontal edges: clamp and stop horizontal movement (never reverse).
      if (newX <= 0) {
        newX = 0;
        spider.dirX = 0;
      } else if (newX >= config.worldWidth) {
        newX = config.worldWidth;
        spider.dirX = 0;
      }

      // Vertical bounds: top bound from the score, bottom of the playfield.
      if (newY < minY) {
        newY = minY;
        spider.dirY = 1;
      } else if (newY > maxY) {
        newY = maxY;
        spider.dirY = -1;
      }

      velocity.vx = spider.dirX * speed;
      velocity.vy = spider.dirY * speed;
      transform.x = newX;
      transform.y = newY;
      transform.dirty = true;

      // Eats every mushroom in its cell.
      const currentRow = Math.min(config.GRID_ROWS - 1, Math.max(0, Math.floor(transform.y / config.CELL_SIZE)));
      const currentCol = Math.min(config.GRID_COLS - 1, Math.max(0, Math.floor(transform.x / config.CELL_SIZE)));
      const cellKey = currentRow * config.GRID_COLS + currentCol;
      const mushroomsInCell = mushroomsByCell.get(cellKey);
      if (mushroomsInCell) {
        for (const mushroomEntity of mushroomsInCell) {
          world.commands.removeEntity(mushroomEntity);
        }
        mushroomsByCell.delete(cellKey);
      }
    }
  }
}
