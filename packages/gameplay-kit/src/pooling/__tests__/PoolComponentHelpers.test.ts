import {
  Component,
  ProjectileComponents,
  ProjectileParams,
  ShapeType
} from "@arcadekernel/core";
import {
  BasePooledComponents,
  createBasePooledComponents,
  initBasePooledComponents,
  resetBasePooledComponents,
  unfreezePoolData
} from "../PoolComponentHelpers";

// ---------------------------------------------------------------------------
// Type-level compile assertions (no ts-expect-error). If either conditional
// resolves to `false`, `Expect<false>` fails to compile and the suite errors.
// ---------------------------------------------------------------------------
type Expect<T extends true> = T;
type IsAssignable<Source, Target> = [Source] extends [Target] ? true : false;

// BasePooledComponents must remain a ProjectileComponents supertype.
type _BasePooledExtendsProjectileComponents = Expect<
  IsAssignable<BasePooledComponents, ProjectileComponents>
>;
// BasePooledComponents must satisfy the PrefabPool `Record<string, Component>`
// constraint so it can be used as a pooled component-set type.
type _BasePooledSatisfiesRecordComponent = Expect<
  IsAssignable<BasePooledComponents, Record<string, Component>>
>;

const BASE_OPTIONS = {
  shape: "bullet",
  order: 5,
  isTrigger: false,
  poolId: "TestPool",
  colliderEnabled: true,
  layer: 1,
  mask: 2
} as const;

function sampleParams(overrides: Partial<ProjectileParams> = {}): ProjectileParams {
  return {
    x: 10,
    y: 20,
    dx: 3,
    dy: -4,
    size: 8,
    color: "#ff0000",
    ttl: 1.5,
    ...overrides
  };
}

describe("createBasePooledComponents", () => {
  it("produces all 7 base components with correct defaults", () => {
    const components = createBasePooledComponents(BASE_OPTIONS);

    expect(Object.keys(components)).toHaveLength(7);

    // position: zeroed, unit scale, not dirty.
    expect(components.position).toEqual({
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
    });

    // velocity: zeroed.
    expect(components.velocity).toEqual({
      type: "Velocity",
      vx: 0,
      vy: 0,
      angularVelocity: 0
    });

    // render: shape/order come from options.
    expect(components.render.type).toBe("Render");
    expect(components.render.shape).toBe("bullet");
    expect(components.render.order).toBe(5);
    expect(components.render.size).toBe(0);
    expect(components.render.color).toBe("");
    expect(components.render.visible).toBe(true);
    expect(components.render.opacity).toBe(1);

    // collider: "Collider" type, circle shape, layer/mask/isTrigger/enabled from options.
    expect(components.collider.type).toBe("Collider");
    expect(components.collider.shape).toEqual({ type: ShapeType.Circle, radius: 0 });
    expect(components.collider.layer).toBe(1);
    expect(components.collider.mask).toBe(2);
    expect(components.collider.isTrigger).toBe(false);
    expect(components.collider.enabled).toBe(true);

    // ttl: zeroed.
    expect(components.ttl).toEqual({ type: "TTL", remaining: 0, timeLeft: 0 });

    // reclaimable: poolId/poolName from options.
    expect(components.reclaimable).toEqual({
      type: "Reclaimable",
      poolId: "TestPool",
      poolName: "TestPool"
    });

    // collisionEvents: empty arrays.
    expect(components.collisionEvents).toEqual({
      type: "CollisionEvents",
      collisions: [],
      activeTriggers: [],
      triggersEntered: [],
      triggersExited: []
    });
  });

  it("defaults layer/mask to 0 and honors isTrigger/colliderEnabled flags", () => {
    const components = createBasePooledComponents({
      shape: "particle",
      order: 10,
      isTrigger: true,
      poolId: "P",
      colliderEnabled: false
    });

    expect(components.collider.layer).toBe(0);
    expect(components.collider.mask).toBe(0);
    expect(components.collider.isTrigger).toBe(true);
    expect(components.collider.enabled).toBe(false);
  });
});

describe("initBasePooledComponents", () => {
  it("applies ProjectileParams to position/velocity/render/ttl", () => {
    const components = createBasePooledComponents(BASE_OPTIONS);
    const params = sampleParams({ x: 42, y: -7, dx: 100, dy: -50, size: 16, color: "#00ff00", ttl: 2.5 });

    initBasePooledComponents(components, params);

    expect(components.position.x).toBe(42);
    expect(components.position.y).toBe(-7);
    expect(components.position.worldX).toBe(42);
    expect(components.position.worldY).toBe(-7);
    expect(components.position.dirty).toBe(true);

    expect(components.velocity.vx).toBe(100);
    expect(components.velocity.vy).toBe(-50);

    expect(components.render.size).toBe(16);
    expect(components.render.color).toBe("#00ff00");

    expect(components.ttl.remaining).toBe(2.5);
    expect(components.ttl.timeLeft).toBe(2.5);
  });
});

describe("resetBasePooledComponents", () => {
  it("zeroes position/velocity/ttl and marks the transform dirty", () => {
    const components = createBasePooledComponents(BASE_OPTIONS);
    const params = sampleParams();
    initBasePooledComponents(components, params);

    resetBasePooledComponents(components);

    expect(components.position.x).toBe(0);
    expect(components.position.y).toBe(0);
    expect(components.position.worldX).toBe(0);
    expect(components.position.worldY).toBe(0);
    expect(components.position.dirty).toBe(true);
    expect(components.velocity.vx).toBe(0);
    expect(components.velocity.vy).toBe(0);
    expect(components.ttl.remaining).toBe(0);
    expect(components.ttl.timeLeft).toBe(0);
  });
});

describe("unfreezePoolData", () => {
  it("replaces a frozen entry with a mutable shallow clone", () => {
    const components = createBasePooledComponents(BASE_OPTIONS);
    const frozenPosition = components.position;
    Object.freeze(frozenPosition);

    unfreezePoolData(components, ["position"]);

    // The frozen entry is replaced by a different object (the clone).
    expect(components.position).not.toBe(frozenPosition);
    expect(Object.isFrozen(components.position)).toBe(false);
    // Shallow clone preserves the runtime values.
    expect(components.position).toEqual(frozenPosition);

    // Mutating the clone does not affect the original frozen object.
    components.position.x = 99;
    expect(frozenPosition.x).toBe(0);
  });

  it("keeps an unfrozen entry by reference identity", () => {
    const components = createBasePooledComponents(BASE_OPTIONS);
    const velocity = components.velocity;

    unfreezePoolData(components, ["velocity"]);

    expect(components.velocity).toBe(velocity);
  });

  it("skips missing keys without throwing", () => {
    const components = createBasePooledComponents(BASE_OPTIONS);
    const position = components.position;

    expect(() => {
      unfreezePoolData(components, ["position", "doesNotExist"]);
    }).not.toThrow();
    expect(components.position).toBe(position);
  });
});

describe("extra component preservation", () => {
  it("passes extra keys through reset and init untouched", () => {
    const base = createBasePooledComponents(BASE_OPTIONS);
    const withExtra = Object.assign(base, { extraMarker: { type: "ExtraMarker" } });

    resetBasePooledComponents(withExtra);
    initBasePooledComponents(withExtra, sampleParams());

    expect(withExtra.extraMarker).toEqual({ type: "ExtraMarker" });
    expect(Object.keys(withExtra)).toContain("extraMarker");
    // Base fields were still initialized by the helpers.
    expect(withExtra.position.x).toBe(10);
    expect(withExtra.position.dirty).toBe(true);
  });
});