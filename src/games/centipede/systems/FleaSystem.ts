import { System, World } from "@arcadekernel/core";
import { CentipedeComponentRegistry, CentipedeEventRegistry } from "../types/CentipedeTypes";
import { CentipedeConfig, DEFAULT_CENTIPEDE_CONFIG } from "../types/CentipedeConfigSchema";
import { CentipedeEntityFactory } from "../EntityFactory";
import { cellColOf, cellKey } from "../utils/CentipedeHelpers";
import {
  arcadePxPerFrameToPxPerSec,
  resolveFleaSpeedPxPerFrame,
  resolveFleaThreshold,
} from "../utils/CentipedeArcadeRules";

/**
 * Flea (arcade "ant", ANTMV / ANTPC):
 * - Spawns at the top as soon as (a) no flea and no scorpion is on screen,
 *   (b) the wave's main chain is shorter than 12 segments (never on wave 1),
 *   and (c) the mushrooms in the lower band are below the score-based threshold.
 * - Descends at 2 px/frame (3 at 60k+), jumping to 4 after its first hit; 2 hits kill it.
 * - Drops a mushroom with 25% chance every 4 frames in the cell it passes.
 * The spawn/timing state lives in CentipedeState / Flea components — no system fields.
 */
export class FleaSystem extends System<CentipedeComponentRegistry, CentipedeEventRegistry> {
  public update(world: World<CentipedeComponentRegistry, CentipedeEventRegistry>, dt: number): void {
    const config = world.getResource<CentipedeConfig>("GameConfig") || DEFAULT_CENTIPEDE_CONFIG;
    const stateEntity = world.query("CentipedeState")[0];
    const state = stateEntity !== undefined ? world.getMutableComponent(stateEntity, "CentipedeState") : undefined;
    const fleas = world.query("Flea", "Transform", "GridPos");
    const scorpions = world.query("Scorpion");

    // ANTPC: the flea and the scorpion share the same spawn slot.
    if (fleas.length === 0 && scorpions.length === 0 && state && state.status === "playing") {
      if (state.waveChainLength < config.CENTIPEDE_TOTAL_SEGMENTS) {
        const threshold = resolveFleaThreshold(state.score);
        const minRow = config.GRID_ROWS - config.FLEA_COUNT_ROWS_FROM_BOTTOM;
        let lowerMushrooms = 0;
        for (const mEntity of world.query("Mushroom")) {
          const mushroom = world.getComponent(mEntity, "Mushroom");
          if (mushroom && mushroom.row >= minRow) lowerMushrooms += 1;
        }
        if (lowerMushrooms < threshold) {
          const col = Math.floor(world.gameplayRandom.next() * config.GRID_COLS);
          CentipedeEntityFactory.createFlea(world, col);
        }
      }
    }

    for (const entity of fleas) {
      const flea = world.getMutableComponent(entity, "Flea");
      const transform = world.getMutableComponent(entity, "Transform");
      const gridPos = world.getMutableComponent(entity, "GridPos");

      if (!flea || !transform || !gridPos) continue;

      const score = state?.score ?? 0;
      const pxPerFrame = resolveFleaSpeedPxPerFrame(flea.hits, score);
      const speed = arcadePxPerFrameToPxPerSec(pxPerFrame, config.CELL_SIZE);
      const velocity = world.getMutableComponent(entity, "Velocity");
      if (velocity) {
        velocity.vx = 0;
        velocity.vy = speed;
      }

      transform.y += speed * dt;
      transform.dirty = true;

      const row = Math.min(config.GRID_ROWS - 1, Math.max(0, Math.floor(transform.y / config.CELL_SIZE)));
      gridPos.row = row;
      gridPos.col = cellColOf(transform.x, config);

      // Mushroom drop: checked every N frames (arcade: FRAME & 3 == 0) with 25% chance.
      flea.frameCounter += dt * 60;
      if (flea.frameCounter >= config.FLEA_DROP_CHECK_FRAMES) {
        flea.frameCounter -= config.FLEA_DROP_CHECK_FRAMES;
        if (row < config.GRID_ROWS - 1 && world.gameplayRandom.next() < config.FLEA_MUSHROOM_DROP_CHANCE) {
          const key = cellKey(row, gridPos.col);
          let cellEmpty = true;
          for (const mEntity of world.query("Mushroom")) {
            const m = world.getComponent(mEntity, "Mushroom");
            if (m && cellKey(m.row, m.col) === key) {
              cellEmpty = false;
              break;
            }
          }
          if (cellEmpty) {
            CentipedeEntityFactory.createMushroom(world, row, gridPos.col);
            flea.lastMushroomRow = row;
          }
        }
      }

      if (transform.y >= config.worldHeight) {
        world.commands.removeEntity(entity);
      }
    }
  }
}
