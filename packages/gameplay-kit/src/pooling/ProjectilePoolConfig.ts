import {
  CircleShape,
  ShapeType,
  ProjectileParams,
  BoundaryComponent,
  World,
  Entity
} from "@tiny-aster/core";
import { DamageComponent, FactionComponent } from "../combat";
import {
  createBasePooledComponents,
  unfreezePoolData,
  resetBasePooledComponents,
  initBasePooledComponents,
  PooledDataView
} from "./PoolComponentHelpers";

export interface ProjectilePoolConfigDefaults<
  TParams extends ProjectileParams = ProjectileParams,
  TData extends Record<string, unknown> = Record<string, unknown>
> {
  shape: string;
  layer: number;
  mask: number;
  poolId: string;
  damageCategory: string;
  faction: "player" | "enemy";
  isTrigger?: boolean;
  order?: number;
  bulletType?: string;
  boundary?: BoundaryComponent;
  extraComponents?: (data: TData, params: TParams, world: World, entity: Entity) => void;
  resetExtraComponents?: (data: TData) => void;
}

/**
 * Creates a reusable ProjectilePool configuration object for initializing standard arcade projectiles.
 *
 * @param defaults - Projectile configuration options.
 * @returns Object with factory, reset, and initializer hooks for `ProjectilePool`.
 * @public
 */
export function createProjectilePoolConfig<
  TParams extends ProjectileParams = ProjectileParams,
  TData extends Record<string, unknown> = Record<string, unknown>
>(
  defaults: ProjectilePoolConfigDefaults<TParams, TData>
) {
  const isTrigger = defaults.isTrigger ?? false;
  const order = defaults.order ?? 2;

  return {
    factory: () => {
      const base: Record<string, unknown> = {
        ...createBasePooledComponents({
          shape: defaults.shape,
          order,
          isTrigger,
          poolId: defaults.poolId,
          colliderEnabled: true,
          layer: defaults.layer,
          mask: defaults.mask
        }),
        damage: {
          type: "Damage",
          amount: 1,
          category: defaults.damageCategory,
          friendlyFire: false,
          consumption: "destroy-entity"
        } as DamageComponent,
        faction: {
          type: "Faction",
          faction: defaults.faction,
          value: defaults.faction
        } as FactionComponent
      };

      if (defaults.bulletType) {
        base.bullet = { type: defaults.bulletType };
      }
      if (defaults.boundary) {
        base.boundary = { ...defaults.boundary };
      }

      return base as TData;
    },

    reset: (data: PooledDataView<TData>) => {
      unfreezePoolData(data, ["position", "velocity", "render", "collider", "ttl", "bullet", "boundary"]);
      resetBasePooledComponents(data);

      data.position.rotation = 0;
      data.position.worldRotation = 0;
      data.velocity.angularVelocity = 0;

      data.render.shape = defaults.shape;
      data.render.size = 0;
      data.render.color = "";
      data.render.rotation = 0;
      data.render.visible = true;
      data.render.opacity = 1;

      if (data.collisionEvents) {
        data.collisionEvents.collisions.length = 0;
        data.collisionEvents.activeTriggers.length = 0;
        data.collisionEvents.triggersEntered.length = 0;
        data.collisionEvents.triggersExited.length = 0;
      }

      if (defaults.resetExtraComponents) {
        defaults.resetExtraComponents(data);
      }
    },

    initializer: (data: PooledDataView<TData>, p: TParams, world: World, entity: Entity) => {
      unfreezePoolData(data, ["position", "velocity", "render", "collider", "ttl", "bullet", "boundary"]);
      initBasePooledComponents(data, p);

      data.render.visible = true;
      data.render.opacity = 1;

      if (data.collider.shape.type === ShapeType.Circle) {
        (data.collider.shape as CircleShape).radius = p.size;
      }

      if (defaults.extraComponents) {
        defaults.extraComponents(data, p, world, entity);
      }
    }
  };
}
