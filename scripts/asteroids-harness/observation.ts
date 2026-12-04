import { World } from "@tiny-aster/core";
import type { AsteroidsComponentRegistry, AsteroidsEventRegistry } from "../../src/games/asteroids/types/AsteroidRegistry";
import type { AsteroidConfig } from "../../src/games/asteroids/types/AsteroidConfigSchema";
import type { ShipComponent } from "../../src/games/asteroids/types/AsteroidTypes";
import type { PlayerInventoryComponent, MagneticCollectorComponent } from "../../src/games/asteroids/types/EconomyTypes";
import type { UfoComponent } from "../../src/games/asteroids/types/AsteroidTypes";
import type { CollectibleResourceComponent } from "../../src/games/asteroids/types/EconomyTypes";
import type { ActiveMissionState } from "../../src/games/shared/missions/MissionTypes";
import type { Observation, ShipObservation, AsteroidObservation, UfoObservation, DropObservation, InventoryObservation, MissionObservation } from "./types";

/** Default asteroid radii matching the hardcoded values in AsteroidCollisionSystem/EntityFactory. */
const ASTEROID_RADIUS: Record<"large" | "medium" | "small", number> = {
  large: 40,
  medium: 20,
  small: 10,
};

/** Builds a read-only Observation from the current World state. */
export function buildObservation(
  world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>,
  game: { isGameOver(): boolean; getGameState(): { score: number; level: number } }
): Observation {
  const tick = world.tick;
  const config = world.getResource<AsteroidConfig>("GameConfig");
  const gameState = game.getGameState();

  // Ship / LocalPlayer
  const shipEntities = world.query("LocalPlayer", "Transform", "Velocity", "Ship");
  let ship: ShipObservation | undefined;
  let inventory: InventoryObservation | undefined;

  if (shipEntities.length > 0) {
    const e = shipEntities[0];
    const transform = world.getComponent(e, "Transform");
    const velocity = world.getComponent(e, "Velocity");
    const shipComp = world.getComponent(e, "Ship") as ShipComponent | undefined;
    const invComp = world.getComponent(e, "PlayerInventory") as PlayerInventoryComponent | undefined;

    if (transform && velocity) {
      ship = {
        entity: e,
        x: transform.x,
        y: transform.y,
        rotation: transform.rotation,
        vx: velocity.vx,
        vy: velocity.vy,
        hyperspaceCooldownSec: shipComp?.hyperspaceCooldownRemaining ?? 0,
        shootCooldownSec: shipComp?.shootCooldownRemaining ?? 0,
      };
    }
    if (invComp) {
      inventory = {
        energy: invComp.energy,
        maxEnergy: invComp.maxEnergy,
        minerals: invComp.minerals,
        components: invComp.components,
        activeUpgrades: invComp.activeUpgrades,
      };
    }
  }

  // Asteroids
  const asteroidEntities = world.query("Asteroid", "Transform", "Velocity");
  const asteroids: AsteroidObservation[] = [];
  for (const e of asteroidEntities) {
    const transform = world.getComponent(e, "Transform");
    const velocity = world.getComponent(e, "Velocity");
    const asteroid = world.getComponent(e, "Asteroid") as { size: string } | undefined;
    if (transform && velocity && asteroid) {
      const size = asteroid.size as "large" | "medium" | "small";
      asteroids.push({
        entity: e,
        size,
        x: transform.x,
        y: transform.y,
        vx: velocity.vx,
        vy: velocity.vy,
        angularVelocity: velocity.angularVelocity ?? 0,
        radius: ASTEROID_RADIUS[size] ?? 10,
      });
    }
  }

  // UFOs
  const ufoEntities = world.query("Ufo", "Transform", "Velocity");
  const ufos: UfoObservation[] = [];
  for (const e of ufoEntities) {
    const transform = world.getComponent(e, "Transform");
    const velocity = world.getComponent(e, "Velocity");
    const ufo = world.getComponent(e, "Ufo") as UfoComponent | undefined;
    if (transform && velocity && ufo) {
      ufos.push({
        entity: e,
        size: ufo.size,
        x: transform.x,
        y: transform.y,
        vx: velocity.vx,
        vy: velocity.vy,
      });
    }
  }

  // Resource pickups
  const dropEntities = world.query("CollectibleResource", "Transform", "Velocity");
  const drops: DropObservation[] = [];
  for (const e of dropEntities) {
    const transform = world.getComponent(e, "Transform");
    const velocity = world.getComponent(e, "Velocity");
    const res = world.getComponent(e, "CollectibleResource") as CollectibleResourceComponent | undefined;
    if (transform && velocity && res && !res.isCollected) {
      drops.push({
        entity: e,
        resourceType: res.resourceType,
        amount: res.amount,
        x: transform.x,
        y: transform.y,
        vx: velocity.vx,
        vy: velocity.vy,
        lifetimeTicks: res.lifetimeTicks,
      });
    }
  }

  // Active mission
  const missionResource = world.getResource<ActiveMissionState>("ActiveMission");
  let activeMission: MissionObservation | undefined;
  if (missionResource && !missionResource.completed && !missionResource.failed) {
    activeMission = {
      id: missionResource.id,
      title: missionResource.title,
      description: missionResource.description,
      completed: missionResource.completed,
      failed: missionResource.failed,
      currentCount: missionResource.currentCount,
      targetCount: missionResource.targetCount,
      currentTimer: missionResource.currentTimer,
      targetTimer: missionResource.targetTimer,
    };
  }

  return {
    tick,
    simTimeSec: tick / 60,
    isGameOver: game.isGameOver(),
    ship,
    asteroids,
    ufos,
    drops,
    inventory,
    activeMission,
    config: config as Readonly<AsteroidConfig>,
  };
}

/**
 * Computes the shortest toroidal vector from (x1,y1) to (x2,y2)
 * given world dimensions. Returns { dx, dy, dist }.
 */
export function toroidalDelta(
  x1: number, y1: number,
  x2: number, y2: number,
  worldWidth: number, worldHeight: number
): { dx: number; dy: number; dist: number } {
  let dx = x2 - x1;
  let dy = y2 - y1;
  dx = ((dx + worldWidth / 2) % worldWidth + worldWidth) % worldWidth - worldWidth / 2;
  dy = ((dy + worldHeight / 2) % worldHeight + worldHeight) % worldHeight - worldHeight / 2;
  const dist = Math.hypot(dx, dy);
  return { dx, dy, dist };
}

/** Normalizes angle to [-PI, PI]. */
export function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}