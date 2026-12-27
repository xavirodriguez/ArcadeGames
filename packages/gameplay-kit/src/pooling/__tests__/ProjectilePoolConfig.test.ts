import {
  World,
  Component,
  ProjectileComponents,
  ProjectileParams,
  ShapeType,
  BoundaryComponent
} from "@arcadekernel/core";
import { DamageComponent, FactionComponent } from "../../index";
import { BasePooledComponents } from "../PoolComponentHelpers";
import { createProjectilePoolConfig, ProjectileFactoryComponents } from "../ProjectilePoolConfig";

// ---------------------------------------------------------------------------
// Type-level compile assertions (no ts-expect-error). If either conditional
// resolves to `false`, `Expect<false>` fails to compile and the suite errors.
// ---------------------------------------------------------------------------
type Expect<T extends true> = T;
type IsAssignable<Source, Target> = [Source] extends [Target] ? true : false;

// The concrete factory component set must remain a ProjectileComponents supertype
// so it satisfies the tightened `TData extends ProjectileComponents` constraint and
// the PrefabPool `Record<string, Component>` constraint.
type _FactoryExtendsProjectileComponents = Expect<
  IsAssignable<ProjectileFactoryComponents, ProjectileComponents>
>;
type _FactorySatisfiesRecordComponent = Expect<
  IsAssignable<ProjectileFactoryComponents, Record<string, Component>>
>;
// The default TData (ProjectileComponents) must satisfy the tightened constraint.
type _DefaultTDataSatisfiesConstraint = Expect<
  IsAssignable<ProjectileComponents, ProjectileComponents>
>;

/**
 * Concrete pooled-data shape for the config under test: the base component set
 * plus the damage/faction components (and optional bullet/boundary) the factory
 * attaches. Using a concrete TData keeps the factory/reset/initializer outputs
 * fully typed so assertions can read individual fields.
 *
 * Declared as an intersection type alias rather than an interface extending
 * `BasePooledComponents`: an interface with the inherited `Record<string,
 * Component>` index signature cannot declare optional properties (their
 * `| undefined` would violate the index signature, TS2411).
 */
type TestBulletData = BasePooledComponents & {
  damage: DamageComponent;
  faction: FactionComponent;
  bullet?: { type: string };
  boundary?: BoundaryComponent;
};

const BOUNDARY: BoundaryComponent = {
  type: "Boundary",
  width: 100,
  height: 200,
  mode: "destroy"
};

describe("createProjectilePoolConfig.factory", () => {
  it("includes damage and faction plus bullet/boundary when configured", () => {
    const config = createProjectilePoolConfig<ProjectileParams, TestBulletData>({
      shape: "bullet",
      layer: 1,
      mask: 2,
      poolId: "TestBulletPool",
      damageCategory: "player_bullet",
      faction: "player",
      order: 3,
      bulletType: "PlayerBullet",
      boundary: BOUNDARY
    });

    const data = config.factory();

    expect(data.damage).toEqual({
      type: "Damage",
      amount: 1,
      category: "player_bullet",
      friendlyFire: false,
      consumption: "destroy-entity"
    });
    expect(data.faction).toEqual({ type: "Faction", faction: "player", value: "player" });
    expect(data.bullet).toEqual({ type: "PlayerBullet" });
    expect(data.boundary).toEqual(BOUNDARY);

    // Base component set is present.
    expect(data.position.type).toBe("Transform");
    expect(data.collisionEvents.type).toBe("CollisionEvents");
    expect(data.reclaimable.poolId).toBe("TestBulletPool");
    expect(data.render.order).toBe(3);
  });

  it("omits bullet and boundary when not configured", () => {
    const config = createProjectilePoolConfig<ProjectileParams, TestBulletData>({
      shape: "particle",
      layer: 0,
      mask: 0,
      poolId: "P",
      damageCategory: "c",
      faction: "enemy"
    });

    const data = config.factory();

    expect(data.bullet).toBeUndefined();
    expect(data.boundary).toBeUndefined();
    expect(data.faction.faction).toBe("enemy");
  });

  it("clones the boundary descriptor so later mutation does not leak into defaults", () => {
    const config = createProjectilePoolConfig<ProjectileParams, TestBulletData>({
      shape: "bullet",
      layer: 1,
      mask: 2,
      poolId: "P",
      damageCategory: "c",
      faction: "player",
      boundary: BOUNDARY
    });

    const data = config.factory();
    if (data.boundary) {
      data.boundary.width = 999;
    }

    expect(BOUNDARY.width).toBe(100);
  });
});

describe("createProjectilePoolConfig default TData", () => {
  it("builds the full factory component set when no explicit TData is supplied", () => {
    // Default TData is ProjectileComponents (the tightened constraint); the factory
    // still attaches damage/faction and the full base pooled component set.
    const config = createProjectilePoolConfig({
      shape: "bullet",
      layer: 1,
      mask: 2,
      poolId: "DefaultPool",
      damageCategory: "player_bullet",
      faction: "player"
    });

    const data = config.factory();

    // Base pooled components are present and typed on ProjectileComponents.
    expect(data.position.type).toBe("Transform");
    expect(data.velocity.type).toBe("Velocity");
    expect(data.render.type).toBe("Render");
    expect(data.collider.type).toBe("Collider");
    expect(data.ttl.type).toBe("TTL");
    expect(data.reclaimable.type).toBe("Reclaimable");
    expect(data.reclaimable.poolId).toBe("DefaultPool");
    expect(data.collisionEvents.type).toBe("CollisionEvents");

    // damage/faction are attached by the factory (reached via the inherited index
    // signature, which types them as Component).
    expect(data.damage.type).toBe("Damage");
    expect(data.faction.type).toBe("Faction");
  });
});

describe("createProjectilePoolConfig.reset", () => {
  it("zeroes base fields, clears collision events, and invokes resetExtraComponents", () => {
    let resetExtraCalls = 0;
    const config = createProjectilePoolConfig<ProjectileParams, TestBulletData>({
      shape: "bullet",
      layer: 1,
      mask: 2,
      poolId: "P",
      damageCategory: "c",
      faction: "player",
      resetExtraComponents: () => {
        resetExtraCalls += 1;
      }
    });

    const data = config.factory();
    // Perturb fields so reset has observable work to do.
    data.position.x = 5;
    data.position.rotation = 1;
    data.position.worldRotation = 1;
    data.velocity.angularVelocity = 2;
    data.ttl.remaining = 3;
    data.ttl.timeLeft = 3;
    data.render.size = 12;
    data.render.color = "#abc";
    data.render.visible = false;
    data.render.opacity = 0.25;
    data.collisionEvents.collisions.push({
      otherEntity: 1,
      normalX: 0,
      normalY: 0,
      depth: 0,
      contactPoints: []
    });

    config.reset(data);

    expect(resetExtraCalls).toBe(1);
    // resetBasePooledComponents effects.
    expect(data.position.x).toBe(0);
    expect(data.position.y).toBe(0);
    expect(data.position.worldX).toBe(0);
    expect(data.position.worldY).toBe(0);
    expect(data.position.dirty).toBe(true);
    expect(data.velocity.vx).toBe(0);
    expect(data.velocity.vy).toBe(0);
    expect(data.ttl.remaining).toBe(0);
    expect(data.ttl.timeLeft).toBe(0);
    // Config-level reset effects.
    expect(data.position.rotation).toBe(0);
    expect(data.position.worldRotation).toBe(0);
    expect(data.velocity.angularVelocity).toBe(0);
    expect(data.render.shape).toBe("bullet");
    expect(data.render.size).toBe(0);
    expect(data.render.color).toBe("");
    expect(data.render.rotation).toBe(0);
    expect(data.render.visible).toBe(true);
    expect(data.render.opacity).toBe(1);
    expect(data.collisionEvents.collisions).toHaveLength(0);
  });
});

describe("createProjectilePoolConfig.initializer", () => {
  it("initializes from params, sets the circle collider radius, and invokes extraComponents", () => {
    let extraCalls = 0;
    let capturedRadiusSource = 0;
    const config = createProjectilePoolConfig<ProjectileParams, TestBulletData>({
      shape: "bullet",
      layer: 1,
      mask: 2,
      poolId: "P",
      damageCategory: "c",
      faction: "player",
      extraComponents: (data, p) => {
        extraCalls += 1;
        capturedRadiusSource = p.size;
        // extraComponents receives the full pooled data (TData).
        expect(data.damage.type).toBe("Damage");
      }
    });

    const data = config.factory();
    const params: ProjectileParams = {
      x: 10,
      y: 20,
      dx: 1,
      dy: 2,
      size: 7,
      color: "#abcdef",
      ttl: 1.5
    };

    config.initializer(data, params, new World(), 1);

    expect(extraCalls).toBe(1);
    expect(capturedRadiusSource).toBe(7);

    // initBasePooledComponents effects.
    expect(data.position.x).toBe(10);
    expect(data.position.y).toBe(20);
    expect(data.position.worldX).toBe(10);
    expect(data.position.worldY).toBe(20);
    expect(data.position.dirty).toBe(true);
    expect(data.velocity.vx).toBe(1);
    expect(data.velocity.vy).toBe(2);
    expect(data.render.size).toBe(7);
    expect(data.render.color).toBe("#abcdef");
    expect(data.render.visible).toBe(true);
    expect(data.render.opacity).toBe(1);
    expect(data.ttl.remaining).toBe(1.5);
    expect(data.ttl.timeLeft).toBe(1.5);

    // Circle collider radius set from params.size.
    expect(data.collider.shape.type).toBe(ShapeType.Circle);
    expect(data.collider.shape).toEqual({ type: ShapeType.Circle, radius: 7 });
  });
});