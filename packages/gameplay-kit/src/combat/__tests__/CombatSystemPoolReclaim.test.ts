import {
  World,
  SystemPhase,
  EventBus,
  CoreComponentRegistry,
  CoreEvents,
  EventRegistry,
  TransformComponent,
  HealthComponent,
  CollisionEventsComponent,
  ComponentSetPool,
} from "@tiny-aster/core";
import { CombatSystem } from "../systems/CombatSystem";
import { CombatHitEvent, CombatDeathEvent } from "../types/CombatTypes";
import { DamageComponent, FactionComponent } from "../../index";

interface TestCombatComponentRegistry extends CoreComponentRegistry {
  Damage: DamageComponent;
  Faction: FactionComponent;
}

interface TestCombatEventRegistry extends CoreEvents, EventRegistry {
  "combat:hit": CombatHitEvent;
  "combat:death": CombatDeathEvent;
}

describe("CombatSystem pooled bullet reclaim (regression)", () => {
  it("does not double-release a pooled bullet that hits multiple targets in one tick", () => {
    const world = new World<TestCombatComponentRegistry, TestCombatEventRegistry>();
    const eventBus = new EventBus<TestCombatEventRegistry>();
    world.setResource("EventBus", eventBus);

    const factory = () => ({
      transform: { type: "Transform", x: 0, y: 0 } as TransformComponent,
      damage: {
        type: "Damage",
        amount: 1,
        category: "player_bullet",
        friendlyFire: false,
        consumption: "destroy-entity",
      } as DamageComponent,
      faction: { type: "Faction", faction: "player", value: "player" } as FactionComponent,
      reclaimable: { type: "Reclaimable", poolId: "BulletPool", poolName: "BulletPool" },
      collisionEvents: {
        type: "CollisionEvents",
        collisions: [],
        activeTriggers: [],
        triggersEntered: [],
        triggersExited: [],
      } as CollisionEventsComponent,
    });
    const reset = (data: any) => {
      data.transform.x = 0;
      data.transform.y = 0;
      data.collisionEvents.collisions = [];
    };
    const pool = new ComponentSetPool(factory, reset, 1);
    world.setResource("BulletPool", pool);

    const combatSystem = new CombatSystem<TestCombatComponentRegistry, TestCombatEventRegistry>();
    world.addSystem(combatSystem, { phase: SystemPhase.Collision });

    // Acquire a pooled bullet.
    const { entity: bullet } = pool.acquire(world);

    // Two enemy targets, both listing the bullet as a collider.
    const targetA = world.createEntity();
    const targetB = world.createEntity();
    world.addComponent(targetA, { type: "Transform", x: 0, y: 0 } as TransformComponent);
    world.addComponent(targetA, { type: "Health", current: 10, max: 10 } as HealthComponent);
    world.addComponent(targetA, { type: "Faction", faction: "enemy", value: "enemy" } as FactionComponent);
    world.addComponent(targetA, {
      type: "CollisionEvents",
      collisions: [{ otherEntity: bullet, normalX: 0, normalY: 0, depth: 0, contactPoints: [] }],
      activeTriggers: [],
      triggersEntered: [],
      triggersExited: [],
    } as CollisionEventsComponent);

    world.addComponent(targetB, { type: "Transform", x: 0, y: 0 } as TransformComponent);
    world.addComponent(targetB, { type: "Health", current: 10, max: 10 } as HealthComponent);
    world.addComponent(targetB, { type: "Faction", faction: "enemy", value: "enemy" } as FactionComponent);
    world.addComponent(targetB, {
      type: "CollisionEvents",
      collisions: [{ otherEntity: bullet, normalX: 0, normalY: 0, depth: 0, contactPoints: [] }],
      activeTriggers: [],
      triggersEntered: [],
      triggersExited: [],
    } as CollisionEventsComponent);

    // Bullet lists both targets.
    const bulletCollisions = world.getMutableComponent(bullet, "CollisionEvents" as "CollisionEvents") as CollisionEventsComponent;
    bulletCollisions.collisions = [
      { otherEntity: targetA, normalX: 0, normalY: 0, depth: 0, contactPoints: [] },
      { otherEntity: targetB, normalX: 0, normalY: 0, depth: 0, contactPoints: [] },
    ];

    // Must not throw "Double release or foreign entity".
    expect(() => {
      world.update(0.016);
      world.flush();
    }).not.toThrow();
  });
});