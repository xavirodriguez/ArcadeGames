import { System, World } from "@arcadekernel/core";
import { GalaxianComponentRegistry, GalaxianEnemyComponent, VisualPoseComponent } from "../types/GalaxianTypes";

export class EnemyPoseVisualSystem extends System<GalaxianComponentRegistry> {
  public update(world: World<GalaxianComponentRegistry>, deltaTime: number): void {
    if (deltaTime <= 0) return;

    const enemyEntities = world.query("GalaxianEnemy", "Transform", "VisualPose");
    for (const entity of enemyEntities) {
      const enemy = world.getComponent(entity, "GalaxianEnemy") as GalaxianEnemyComponent | undefined;
      const transform = world.getComponent(entity, "Transform");
      const pose = world.getMutableComponent(entity, "VisualPose") as VisualPoseComponent | undefined;
      if (!enemy || !transform || !pose) continue;

      const previousX = pose.hasPreviousPosition ? pose.previousX : transform.x;
      const previousY = pose.hasPreviousPosition ? pose.previousY : transform.y;
      const dx = transform.x - previousX;
      const dy = transform.y - previousY;
      pose.previousX = transform.x;
      pose.previousY = transform.y;
      pose.hasPreviousPosition = true;

      if (enemy.state === "windup") {
        // Windup deformation: squashes vertically (0.9x), expands horizontally (1.25x)
        pose.rotation = transform.rotation;
        pose.scaleX = 1.25;
        pose.scaleY = 0.9;
      } else if (enemy.state === "diving") {
        // Tangent rotation from delta movement + stretch along movement axis
        if (Math.hypot(dx, dy) > 0.1) {
          const targetAngle = Math.atan2(dy, dx) - Math.PI / 2;
          // Smooth angular interpolation
          let diff = targetAngle - pose.rotation;
          while (diff < -Math.PI) diff += Math.PI * 2;
          while (diff > Math.PI) diff -= Math.PI * 2;
          pose.rotation += diff * Math.min(1.0, deltaTime * 12);
        }
        pose.scaleX = 1.0;
        pose.scaleY = 1.18; // Stretch along dive motion
      } else if (enemy.state === "returning") {
        pose.rotation = transform.rotation;
        pose.scaleX = 1.0;
        pose.scaleY = 1.0;
      } else {
        // In slot
        pose.rotation = transform.rotation;
        pose.scaleX = 1.0;
        pose.scaleY = 1.0;
      }
    }
  }
}
