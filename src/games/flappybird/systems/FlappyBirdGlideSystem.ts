import { System } from "@arcadekernel/core";
import { World } from "@arcadekernel/core";
import { RandomService } from "@arcadekernel/core";
import { BirdComponent, FLAPPY_CONFIG, FlappyBirdInputComponent } from "../types/FlappyBirdTypes";
import { createEmitter } from "@arcadekernel/core";
import { TransformComponent, VelocityComponent } from "@arcadekernel/core";

import { FlappyBirdComponentRegistry } from "../types/FlappyBirdTypes";

export class FlappyBirdGlideSystem extends System<FlappyBirdComponentRegistry> {
  public update(world: World<FlappyBirdComponentRegistry>, deltaTime: number): void {
    if (world.getResource("IsPaused") === true) return;
    const birds = world.query("Bird", "FlappyInput", "Transform", "Velocity");
    const dtSeconds = deltaTime;

    birds.forEach(entity => {
      const bird = world.getComponent(entity, "Bird")!;
      const input = world.getComponent(entity, "FlappyInput")!;
      const pos = world.getComponent(entity, "Transform")!;
      const vel = world.getComponent(entity, "Velocity")!;

      if (bird.nearMissTimer > 0) {
        world.mutateComponent(entity, "Bird", b => {
            b.nearMissTimer -= deltaTime;
        });
      }

      const energy = world.getComponent(entity, "GlideEnergy");

      // Process overheat cooldown first
      if (energy && energy.isOverheated) {
        world.mutateComponent(entity, "GlideEnergy", (e) => {
          e.overheatCooldownTicks = Math.max(0, e.overheatCooldownTicks - 1);
          if (e.overheatCooldownTicks <= 0) {
            e.isOverheated = false;
            e.currentEnergy = e.maxEnergy * 0.25; // Recover partial energy upon cooling
          }
        });
      }

      const canGlide = energy ? (!energy.isOverheated && energy.currentEnergy > 0) : true;

      if (input.glide && vel.vy > 0 && bird.isAlive && canGlide) {
        let nextVelY = 0;
        world.mutateComponent(entity, "Velocity", v => {
            v.vy -= FLAPPY_CONFIG.GRAVITY * 0.7 * dtSeconds;
            nextVelY = v.vy;
        });
        world.mutateComponent(entity, "Bird", b => {
            b.velocityY = nextVelY;
            b.isGliding = true;
        });

        if (energy) {
          world.mutateComponent(entity, "GlideEnergy", (e) => {
            e.currentEnergy = Math.max(0, e.currentEnergy - e.drainRate * dtSeconds);
            if (e.currentEnergy <= 0) {
              e.isOverheated = true;
              e.overheatCooldownTicks = 120; // 2 seconds at 60 FPS
            }
          });
        }

        const rng = world.getResource<RandomService>("render");
        if (rng && rng.next() < 0.25) {
            createEmitter(world, {
                type: "glide",
                x: pos.x - 10,
                y: pos.y,
                rate: 0,
                burst: true,
                count: 1,
                color: ["#00F3FF", "#AADDFF"],
                size: [1, 3],
                speed: [10, 35],
                angle: [160, 200],
                lifetime: [0.2, 0.45],
                loop: false
            });
        }
      } else {
        world.mutateComponent(entity, "Bird", b => {
            b.isGliding = false;
        });

        if (energy && !energy.isOverheated && energy.currentEnergy < energy.maxEnergy) {
          world.mutateComponent(entity, "GlideEnergy", (e) => {
            e.currentEnergy = Math.min(e.maxEnergy, e.currentEnergy + e.rechargeRate * dtSeconds);
          });
        }
      }
    });
  }
}
