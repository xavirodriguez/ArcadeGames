import {
  World,
  Entity,
  ShapeType,
  ProjectilePool,
  ProjectileParams,
  ProjectileComponents,
  PrefabConfig
} from "@arcadekernel/core";
import { CollisionLayers, createProjectilePoolConfig, SharedParticlePool } from "@arcadekernel/gameplay-kit";
import { GEOMETRY_WARS_VISUAL_TOKENS } from "./types/GeometryWarsVisualTokens";

/**
 * Builds the GWBulletPool configuration, wrapping the shared projectile-pool
 * defaults with a factory typed to the engine's canonical pooled projectile
 * component set. The shared initializer already adds the Damage and Faction
 * components required by the combat pipeline.
 */
function createGWBulletPoolConfig(): PrefabConfig<ProjectileComponents, ProjectileParams> {
  const base = createProjectilePoolConfig({
    shape: "gw_bullet",
    layer: CollisionLayers.PROJECTILE,
    mask: CollisionLayers.ENEMY,
    poolId: "GWBulletPool",
    damageCategory: "player_bullet",
    faction: "player",
    isTrigger: true,
    order: 2,
    extraComponents: (data, p: ProjectileParams) => {
      data.position.rotation = p.shape ? parseFloat(p.shape) : 0;
      data.position.worldRotation = data.position.rotation;

      data.render.color = p.color || GEOMETRY_WARS_VISUAL_TOKENS.bullet;
      data.render.rotation = data.position.rotation;

      if (data.collider.shape.type === ShapeType.Circle) {
        data.collider.shape.radius = p.size / 2;
      }
    }
  });

  return {
    ...base,
    factory: () => base.factory() as ProjectileComponents,
    reset: (data: ProjectileComponents) => base.reset(data),
    initializer: (data: ProjectileComponents, params: ProjectileParams, world: World, entity: Entity) =>
      base.initializer(data, params, world, entity)
  };
}

/**
 * Standardized GWBulletPool for Geometry Wars.
 * Extends the engine's ProjectilePool to leverage high-performance entity reuse.
 * @public
 */
export class GWBulletPool extends ProjectilePool<ProjectileComponents, ProjectileParams> {
  constructor() {
    super(createGWBulletPoolConfig());
  }

  public acquireBullet(world: World, x: number, y: number, dx: number, dy: number, size: number, color: string, ttl: number, rotation: number): Entity {
    return this.acquire(world, { x, y, dx, dy, size, color, ttl, shape: rotation.toString() });
  }
}

/**
 * Standardized GWParticlePool for Geometry Wars.
 * Extends SharedParticlePool for cross-game consistency.
 * @public
 */
export class GWParticlePool extends SharedParticlePool {
  constructor() {
    super({
      poolId: "GWParticlePool",
      shape: "gw_particle",
      order: 3,
      isTrigger: true
    });
  }
}