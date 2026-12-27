import { System, World, getWorldSize } from "@arcadekernel/core";
import type {
  AsteroidsBlueprintMap,
  AsteroidsComponentRegistry,
  AsteroidsEventRegistry,
} from "../types/AsteroidRegistry";

export function handleAsteroidVariantDestroyed(
  world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry, AsteroidsBlueprintMap>,
  ev: { entity: number; size: "large" | "medium" | "small"; x?: number; y?: number }
): void {
  const variantComp = world.getComponent(ev.entity, "AsteroidVariant");
  if (!variantComp) return;

  const worldSize = getWorldSize(world);
  const x = ev.x ?? worldSize.width * 0.5;
  const y = ev.y ?? worldSize.height * 0.5;

  if (variantComp.variant === "crystal") {
    const gs = world.query("GameState")[0];
    if (gs !== undefined) {
      world.mutateComponent(gs, "GameState", (s) => {
        s.score += 75;
      });
    }
    if (!world.isReSimulating) {
      world.getEventBus().emit("sector:variant_effect", { variant: "crystal", x, y });
    }
  } else if (variantComp.variant === "volatile") {
    const blastRadiusSq = 110 * 110;
    for (const otherId of world.query("Asteroid", "Transform")) {
      if (otherId === ev.entity) continue;
      const ot = world.getComponent(otherId, "Transform");
      if (!ot) continue;
      const dx = ot.x - x;
      const dy = ot.y - y;
      if (dx * dx + dy * dy <= blastRadiusSq) {
        const ov = world.getMutableComponent(otherId, "AsteroidVariant");
        if (ov && ov.hp > 1) {
          ov.hp -= 1;
        } else {
          world.commands.removeEntity(otherId);
        }
      }
    }
    if (!world.isReSimulating) {
      world.getEventBus().emit("sector:variant_effect", { variant: "volatile", x, y });
    }
  } else if (variantComp.variant === "swarm" && variantComp.tier >= 2) {
    for (let i = 0; i < 2; i++) {
      const angle = world.gameplayRandom.nextFloat() * Math.PI * 2;
      const speed = 130 + world.gameplayRandom.nextFloat() * 50;
      const childId = world.reserveEntityId();
      world.commands.spawnFromBlueprintForEntity(childId, "asteroid", {
        x,
        y,
        size: "small",
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
      });
      world.commands.addComponent(childId, {
        type: "AsteroidVariant",
        variant: "swarm",
        hp: 1,
        maxHp: 1,
        tier: 1,
      });
    }
    if (!world.isReSimulating) {
      world.getEventBus().emit("sector:variant_effect", { variant: "swarm", x, y });
    }
  }
}

/**
 * Applies variant behaviors (metal armor, crystal bonus, volatile chain blast,
 * swarm mini-splits) for asteroids tagged with `AsteroidVariant`.
 * Stateless: all state lives in ECS components.
 */
export class AsteroidVariantSystem extends System<
  AsteroidsComponentRegistry,
  AsteroidsEventRegistry
> {
  public override update(
    _world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>,
    _deltaTime: number
  ): void {
    // Event-driven via handleAsteroidVariantDestroyed bound on world.getEventBus()
  }
}

/**
 * Resolves a metal asteroid hit: returns true if the hit was absorbed by armor
 * (hp decremented), false if the asteroid should be destroyed.
 */
export function absorbMetalAsteroidHit(
  world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry, AsteroidsBlueprintMap>,
  entity: number
): boolean {
  const variant = world.getMutableComponent(entity, "AsteroidVariant");
  if (!variant || variant.variant !== "metal" || variant.hp <= 1) {
    return false;
  }
  variant.hp -= 1;
  return true;
}
