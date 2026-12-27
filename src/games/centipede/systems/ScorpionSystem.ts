import { System, World } from "@arcadekernel/core";
import { CentipedeComponentRegistry, CentipedeEventRegistry } from "../types/CentipedeTypes";
import { CentipedeConfig, DEFAULT_CENTIPEDE_CONFIG } from "../types/CentipedeConfigSchema";
import { CentipedeEntityFactory } from "../EntityFactory";
import { cellKey } from "../utils/CentipedeHelpers";
import {
  arcadePxPerFrameToPxPerSec,
  resolveScorpionSpeedPxPerFrame,
  shouldSpawnScorpion,
} from "../utils/CentipedeArcadeRules";

/**
 * Scorpion (arcade SCORP):
 * - Shares the flea's spawn slot: only one of them is on screen at a time.
 * - May appear only while the wave's main chain is at most 10 segments.
 * - Spawn attempt every 256 frames with a 25% chance, in the upper half of the field.
 * - Crosses horizontally at 1 px/frame (75% chance of 2 at 20k+) and poisons
 *   every mushroom it touches. Worth 1000 points.
 * The attempt timer lives in CentipedeState.scorpionCheckTimerFrames (deterministic).
 */
export class ScorpionSystem extends System<CentipedeComponentRegistry, CentipedeEventRegistry> {
  public update(world: World<CentipedeComponentRegistry, CentipedeEventRegistry>, dt: number): void {
    const config = world.getResource<CentipedeConfig>("GameConfig") || DEFAULT_CENTIPEDE_CONFIG;
    const stateEntity = world.query("CentipedeState")[0];
    const state = stateEntity !== undefined ? world.getMutableComponent(stateEntity, "CentipedeState") : undefined;
    const scorpions = world.query("Scorpion", "Transform", "GridPos");
    const fleas = world.query("Flea");

    if (scorpions.length === 0 && fleas.length === 0 && state && state.status === "playing") {
      state.scorpionCheckTimerFrames -= dt * 60;
      if (state.scorpionCheckTimerFrames <= 0) {
        state.scorpionCheckTimerFrames = config.SCORPION_CHECK_FRAMES;
        if (shouldSpawnScorpion(state.waveChainLength) && world.gameplayRandom.next() < config.SCORPION_SPAWN_CHANCE) {
          const dirX: 1 | -1 = world.gameplayRandom.next() < 0.5 ? 1 : -1;
          const maxRow = Math.max(3, Math.floor(config.GRID_ROWS / 2));
          const row = 2 + Math.floor(world.gameplayRandom.next() * (maxRow - 2));
          const rngByte = Math.floor(world.gameplayRandom.next() * 256);
          const pxPerFrame = resolveScorpionSpeedPxPerFrame(state.score, rngByte);
          const speedPx = arcadePxPerFrameToPxPerSec(pxPerFrame, config.CELL_SIZE);
          CentipedeEntityFactory.createScorpion(world, row, dirX, speedPx);
        }
      }
    }

    for (const entity of scorpions) {
      const scorpion = world.getMutableComponent(entity, "Scorpion");
      const transform = world.getMutableComponent(entity, "Transform");
      const gridPos = world.getMutableComponent(entity, "GridPos");

      if (!scorpion || !transform || !gridPos) continue;
      if (state && state.status !== "playing") continue; // freeze frame

      const velocity = world.getMutableComponent(entity, "Velocity");
      if (velocity) velocity.vx = scorpion.dirX * scorpion.speedPx;

      transform.x += scorpion.dirX * scorpion.speedPx * dt;
      transform.dirty = true;

      gridPos.col = Math.min(config.GRID_COLS - 1, Math.max(0, Math.floor(transform.x / config.CELL_SIZE)));
      gridPos.row = Math.min(config.GRID_ROWS - 1, Math.max(0, Math.floor(transform.y / config.CELL_SIZE)));

      // Poisons every mushroom in the cell it crosses.
      const key = cellKey(gridPos.row, gridPos.col);
      for (const mEntity of world.query("Mushroom")) {
        const m = world.getMutableComponent(mEntity, "Mushroom");
        if (m && cellKey(m.row, m.col) === key) {
          m.isPoisoned = true;
        }
      }

      if ((scorpion.dirX === 1 && transform.x > config.worldWidth + 20) || (scorpion.dirX === -1 && transform.x < -20)) {
        world.commands.removeEntity(entity);
      }
    }
  }
}
