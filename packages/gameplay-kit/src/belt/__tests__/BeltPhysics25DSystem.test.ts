import {
  World,
  SystemPhase,
  type CoreComponentRegistry,
  type TransformComponent,
  type VelocityComponent,
  type BeltElevationComponent,
  type VisualOffsetComponent,
} from "@arcadekernel/core";
import {
  BeltPhysics25DSystem,
  SoftSeparationSystem,
  createBeltBodyComponent,
  createBeltActorStateComponent,
  type BeltBodyComponent,
  type BeltActorStateComponent,
} from "../index";

type TestRegistry = CoreComponentRegistry & {
  BeltBody: BeltBodyComponent;
  BeltActorState: BeltActorStateComponent;
};

describe("BeltPhysics25DSystem & SoftSeparationSystem", () => {
  it("keeps ground depth on Transform.y for depthSort while projecting elevation onto VisualOffset.offsetY", () => {
    const world = new World<TestRegistry>();
    world.addSystem(new BeltPhysics25DSystem<TestRegistry>(), {
      phase: SystemPhase.Simulation,
    });

    const e = world.createEntity();
    world.addComponent(e, {
      type: "Transform",
      x: 100,
      y: 350,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      worldX: 100,
      worldY: 350,
      worldRotation: 0,
      worldScaleX: 1,
      worldScaleY: 1,
      dirty: false,
    } satisfies TransformComponent);
    world.addComponent(e, {
      type: "Velocity",
      vx: 60,
      vy: 0,
      angularVelocity: 0,
    } satisfies VelocityComponent);
    world.addComponent(e, {
      type: "BeltElevation",
      z: 0,
      vz: 200,
      grounded: false,
    } satisfies BeltElevationComponent);
    world.addComponent(e, {
      type: "VisualOffset",
      offsetX: 0,
      offsetY: 0,
    } satisfies VisualOffsetComponent);
    world.addComponent(
      e,
      createBeltBodyComponent({ zMin: 280, zMax: 500, gravity: 500, bounceRestitution: 0.5 })
    );

    world.update(1 / 60);

    const t = world.getComponent(e, "Transform")!;
    const elev = world.getComponent(e, "BeltElevation")!;
    const vo = world.getComponent(e, "VisualOffset")!;

    expect(t.y).toBe(350); // ground plane depth preserved for depthSort
    expect(elev.z).toBeGreaterThan(0);
    expect(vo.offsetY).toBeCloseTo(-elev.z, 4);

    // Step until ground bounce occurs
    for (let i = 0; i < 60; i++) {
      world.update(1 / 60);
    }
    const finalElev = world.getComponent(e, "BeltElevation")!;
    expect(finalElev.z).toBeGreaterThanOrEqual(0);
  });

  it("clamps Transform.y to zMin..zMax corridor", () => {
    const world = new World<TestRegistry>();
    world.addSystem(new BeltPhysics25DSystem<TestRegistry>(), {
      phase: SystemPhase.Simulation,
    });

    const e = world.createEntity();
    world.addComponent(e, {
      type: "Transform",
      x: 100,
      y: 250,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      worldX: 100,
      worldY: 250,
      worldRotation: 0,
      worldScaleX: 1,
      worldScaleY: 1,
      dirty: false,
    });
    world.addComponent(e, { type: "Velocity", vx: 0, vy: -100, angularVelocity: 0 });
    world.addComponent(e, createBeltBodyComponent({ zMin: 280, zMax: 500 }));

    world.update(1 / 60);
    expect(world.getComponent(e, "Transform")!.y).toBe(280);
    expect(world.getComponent(e, "Velocity")!.vy).toBe(0);
  });

  it("applies weight-proportional elliptical soft separation", () => {
    const world = new World<TestRegistry>();
    world.addSystem(new SoftSeparationSystem<TestRegistry>({ stiffness: 15 }), {
      phase: SystemPhase.Simulation,
    });

    const light = world.createEntity();
    const heavy = world.createEntity();

    world.addComponent(light, {
      type: "Transform",
      x: 200,
      y: 350,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      worldX: 200,
      worldY: 350,
      worldRotation: 0,
      worldScaleX: 1,
      worldScaleY: 1,
      dirty: false,
    });
    world.addComponent(light, createBeltBodyComponent({ weight: 1, radiusX: 20, radiusZ: 12 }));
    world.addComponent(light, createBeltActorStateComponent("enemy"));

    world.addComponent(heavy, {
      type: "Transform",
      x: 210,
      y: 350,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      worldX: 210,
      worldY: 350,
      worldRotation: 0,
      worldScaleX: 1,
      worldScaleY: 1,
      dirty: false,
    });
    world.addComponent(heavy, createBeltBodyComponent({ weight: 3, radiusX: 20, radiusZ: 12 }));
    world.addComponent(heavy, createBeltActorStateComponent("enemy"));

    world.update(1 / 60);

    const lightX = world.getComponent(light, "Transform")!.x;
    const heavyX = world.getComponent(heavy, "Transform")!.x;

    // Light body moves 3x as far from initial position as heavy body
    const lightDisp = Math.abs(lightX - 200);
    const heavyDisp = Math.abs(heavyX - 210);
    expect(lightDisp).toBeGreaterThan(0);
    expect(lightDisp).toBeCloseTo(heavyDisp * 3, 2);
  });
});
