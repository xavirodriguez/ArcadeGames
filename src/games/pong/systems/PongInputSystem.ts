import { World, System, InputSystem, TouchInputState } from "@arcadekernel/core";
import { type PongComponentRegistry } from "../types";
import { PongConfig, DEFAULT_PONG_CONFIG } from "../types/PongConfigSchema";
import { AIPongController } from "../input/AIPongController";
import { NetworkController } from "../input/NetworkController";

export class PongInputSystem extends System<PongComponentRegistry> {
  private aiController?: AIPongController;
  private networkController?: NetworkController;
  public currentTick = 0;

  constructor(aiDifficulty?: "easy" | "medium" | "hard", networkController?: NetworkController) {
    super();
    this.networkController = networkController;
    if (aiDifficulty) {
      this.aiController = new AIPongController(aiDifficulty);
    }
  }

  public update(world: World<PongComponentRegistry>, deltaTime: number): void {
    if (world.getResource("IsPaused") === true) return;
    this.currentTick++;
    const config = world.getResource<PongConfig>("GameConfig") || DEFAULT_PONG_CONFIG;
    const inputSystem = world.getResource<InputSystem>("InputSystem");
    const touchState = world.getResource<TouchInputState>("TouchInputState");

    const paddles = world.query("Paddle");
    const len = paddles.length;

    // Safe for determinism/rollback. Single pass indexed loop replaces array filter/forEach closures to eliminate per-tick array allocations.
    for (let i = 0; i < len; i++) {
      const entity = paddles[i];
      const p = world.getComponent(entity, "Paddle");
      if (!p) continue;

      let targetVy = 0;

      if (p.side === "left") {
        const p1UpSys = inputSystem ? inputSystem.getAction("p1Up") : false;
        const p1DownSys = inputSystem ? inputSystem.getAction("p1Down") : false;
        const touchUp = touchState ? (touchState.getButton("p1Up") || touchState.moveY < -0.2) : false;
        const touchDown = touchState ? (touchState.getButton("p1Down") || touchState.moveY > 0.2) : false;
        const p1Up = p1UpSys || touchUp;
        const p1Down = p1DownSys || touchDown;

        if (p1Up) targetVy = -config.PADDLE_SPEED;
        else if (p1Down) targetVy = config.PADDLE_SPEED;
      } else if (p.side === "right") {
        if (this.networkController) {
          const netInput = this.networkController.getInputForTick(this.currentTick);
          if (netInput) {
            if (netInput.p2Up) targetVy = -config.PADDLE_SPEED;
            else if (netInput.p2Down) targetVy = config.PADDLE_SPEED;
          }
        } else if (this.aiController) {
          const aiInput = this.aiController.update(world, entity);
          if (aiInput.p2Up) targetVy = -config.PADDLE_SPEED;
          else if (aiInput.p2Down) targetVy = config.PADDLE_SPEED;
        } else {
          const p2UpSys = inputSystem ? inputSystem.getAction("p2Up") : false;
          const p2DownSys = inputSystem ? inputSystem.getAction("p2Down") : false;
          const touchP2Up = touchState ? touchState.getButton("p2Up") : false;
          const touchP2Down = touchState ? touchState.getButton("p2Down") : false;
          const p2Up = p2UpSys || touchP2Up;
          const p2Down = p2DownSys || touchP2Down;

          if (p2Up) targetVy = -config.PADDLE_SPEED;
          else if (p2Down) targetVy = config.PADDLE_SPEED;
        }
      }

      // Safe for determinism/rollback. Direct getMutableComponent with value checking avoids callback closure allocation and stateVersion bumps when velocity hasn't changed.
      const vel = world.getComponent(entity, "Velocity");
      if (vel && vel.vy !== targetVy) {
        const mutVel = world.getMutableComponent(entity, "Velocity");
        if (mutVel) {
          mutVel.vy = targetVy;
        }
      }
    }
  }
}
