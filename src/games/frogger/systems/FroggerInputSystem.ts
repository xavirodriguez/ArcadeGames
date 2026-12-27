import { System, World, IInputSystem } from "@arcadekernel/core";
import { FroggerComponentRegistry } from "../types/FroggerTypes";
import { FroggerConfig, DEFAULT_FROGGER_CONFIG } from "../types/FroggerConfigSchema";
import { JuiceOrchestrator } from "../../shared/rendering/JuiceOrchestrator";

export class FroggerInputSystem extends System<FroggerComponentRegistry> {
  private juice?: JuiceOrchestrator<FroggerComponentRegistry>;
  public update(world: World<FroggerComponentRegistry>, dt: number): void {
    const config = world.getResource<FroggerConfig>("GameConfig") || DEFAULT_FROGGER_CONFIG;
    const froggerEntities = world.query("Frogger", "FroggerInput", "Transform");
    if (froggerEntities.length === 0) return;

    const froggerEntity = froggerEntities[0];
    const frogger = world.getMutableComponent(froggerEntity, "Frogger");
    const input = world.getMutableComponent(froggerEntity, "FroggerInput");
    const transform = world.getMutableComponent(froggerEntity, "Transform");
    const stateEntity = world.query("FroggerState")[0];

    if (!frogger || !input || !transform || !frogger.isAlive) return;

    if (stateEntity !== undefined) {
      const state = world.getComponent(stateEntity, "FroggerState");
      if (state && state.isGameOver) return;
    }

    const unifiedInput = world.getResource<IInputSystem>("InputSystem");

    const moveUp = input.moveUp || (unifiedInput ? unifiedInput.getAction("moveUp") : false);
    const moveDown = input.moveDown || (unifiedInput ? unifiedInput.getAction("moveDown") : false);
    const moveLeft = input.moveLeft || (unifiedInput ? unifiedInput.getAction("moveLeft") : false);
    const moveRight =
      input.moveRight || (unifiedInput ? unifiedInput.getAction("moveRight") : false);

    const isUpPressed = moveUp && !input.prevMoveUp;
    const isDownPressed = moveDown && !input.prevMoveDown;
    const isLeftPressed = moveLeft && !input.prevMoveLeft;
    const isRightPressed = moveRight && !input.prevMoveRight;

    input.prevMoveUp = moveUp;
    input.prevMoveDown = moveDown;
    input.prevMoveLeft = moveLeft;
    input.prevMoveRight = moveRight;

    if (frogger.cooldownRemaining > 0) {
      frogger.cooldownRemaining -= dt * 60;
      if (frogger.cooldownRemaining < 0) frogger.cooldownRemaining = 0;
    }

    if (frogger.cooldownRemaining > 0) return;

    let moved = false;
    let dx = 0;
    let dy = 0;

    if (isUpPressed) {
      dy = -1;
      moved = true;
    } else if (isDownPressed) {
      dy = 1;
      moved = true;
    } else if (isLeftPressed) {
      dx = -1;
      moved = true;
    } else if (isRightPressed) {
      dx = 1;
      moved = true;
    }

    if (moved) {
      // Clamp: cannot go below the start row (13). Row 14 is decorative / off-play.
      const startRow = 13;
      const newGridX = Math.max(0, Math.min(config.TOTAL_COLS - 1, frogger.gridX + dx));
      const newGridY = Math.max(0, Math.min(startRow, frogger.gridY + dy));

      if (newGridX !== frogger.gridX || newGridY !== frogger.gridY) {
        frogger.gridX = newGridX;
        frogger.gridY = newGridY;
        frogger.cooldownRemaining = config.INPUT_COOLDOWN_TICKS;
        frogger.isRiding = false;
        frogger.logEntity = undefined;

        // Update facing for visuals
        if (dy < 0) frogger.facing = "up";
        else if (dy > 0) frogger.facing = "down";
        else if (dx < 0) frogger.facing = "left";
        else if (dx > 0) frogger.facing = "right";

        transform.x = frogger.gridX * config.GRID_SIZE + config.GRID_SIZE / 2;
        transform.y = frogger.gridY * config.GRID_SIZE + config.GRID_SIZE / 2;
        transform.dirty = true;

        if (dy < 0 && frogger.gridY < frogger.furthestY) {
          frogger.furthestY = frogger.gridY;
          if (stateEntity !== undefined) {
            world.mutateComponent(stateEntity, "FroggerState", (s) => {
              s.score += config.STEP_POINTS;
            });
          }
        }

        if (!world.isReSimulating) {
          this.juice ??= new JuiceOrchestrator<FroggerComponentRegistry>(world);
          const rotation = dy < 0 ? -Math.PI / 2 : dy > 0 ? Math.PI / 2 : dx < 0 ? Math.PI : 0;
          this.juice.triggerEvent("frogger", "frog:hop", {
            x: transform.x,
            y: transform.y,
            rotation
          });
        }
        const eventBus = world.getEventBus();
        if (eventBus) {
          eventBus.emit("frogger:jump", { gridX: frogger.gridX, gridY: frogger.gridY });
        }
      }
    }
  }
}
