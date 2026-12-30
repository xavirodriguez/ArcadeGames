import {
  System,
  type World,
  type ComponentRegistry,
  type EventRegistry,
  type TransformComponent,
} from "@arcadekernel/core";
import type { BeltActorStateComponent, BeltBodyComponent } from "./BeltComponents";

/**
 * Configuration options for {@link SoftSeparationSystem}.
 * @public
 */
export interface SoftSeparationOptions {
  /** Strength multiplier applied per second to overlapping actors (default `10`). */
  readonly stiffness?: number;
  /** Maximum positional push per tick in pixels (default `6`). */
  readonly maxStepPush?: number;
}

/**
 * Elliptical `(x, z)` soft separation weighted by `BeltBody.weight` (`SystemPhase.Simulation`).
 *
 * @remarks
 * Prevents enemies and players from stacking onto identical ground coordinates while
 * keeping movement organic and deterministic. Entities in `"grabbed"` or `"dead"` actions
 * are excluded.
 * @public
 */
export class SoftSeparationSystem<
  TComponents extends ComponentRegistry = ComponentRegistry,
  TEvents extends EventRegistry = EventRegistry
> extends System<TComponents, TEvents> {
  private readonly stiffness: number;
  private readonly maxStepPush: number;

  constructor(options: SoftSeparationOptions = {}) {
    super();
    this.stiffness = options.stiffness ?? 10;
    this.maxStepPush = options.maxStepPush ?? 6;
  }

  public update(world: World<TComponents, TEvents>, deltaTime: number): void {
    if (world.getResource("IsPaused") === true || deltaTime <= 0) return;

    const bodyKey = "BeltBody" as Extract<keyof TComponents, string>;
    const transformKey = "Transform" as Extract<keyof TComponents, string>;
    const stateKey = "BeltActorState" as Extract<keyof TComponents, string>;
    const deadKey = "Dead" as Extract<keyof TComponents, string>;

    const entities = world.query(bodyKey, transformKey);
    const len = entities.length;
    if (len < 2) return;

    for (let i = 0; i < len; i++) {
      const a = entities[i];
      if (world.hasComponent(a, deadKey)) continue;
      const stateA = world.getComponent(a, stateKey) as unknown as
        | BeltActorStateComponent
        | undefined;
      if (stateA && (stateA.action === "dead" || stateA.action === "grabbed")) continue;

      const bodyA = world.getComponent(a, bodyKey) as unknown as BeltBodyComponent | undefined;
      const tA = world.getMutableComponent(a, transformKey) as unknown as
        | TransformComponent
        | undefined;
      if (!bodyA || !tA) continue;

      for (let j = i + 1; j < len; j++) {
        const b = entities[j];
        if (world.hasComponent(b, deadKey)) continue;
        const stateB = world.getComponent(b, stateKey) as unknown as
          | BeltActorStateComponent
          | undefined;
        if (stateB && (stateB.action === "dead" || stateB.action === "grabbed")) continue;

        const bodyB = world.getComponent(b, bodyKey) as unknown as BeltBodyComponent | undefined;
        const tB = world.getMutableComponent(b, transformKey) as unknown as
          | TransformComponent
          | undefined;
        if (!bodyB || !tB) continue;

        const rx = bodyA.radiusX + bodyB.radiusX;
        const rz = bodyA.radiusZ + bodyB.radiusZ;
        if (rx <= 0 || rz <= 0) continue;

        let dx = tB.x - tA.x;
        let dz = tB.y - tA.y;

        // Deterministic tie-breaker when centers coincide exactly
        if (dx === 0 && dz === 0) {
          dx = a < b ? -0.5 : 0.5;
        }

        const nx = dx / rx;
        const nz = dz / rz;
        const normDistSq = nx * nx + nz * nz;
        if (normDistSq >= 1 || normDistSq <= 0) continue;

        const normDist = Math.sqrt(normDistSq);
        const overlap = 1 - normDist;
        const totalWeight = Math.max(0.01, bodyA.weight + bodyB.weight);
        const ratioA = bodyB.weight / totalWeight;
        const ratioB = bodyA.weight / totalWeight;

        const pushFactor = Math.min(this.maxStepPush, overlap * this.stiffness * deltaTime * 20);
        const pushX = (nx / normDist) * pushFactor;
        const pushZ = (nz / normDist) * pushFactor * (rz / rx);

        tA.x -= pushX * ratioA;
        tA.y = Math.max(bodyA.zMin, Math.min(bodyA.zMax, tA.y - pushZ * ratioA));
        tA.dirty = true;

        tB.x += pushX * ratioB;
        tB.y = Math.max(bodyB.zMin, Math.min(bodyB.zMax, tB.y + pushZ * ratioB));
        tB.dirty = true;
      }
    }
  }
}
