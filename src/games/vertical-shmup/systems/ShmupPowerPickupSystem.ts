import { System, World, WorldUtils } from "@arcadekernel/core";
import { ShmupComponentRegistry, ShmupEventRegistry } from "../types/ShmupTypes";
import { grantPlayerPower } from "../EntityFactory";

/** Proximity (world units) at which a drifting carrier pickup is collected. */
export const SHMUP_POWER_PICKUP_RADIUS = 24;

/**
 * Stateless carrier-pickup collection (ST-093A): when the player comes within
 * pickup radius of a `ShmupPowerPickup`, grant its power through the ST-092A
 * `grantPlayerPower` seam (+1P per authored carrier pickup) and reclaim the
 * pickup. Registered only in slice mode, after enemy-death processing, so a
 * pickup dropped this tick can be collected from the next tick onward. All
 * state lives on components (`ShmupPowerPickup`, `ShmupPower`); no system
 * fields, no RNG.
 */
export class ShmupPowerPickupSystem extends System<ShmupComponentRegistry, ShmupEventRegistry> {
  update(world: World<ShmupComponentRegistry, ShmupEventRegistry>, _deltaTime: number): void {
    if (world.getResource("IsPaused") === true) return;
    const player = world.query("ShmupPlayer", "Transform", "ShmupPower")[0];
    if (player === undefined) return;
    const playerTransform = world.getComponent(player, "Transform");
    if (!playerTransform) return;

    for (const entity of world.query("ShmupPowerPickup", "Transform")) {
      const pickup = world.getComponent(entity, "ShmupPowerPickup");
      const transform = world.getComponent(entity, "Transform");
      if (!pickup || !transform) continue;
      const dx = transform.x - playerTransform.x;
      const dy = transform.y - playerTransform.y;
      if (dx * dx + dy * dy > SHMUP_POWER_PICKUP_RADIUS * SHMUP_POWER_PICKUP_RADIUS) continue;

      const result = grantPlayerPower(world, player, pickup.amount);
      world.getEventBus()?.emitDeferred("shmup:power_pickup", {
        amount: pickup.amount,
        powerCount: result?.powerCount ?? 0
      });
      WorldUtils.removeOrReclaim(world, entity);
    }
  }
}
