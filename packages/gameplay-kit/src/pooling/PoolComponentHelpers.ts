import {
  TransformComponent,
  VelocityComponent,
  RenderComponent,
  ColliderComponent,
  CircleShape,
  ShapeType,
  CollisionEventsComponent,
  ReclaimableComponent,
  TTLComponent,
  ProjectileParams
} from "@tiny-aster/core";

export interface BasePooledComponentOptions {
  shape: string;
  order: number;
  isTrigger: boolean;
  poolId: string;
  colliderEnabled: boolean;
  layer?: number;
  mask?: number;
}

/**
 * Creates the shared base ECS component record for pooled particles and projectiles.
 */
export function createBasePooledComponents(
  options: BasePooledComponentOptions
): Record<string, unknown> {
  return {
    position: {
      type: "Transform",
      x: 0,
      y: 0,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      worldX: 0,
      worldY: 0,
      worldRotation: 0,
      worldScaleX: 1,
      worldScaleY: 1,
      dirty: false
    } as TransformComponent,
    velocity: {
      type: "Velocity",
      vx: 0,
      vy: 0,
      angularVelocity: 0
    } as VelocityComponent,
    render: {
      type: "Render",
      shape: options.shape,
      size: 0,
      color: "",
      rotation: 0,
      visible: true,
      opacity: 1,
      order: options.order,
      hitFlashFrames: 0,
      angularVelocity: 0
    } as RenderComponent,
    collider: {
      type: "Collider",
      shape: { type: ShapeType.Circle, radius: 0 } as CircleShape,
      layer: options.layer ?? 0,
      mask: options.mask ?? 0,
      offsetX: 0,
      offsetY: 0,
      isTrigger: options.isTrigger,
      enabled: options.colliderEnabled
    } as ColliderComponent,
    ttl: {
      type: "TTL",
      remaining: 0,
      timeLeft: 0
    } as TTLComponent,
    reclaimable: {
      type: "Reclaimable",
      poolId: options.poolId,
      poolName: options.poolId
    } as ReclaimableComponent,
    collisionEvents: {
      type: "CollisionEvents",
      collisions: [],
      activeTriggers: [],
      triggersEntered: [],
      triggersExited: []
    } as CollisionEventsComponent
  };
}

/**
 * Shallow-clones any frozen component entries on a pooled entity before mutation.
 */
export function unfreezePoolData(
  data: Record<string, Record<string, unknown> | undefined>,
  keys: readonly string[]
): void {
  for (const key of keys) {
    const entry = data[key];
    if (entry && Object.isFrozen(entry)) {
      data[key] = { ...entry };
    }
  }
}

/**
 * Resets common transform, velocity, and TTL fields on a pooled entity.
 */
export function resetBasePooledComponents(
  data: Record<string, any>
): void {
  data.position.x = 0;
  data.position.y = 0;
  data.position.worldX = 0;
  data.position.worldY = 0;
  data.position.dirty = true;

  data.velocity.vx = 0;
  data.velocity.vy = 0;

  data.ttl.remaining = 0;
  data.ttl.timeLeft = 0;
}

/**
 * Initializes common transform, velocity, render, and TTL fields on a pooled entity.
 */
export function initBasePooledComponents(
  data: Record<string, any>,
  params: ProjectileParams
): void {
  data.position.x = params.x;
  data.position.y = params.y;
  data.position.worldX = params.x;
  data.position.worldY = params.y;
  data.position.dirty = true;

  data.velocity.vx = params.dx;
  data.velocity.vy = params.dy;

  data.render.size = params.size;
  data.render.color = params.color;

  data.ttl.remaining = params.ttl;
  data.ttl.timeLeft = params.ttl;
}
