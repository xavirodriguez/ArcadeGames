import { World } from "../ecs/World";
import { Component } from "../ecs/Component";
import { Entity, ReclaimableComponent, ReleaseContext, ComponentSetReleaseContext } from "../ecs/CoreComponents";
import { ObjectPool } from "./ObjectPool";
import { createDeferredEntity } from "../ecs/EntityHelpers";

/**
 * Generic ComponentSetPool that manages a pool of component sets.
 *
 * @remarks
 * **Reconstructible Cache Contract ("Reconstructible in 1 tick")**:
 * The internal `pool` (ObjectPool) and `activeEntities` tracking set are un-serialized transient memory structures
 * designed to minimize GC pressure during high-frequency entity lifecycle operations.
 * Optional `maxSize` is forwarded to the underlying ObjectPool so idle sets cannot grow without bound.
 * Upon `world.restore(snapshot)`, active entities with `Reclaimable` components automatically re-register
 * into `activeEntities` during their next release cycle without throwing double-release errors or producing state hash divergence.
 *
 * @public
 */
export class ComponentSetPool<T extends Record<string, Component>> {
  private pool: ObjectPool<T>;
  private keyToType: Record<string, string>;
  private readonly activeEntities = new Set<Entity>();
  // Tracks entities that have been released but not yet re-acquired, so a second
  // release (from another system in the same tick) is an idempotent no-op.
  private readonly releasedEntities = new Set<Entity>();

  /**
   * @param factory - Creates a new set of component objects.
   * @param reset - Resets component data before an entity is returned to the pool.
   * @param initialSize - Number of entities to pre-allocate (clamped to maxSize when set).
   * @param maxSize - Optional cap on idle component sets in the underlying ObjectPool.
   */
  constructor(
    factory: () => T,
    reset: (data: T) => void,
    initialSize: number = 0,
    maxSize?: number
  ) {
    this.pool = new ObjectPool<T>(factory, reset, initialSize, maxSize);

    // Capture the mapping from keys in T to ECS component types
    const template = factory();
    this.keyToType = {};
    for (const key in template) {
      this.keyToType[key] = template[key].type;
    }
    // Optimization: Feed the template used for mapping back into the pool
    this.pool.release(template);
  }

  /**
   * Acquires an entity and attaches the pooled components.
   * Returns both the entity ID and the component set for custom initialization.
   *
   * @param world - The ECS world.
   * @returns An object containing the new entity ID and the component set.
   */
  public acquire(world: World): { entity: Entity; components: T } {
    const components = this.pool.acquire();

    const { entity, add } = createDeferredEntity(world);
    this.activeEntities.add(entity);
    this.releasedEntities.delete(entity);

    for (const key in components) {
      const comp = components[key];
      // Reclaimable components are resolved via poolId in World.reclaimEntity;
      // no onReclaim mutation is needed (and the pooled component may be frozen).
      add(comp as T[keyof T] & { type: keyof T & string });
    }

    return { entity, components };
  }

  private handleInvalidRelease(entity: Entity): void {
    const message = `Double release or foreign entity detected: entity=${entity}, pool=ComponentSetPool`;

    if (process.env.NODE_ENV !== "production") {
      throw new Error(message);
    }

    console.warn(message);
  }

  /**
   * Releases an entity's components back to the pool.
   * NOTE: This does NOT remove the entity from the world. The caller is responsible
   * for calling world.removeEntity(entity) after notifying the pool.
   *
   * @param context - The release context containing world, entity and optional container.
   */
  public release(context: ComponentSetReleaseContext<T>): void {
    const { world, entity, container } = context;

    if (!this.activeEntities.has(entity)) {
      if (this.releasedEntities.has(entity)) {
        // Already released: idempotent no-op.
        return;
      }
      const reclaimable = world && typeof world.getComponent === "function"
        ? (world.getComponent(entity, "Reclaimable" as Extract<keyof import("../ecs/CoreComponents").CoreComponentRegistry, string>) as unknown as ReclaimableComponent | undefined)
        : undefined;

      if (reclaimable && typeof world.isAlive === "function" && world.isAlive(entity)) {
        // Entity was restored from snapshot during resimulation/rollback
        this.activeEntities.add(entity);
      } else {
        this.handleInvalidRelease(entity);
        return;
      }
    }

    this.activeEntities.delete(entity);
    this.releasedEntities.add(entity);

    const components = container || ({} as T);
    let allFound = true;

    for (const key in this.keyToType) {
      const type = this.keyToType[key];
      // Use getMutableComponent to avoid mutation proxy when releasing/resetting components
      const comp = world.getMutableComponent(entity, type);
      if (comp) {
        components[key as keyof T] = comp as T[keyof T];
      } else {
        allFound = false;
        break;
      }
    }

    if (allFound) {
      this.pool.release(components);
    }
  }

  /**
   * Clears the underlying pool and active tracking.
   */
  public clear(): void {
    this.pool.clear();
    this.activeEntities.clear();
  }

  /**
   * Returns the number of available entity component sets in the pool.
   */
  public get size(): number {
    return this.pool.size;
  }

  /**
   * Configured idle capacity limit from the underlying ObjectPool, or undefined when unbounded.
   */
  public get capacity(): number | undefined {
    return this.pool.capacity;
  }
}
