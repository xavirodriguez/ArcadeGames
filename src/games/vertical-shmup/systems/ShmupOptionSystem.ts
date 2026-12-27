import { System, World, hasInputAction, type TouchInputState } from "@arcadekernel/core";
import { ShmupComponentRegistry, ShmupEventRegistry } from "../types/ShmupTypes";
import { ShmupConfig } from "../types/ShmupConfigSchema";
import { tryCreatePlayerBullet } from "../EntityFactory";
import { PlayerBulletPool } from "../EntityPool";
import { getShotDensity, optionOrbitOffset } from "../player/powerMath";

/**
 * Type-A options (ST-092A): two satellites orbit the player and fire parallel
 * streams with level-scaled density. All state lives in the ShmupOption
 * component (tick counter + tick cooldown) — no system instance state and no
 * accumulated deltaTime, so orbit/volley timing is rollback-deterministic.
 * Options have no Health/Collider/Damage and can never take damage.
 */
export class ShmupOptionSystem extends System<ShmupComponentRegistry, ShmupEventRegistry> {
  update(world: World<ShmupComponentRegistry, ShmupEventRegistry>, _deltaTime: number): void {
    if (world.getResource("IsPaused") === true) return;
    const config = world.getResource<ShmupConfig>("GameConfig");
    const pool = world.getResource<PlayerBulletPool>("PlayerBulletPool");
    if (!config || !pool) return;

    const gameOver = world.getSingleton("ShmupGameState")?.isGameOver === true;
    const inputState = world.getSingleton("InputState") as { buttons?: Record<string, boolean> } | undefined;
    const touchState = world.getResource<TouchInputState>("TouchInputState");

    for (const entity of world.query("ShmupOption", "Transform")) {
      const option = world.getComponent(entity, "ShmupOption");
      const transform = world.getComponent(entity, "Transform");
      if (!option || !transform) continue;

      const ownerTransform = world.getComponent(option.owner, "Transform");
      const ownerInput = world.getComponent(option.owner, "Input");
      const ownerHealth = world.getComponent(option.owner, "Health");
      const ownerPower = world.getComponent(option.owner, "ShmupPower");
      if (!ownerTransform) continue;

      const ownerAlive = !gameOver && (ownerHealth?.current ?? 1) > 0;
      const tick = option.tick + 1;
      const offset = optionOrbitOffset(
        tick,
        option.index,
        config.OPTION_ORBIT_RADIUS ?? 44,
        config.OPTION_ORBIT_ANGLE_PER_TICK ?? Math.PI / 60
      );

      const shooting = ownerAlive
        && (Boolean(inputState?.buttons?.shoot)
          || (ownerInput ? hasInputAction(ownerInput.actions, "shoot") : false)
          || (touchState ? touchState.getButton("shoot") || touchState.getButton("fire") : false));

      const density = getShotDensity(ownerPower?.level ?? 1, config);
      let cooldown = option.cooldownTicksRemaining;
      if (!shooting || density.optionStreamsPerOption <= 0) {
        cooldown = 0;
      } else if (cooldown > 0) {
        cooldown -= 1;
      }
      if (shooting && cooldown <= 0 && density.optionStreamsPerOption > 0) {
        const streamOffsets = density.optionStreamsPerOption === 1
          ? [0]
          : density.optionStreamsPerOption === 2
            ? [-5, 5]
            : Array.from({ length: density.optionStreamsPerOption }, (_, i) => (i - (density.optionStreamsPerOption - 1) / 2) * 5);
        for (const streamOffset of streamOffsets) {
          // ADR-011 §3 (ST-094A): at the 128 player-bullet cap the spawn is
          // deterministically rejected (undefined) and simply skipped.
          tryCreatePlayerBullet(world, ownerTransform.x + offset.x + streamOffset, ownerTransform.y + offset.y, pool);
        }
        cooldown = Math.max(1, density.optionCooldownTicks);
      }

      world.mutateComponent(entity, "ShmupOption", (o) => {
        o.tick = tick;
        o.cooldownTicksRemaining = cooldown;
      });
      world.mutateComponent(entity, "Transform", (t) => {
        t.x = ownerTransform.x + offset.x;
        t.y = ownerTransform.y + offset.y;
        t.dirty = true;
      });
      world.mutateComponent(entity, "Render", (r) => {
        r.visible = ownerAlive;
      });
    }
  }
}
