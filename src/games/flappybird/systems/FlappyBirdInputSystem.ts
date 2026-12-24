import { System, World, InputStateComponent, TouchInputState, Juice } from "@tiny-aster/core";
import { FLAPPY_CONFIG, FlappyBirdComponentRegistry } from "../types/FlappyBirdTypes";
import { JuiceOrchestrator } from "../../shared/rendering/JuiceOrchestrator";

const InputUtils = {
  isPressed(inputState: InputStateComponent, button: string): boolean {
    return !!inputState.buttons[button];
  }
};

export class FlappyBirdInputSystem extends System<FlappyBirdComponentRegistry> {
  constructor(private config: typeof FLAPPY_CONFIG = FLAPPY_CONFIG) {
    super();
  }

  private readonly juiceByWorld = new WeakMap<
    World<FlappyBirdComponentRegistry>,
    JuiceOrchestrator<FlappyBirdComponentRegistry>
  >();

  private getJuice(
    world: World<FlappyBirdComponentRegistry>
  ): JuiceOrchestrator<FlappyBirdComponentRegistry> {
    let juice = this.juiceByWorld.get(world);
    if (!juice) {
      juice = new JuiceOrchestrator<FlappyBirdComponentRegistry>(world);
      this.juiceByWorld.set(world, juice);
    }
    return juice;
  }

  public update(world: World<FlappyBirdComponentRegistry>, deltaTime: number): void {
    if (world.getResource<boolean>("FlappyBirdMultiplayerMode")) return;

    const inputState = world.getSingleton("InputState");
    const touchState = world.getResource<TouchInputState>("TouchInputState");
    const touchFlapRequested = touchState ? (touchState.getButton("flap") || touchState.consumeTaps().length > 0 || touchState.moveY < -0.25) : false;
    const flapRequested = (inputState ? InputUtils.isPressed(inputState, "flap") : false) || touchFlapRequested;

    const entities = world.query("Bird", "FlappyInput", "Velocity");

    entities.forEach((entity) => {
      const input = world.getComponent(entity, "FlappyInput");
      const vel = world.getComponent(entity, "Velocity");
      const bird = world.getComponent(entity, "Bird");

      if (!input || !vel || !bird) return;

      if (!bird.isAlive) {
        world.mutateComponent(entity, "FlappyInput", (mutableInput) => {
          mutableInput.flapBufferRemaining = 0;
        });
        return;
      }

      let shouldFlap = false;

      world.mutateComponent(entity, "FlappyInput", mutableInput => {
        const isButtonDown = flapRequested || mutableInput.glide || mutableInput.flap;
        const wasButtonDown = !!mutableInput.isPressed;
        mutableInput.isPressed = isButtonDown;

        const isNewPress = isButtonDown && !wasButtonDown;

        if (isButtonDown) {
          mutableInput.pressDuration = (mutableInput.pressDuration || 0) + deltaTime;
        } else {
          mutableInput.pressDuration = 0;
        }

        if (mutableInput.flapCooldownRemaining > 0) {
          mutableInput.flapCooldownRemaining -= deltaTime;
        }

        if (isNewPress) {
          mutableInput.flapBufferRemaining = this.config.FLAP_BUFFER_DURATION / 1000;
        }

        if ((mutableInput.flapBufferRemaining ?? 0) > 0) {
          mutableInput.flapBufferRemaining = Math.max(0, (mutableInput.flapBufferRemaining ?? 0) - deltaTime);
        }

        const isFlapRequested = isNewPress || (mutableInput.flap && !wasButtonDown);
        const buffered = (mutableInput.flapBufferRemaining ?? 0) > 0;

        if (mutableInput.flapCooldownRemaining <= 0 && (isFlapRequested || buffered)) {
          shouldFlap = true;
          mutableInput.flapCooldownRemaining = this.config.FLAP_COOLDOWN / 1000;
          mutableInput.flap = false;
          mutableInput.flapBufferRemaining = 0;
        }
      });

      if (shouldFlap) {
        const flappyState = world.getSingleton("FlappyState");
        if (flappyState && (flappyState.graceTimeRemaining ?? 0) > 0) {
          world.mutateSingleton("FlappyState", (gs) => {
            gs.graceTimeRemaining = 0;
          });
        }

        world.mutateComponent(entity, "Velocity", mutableVel => {
          mutableVel.vy = this.config.FLAP_STRENGTH;
        });
        world.getCommandBuffer().addComponent(entity, { type: "HapticRequest", pattern: "selection" });
        Juice.squash(world, entity, 1.2, 0.8, 50);
        if (!world.isReSimulating) {
          const transform = world.getComponent(entity, "Transform");
          if (transform) {
            this.getJuice(world).triggerEvent("flappybird", "bird:flap", {
              x: transform.x,
              y: transform.y,
              rotation: -Math.PI / 2
            });
          }
        }

        const eventBus = world.getEventBus();
        eventBus.emitDeferred("PlaySFX", { name: "flap" });
      }

      const dt = deltaTime;
      let nextVelY = 0;
      world.mutateComponent(entity, "Velocity", v => {
        v.vy += (this.config.GRAVITY || FLAPPY_CONFIG.GRAVITY) * dt;
        nextVelY = v.vy;
      });

      const flappyStateAfterFlap = world.getSingleton("FlappyState");
      const graceRemaining = flappyStateAfterFlap?.graceTimeRemaining ?? 0;
      if (graceRemaining > 0) {
        const transform = world.getComponent(entity, "Transform");
        if (transform) {
          const predictedY = transform.y + nextVelY * dt;
          if (predictedY > this.config.GRACE_MAX_FALL_Y) {
            world.mutateComponent(entity, "Transform", (t) => {
              t.y = this.config.GRACE_MAX_FALL_Y;
            });
            world.mutateComponent(entity, "Velocity", (v) => {
              v.vy = 0;
            });
            nextVelY = 0;
          }
        }
      }

      world.mutateComponent(entity, "Bird", b => {
        b.velocityY = nextVelY;
      });
    });
  }
}
