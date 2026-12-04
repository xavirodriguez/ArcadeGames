import { World } from "@tiny-aster/core";
import type { AsteroidsComponentRegistry, AsteroidsEventRegistry } from "../../src/games/asteroids/types/AsteroidRegistry";
import type { AsteroidConfig } from "../../src/games/asteroids/types/AsteroidConfigSchema";
import type { RogueliteUpgradeDefinition, MagneticCollectorComponent } from "../../src/games/asteroids/types/EconomyTypes";
import { ROGUELITE_UPGRADES } from "../../src/games/asteroids/economy/UpgradeCatalog";
import { purchaseRogueliteUpgrade } from "../../src/games/asteroids/economy/UpgradeApplier";
import type { BuyPolicy, MagnetPolicy, Observation, RunConfig } from "./types";

/**
 * Purchase policies.
 * Called once per second of simulated time (when obs.tick % 60 === 0 and obs.tick > 0).
 * Returns upgradeId to purchase, or null.
 */
export function createBuyPolicy(policy: BuyPolicy): (obs: Observation, world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>, playerEntity: number) => string | null {
  switch (policy) {
    case "none":
      return () => null;

    case "cheapest-affordable":
      return (obs, world, playerEntity) => {
        if (!obs.inventory) return null;

        // Filter upgrades that don't require components and aren't already owned
        const affordable: Array<{ id: string; cost: number }> = [];
        for (const [id, upg] of Object.entries(ROGUELITE_UPGRADES)) {
          if (obs.inventory.activeUpgrades.includes(id)) continue;
          const costMinerals = upg.cost.minerals ?? 0;
          const costComponents = upg.cost.components ?? 0;
          if (costComponents > 0) continue; // only mineral-only upgrades
          if (obs.inventory.minerals >= costMinerals) {
            affordable.push({ id, cost: costMinerals });
          }
        }

        if (affordable.length === 0) return null;
        affordable.sort((a, b) => a.cost - b.cost);
        return affordable[0].id;
      };

    default:
      return () => null;
  }
}

/**
 * Magnet policies.
 * Mutates the MagneticCollector component mode each tick based on policy.
 */
export function applyMagnetPolicy(
  policy: MagnetPolicy,
  obs: Observation,
  world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>,
  playerEntity: number
): void {
  const collector = world.getMutableComponent(playerEntity, "MagneticCollector") as
    | MagneticCollectorComponent
    | undefined;
  if (!collector) return;

  switch (policy) {
    case "off":
      collector.mode = "off";
      break;
    case "always-active":
      collector.mode = "active";
      break;
    case "bot-decides":
      // Active if any drop within 2x baseRadius ahead of ship; else off
      if (!obs.ship || obs.drops.length === 0) {
        collector.mode = "off";
        break;
      }
      const baseRadius = collector.baseRadius;
      const threshold = baseRadius * 2;
      let activate = false;
      for (const drop of obs.drops) {
        const dx = drop.x - obs.ship!.x;
        const dy = drop.y - obs.ship!.y;
        // Simple distance check (non-toroidal is fine for magnet range < world/2)
        if (Math.hypot(dx, dy) < threshold) {
          activate = true;
          break;
        }
      }
      collector.mode = activate ? "active" : "off";
      break;
  }
}

/**
 * Attempts to purchase an upgrade using the game's API.
 * Returns true if purchase succeeded.
 */
export function tryPurchase(
  world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>,
  playerEntity: number,
  upgradeId: string
): boolean {
  return purchaseRogueliteUpgrade(world, playerEntity, upgradeId);
}

/**
 * Returns the list of mineral-only upgrades (achievable without components).
 */
export function getMineralOnlyUpgrades(): RogueliteUpgradeDefinition[] {
  return Object.values(ROGUELITE_UPGRADES).filter(u => (u.cost.components ?? 0) === 0);
}