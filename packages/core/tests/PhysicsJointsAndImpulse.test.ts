import { World } from "../src/ecs/World";
import { CollisionSystem2D } from "../src/physics/collision/CollisionSystems";
import { PhysicsSolveSystem } from "../src/physics/dynamics/PhysicsSolveSystem";
import { JointSolverSystem } from "../src/physics/dynamics/JointSolverSystem";
import { createRigidBody } from "../src/physics/dynamics/RigidBodyComponent";
import {
  createDistanceJoint,
  createSpringJoint,
  createRevoluteJoint,
  createRopeJoint
} from "../src/physics/dynamics/JointComponent";
import { PhysicsQuery } from "../src/physics/query/PhysicsQuery";
import { ShapeType } from "../src/physics/shapes/Shapes";
import { SnapshotSerializer } from "../src/snapshots/SnapshotSerializer";
import { SnapshotRestore } from "../src/snapshots/SnapshotRestore";
import { CoreComponentRegistry } from "../src/ecs/CoreComponents";

describe("Physics Impulse Solver & Joints Subsystem Tests", () => {
  let world: World<CoreComponentRegistry>;

  beforeEach(() => {
    world = new World<CoreComponentRegistry>();
  });

  describe("PhysicsSolveSystem (Impulse Resolution & Mass/Inertia)", () => {
    it("should resolve elastic linear impulse collision conserving momentum", () => {
      const collisionSystem = new CollisionSystem2D();
      const solveSystem = new PhysicsSolveSystem();

      // Entity A: moving right at 100 px/s with mass = 2
      const entityA = world.createEntity();
      world.addComponent(entityA, {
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
      world.addComponent(entityA, { type: "Velocity", vx: 100, vy: 0, angularVelocity: 0 });
      world.addComponent(entityA, {
        type: "Collider2D",
        shape: { type: "circle", radius: 10 },
        layer: 1,
        mask: 1,
        offsetX: 0,
        offsetY: 0,
        isTrigger: false,
        enabled: true
      });
      world.addComponent(entityA, createRigidBody({ mass: 2, restitution: 1.0 }));
      world.addComponent(entityA, {
        type: "CollisionEvents",
        collisions: [],
        activeTriggers: [],
        triggersEntered: [],
        triggersExited: []
      });

      // Entity B: stationary at x=15 with mass = 1
      const entityB = world.createEntity();
      world.addComponent(entityB, {
        type: "Transform",
        x: 15,
        y: 0,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        worldX: 15,
        worldY: 0,
        worldRotation: 0,
        worldScaleX: 1,
        worldScaleY: 1,
        dirty: false
      });
      world.addComponent(entityB, { type: "Velocity", vx: 0, vy: 0, angularVelocity: 0 });
      world.addComponent(entityB, {
        type: "Collider2D",
        shape: { type: "circle", radius: 10 },
        layer: 1,
        mask: 1,
        offsetX: 0,
        offsetY: 0,
        isTrigger: false,
        enabled: true
      });
      world.addComponent(entityB, createRigidBody({ mass: 1, restitution: 1.0 }));
      world.addComponent(entityB, {
        type: "CollisionEvents",
        collisions: [],
        activeTriggers: [],
        triggersEntered: [],
        triggersExited: []
      });

      const initialMomentumX = 2 * 100 + 1 * 0; // 200

      collisionSystem.update(world, 0.016);
      solveSystem.update(world, 0.016);

      const velA = world.getComponent(entityA, "Velocity")!;
      const velB = world.getComponent(entityB, "Velocity")!;

      const finalMomentumX = 2 * velA.vx + 1 * velB.vx;

      expect(Math.abs(finalMomentumX - initialMomentumX)).toBeLessThan(0.01);
      expect(velB.vx).toBeGreaterThan(0); // B launched forward
    });

    it("should resolve inelastic collision where objects move together", () => {
      const collisionSystem = new CollisionSystem2D();
      const solveSystem = new PhysicsSolveSystem();

      const entityA = world.createEntity();
      world.addComponent(entityA, {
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
      world.addComponent(entityA, { type: "Velocity", vx: 60, vy: 0, angularVelocity: 0 });
      world.addComponent(entityA, {
        type: "Collider2D",
        shape: { type: "circle", radius: 10 },
        layer: 1,
        mask: 1,
        offsetX: 0,
        offsetY: 0,
        isTrigger: false,
        enabled: true
      });
      world.addComponent(entityA, createRigidBody({ mass: 1, restitution: 0.0 }));
      world.addComponent(entityA, {
        type: "CollisionEvents",
        collisions: [],
        activeTriggers: [],
        triggersEntered: [],
        triggersExited: []
      });

      const entityB = world.createEntity();
      world.addComponent(entityB, {
        type: "Transform",
        x: 12,
        y: 0,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        worldX: 12,
        worldY: 0,
        worldRotation: 0,
        worldScaleX: 1,
        worldScaleY: 1,
        dirty: false
      });
      world.addComponent(entityB, { type: "Velocity", vx: 0, vy: 0, angularVelocity: 0 });
      world.addComponent(entityB, {
        type: "Collider2D",
        shape: { type: "circle", radius: 10 },
        layer: 1,
        mask: 1,
        offsetX: 0,
        offsetY: 0,
        isTrigger: false,
        enabled: true
      });
      world.addComponent(entityB, createRigidBody({ mass: 1, restitution: 0.0 }));
      world.addComponent(entityB, {
        type: "CollisionEvents",
        collisions: [],
        activeTriggers: [],
        triggersEntered: [],
        triggersExited: []
      });

      collisionSystem.update(world, 0.016);
      solveSystem.update(world, 0.016);

      const velA = world.getComponent(entityA, "Velocity")!;
      const velB = world.getComponent(entityB, "Velocity")!;

      // In perfect 1:1 inelastic collision from 60 + 0, final velocity should be 30 each
      expect(velA.vx).toBeCloseTo(30, 1);
      expect(velB.vx).toBeCloseTo(30, 1);
    });

    it("characterizes empty contactPoints: impulse acts at centers with no torque", () => {
      const solveSystem = new PhysicsSolveSystem();

      // A at (10, 10) moving right; B at (30, 30) stationary. The centers are
      // diagonally offset, so if the empty-contactPoints fallback midpoint were
      // ever used as lever arms, the x-normal impulse would produce torque.
      // PhysicsSolveSystem instead forces the lever arms to 0 when
      // cpCount === 0 (PhysicsSolveSystem.ts:136-139), so the cx/cy fallback
      // from L117-118 is never consumed on this path and angular velocity must
      // stay 0. This pins that contract and documents why the midpoint
      // precedence bug has no observable RED test: the erroneous fallback
      // value is never read when contactPoints is empty.
      const entityA = world.createEntity();
      world.addComponent(entityA, {
        type: "Transform",
        x: 10,
        y: 10,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        worldX: 10,
        worldY: 10,
        worldRotation: 0,
        worldScaleX: 1,
        worldScaleY: 1,
        dirty: false
      });
      world.addComponent(entityA, { type: "Velocity", vx: 60, vy: 0, angularVelocity: 0 });
      world.addComponent(entityA, createRigidBody({ mass: 1, friction: 0 }));

      const entityB = world.createEntity();
      world.addComponent(entityB, {
        type: "Transform",
        x: 30,
        y: 30,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        worldX: 30,
        worldY: 30,
        worldRotation: 0,
        worldScaleX: 1,
        worldScaleY: 1,
        dirty: false
      });
      world.addComponent(entityB, { type: "Velocity", vx: 0, vy: 0, angularVelocity: 0 });
      world.addComponent(entityB, createRigidBody({ mass: 1, friction: 0 }));

      world.addComponent(entityA, {
        type: "CollisionEvents",
        collisions: [{ otherEntity: entityB, normalX: 1, normalY: 0, depth: 0, contactPoints: [] }],
        activeTriggers: [],
        triggersEntered: [],
        triggersExited: []
      });

      solveSystem.update(world, 0.016);

      const velA = world.getComponent(entityA, "Velocity")!;
      const velB = world.getComponent(entityB, "Velocity")!;

      // Impulse applied at the centers: 60 + 0 inelastic, equal masses -> 30/30.
      expect(velA.vx).toBeCloseTo(30, 1);
      expect(velB.vx).toBeCloseTo(30, 1);
      // No lever arm on the empty-contactPoints path: no torque, ever.
      expect(velA.angularVelocity).toBe(0);
      expect(velB.angularVelocity).toBe(0);
    });
  });

  describe("JointSolverSystem (Constraints)", () => {
    it("should enforce rigid distance joint constraint between two entities", () => {
      const jointSystem = new JointSolverSystem();

      const entityA = world.createEntity();
      world.addComponent(entityA, {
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
      world.addComponent(entityA, { type: "Velocity", vx: 0, vy: 0, angularVelocity: 0 });
      world.addComponent(entityA, createRigidBody({ mass: 1, isStatic: true }));

      const entityB = world.createEntity();
      world.addComponent(entityB, {
        type: "Transform",
        x: 100,
        y: 0,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        worldX: 100,
        worldY: 0,
        worldRotation: 0,
        worldScaleX: 1,
        worldScaleY: 1,
        dirty: false
      });
      world.addComponent(entityB, { type: "Velocity", vx: 50, vy: 0, angularVelocity: 0 });
      world.addComponent(entityB, createRigidBody({ mass: 1, isStatic: false }));

      // Joint with target restLength = 50 (currently separated at 100)
      const jointEntity = world.createEntity();
      world.addComponent(
        jointEntity,
        createDistanceJoint(entityA, entityB, { x: 0, y: 0 }, { x: 0, y: 0 }, 50)
      );

      jointSystem.update(world, 0.016);

      const transB = world.getComponent(entityB, "Transform")!;
      expect(transB.x).toBeLessThan(100); // Pulled closer towards 50
    });

    it("should apply spring acceleration towards rest length", () => {
      const jointSystem = new JointSolverSystem();

      const entityA = world.createEntity();
      world.addComponent(entityA, {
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
      world.addComponent(entityA, { type: "Velocity", vx: 0, vy: 0, angularVelocity: 0 });
      world.addComponent(entityA, createRigidBody({ isStatic: true }));

      const entityB = world.createEntity();
      world.addComponent(entityB, {
        type: "Transform",
        x: 100,
        y: 0,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        worldX: 100,
        worldY: 0,
        worldRotation: 0,
        worldScaleX: 1,
        worldScaleY: 1,
        dirty: false
      });
      world.addComponent(entityB, { type: "Velocity", vx: 0, vy: 0, angularVelocity: 0 });
      world.addComponent(entityB, createRigidBody({ mass: 1, isStatic: false }));

      const jointEntity = world.createEntity();
      world.addComponent(
        jointEntity,
        createSpringJoint(entityA, entityB, { x: 0, y: 0 }, { x: 0, y: 0 }, 50, 100, 10)
      );

      jointSystem.update(world, 0.016);

      const velB = world.getComponent(entityB, "Velocity")!;
      expect(velB.vx).toBeLessThan(0); // Accelerated left towards origin
    });

    it("should allow free motion when rope is slack and constrain when taut", () => {
      const jointSystem = new JointSolverSystem();

      const anchorEntity = world.createEntity();
      world.addComponent(anchorEntity, {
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
        dirty: false,
      });
      world.addComponent(anchorEntity, createRigidBody({ isStatic: true }));

      // Player entity at x = 30 (rope maxDistance = 50 -> SLACK state)
      const playerEntity = world.createEntity();
      world.addComponent(playerEntity, {
        type: "Transform",
        x: 30,
        y: 0,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        worldX: 30,
        worldY: 0,
        worldRotation: 0,
        worldScaleX: 1,
        worldScaleY: 1,
        dirty: false,
      });
      world.addComponent(playerEntity, { type: "Velocity", vx: 10, vy: 0, angularVelocity: 0 });
      world.addComponent(playerEntity, createRigidBody({ mass: 1, isStatic: false }));

      const ropeJointEntity = world.createEntity();
      world.addComponent(
        ropeJointEntity,
        createRopeJoint(anchorEntity, playerEntity, { x: 0, y: 0 }, { x: 0, y: 0 }, 50)
      );

      // 1. Slack update: player at 30 < 50 maxDistance -> position unchanged
      jointSystem.update(world, 0.016);
      const transSlack = world.getComponent(playerEntity, "Transform")!;
      expect(transSlack.x).toBe(30);

      // 2. Move player out to x = 80 > 50 maxDistance -> TAUT state
      const playerTrans = world.getMutableComponent(playerEntity, "Transform")!;
      playerTrans.x = 80;
      playerTrans.worldX = 80;

      jointSystem.update(world, 0.016);
      const transTaut = world.getComponent(playerEntity, "Transform")!;
      expect(transTaut.x).toBeLessThan(80); // Pulled back toward 50
    });

    it("should support grapple hook mechanics using raycast hit point and rope joint", () => {
      const jointSystem = new JointSolverSystem();

      // Wall at x = 100
      const wall = world.createEntity();
      world.addComponent(wall, {
        type: "Transform",
        x: 100,
        y: 0,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        worldX: 100,
        worldY: 0,
        worldRotation: 0,
        worldScaleX: 1,
        worldScaleY: 1,
        dirty: false,
      });
      world.addComponent(wall, {
        type: "Collider",
        shape: { type: ShapeType.Box, width: 20, height: 200 },
        layer: 1,
        mask: 0xffff,
        enabled: true,
        isTrigger: false,
      });

      // Player at (0, 0) fires grapple hook raycast rightwards
      const hit = PhysicsQuery.raycast(world, { x: 0, y: 0 }, { x: 1, y: 0 }, 200);
      expect(hit).not.toBeNull();
      expect(hit?.point.x).toBeCloseTo(90); // 100 - 10 halfWidth

      // Create static grapple anchor at hit point
      const grappleAnchor = world.createEntity();
      world.addComponent(grappleAnchor, {
        type: "Transform",
        x: hit!.point.x,
        y: hit!.point.y,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        worldX: hit!.point.x,
        worldY: hit!.point.y,
        worldRotation: 0,
        worldScaleX: 1,
        worldScaleY: 1,
        dirty: false,
      });
      world.addComponent(grappleAnchor, createRigidBody({ isStatic: true }));

      // Player entity
      const player = world.createEntity();
      world.addComponent(player, {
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
        dirty: false,
      });
      world.addComponent(player, { type: "Velocity", vx: 0, vy: 100, angularVelocity: 0 }); // Swinging down
      world.addComponent(player, createRigidBody({ mass: 1, isStatic: false }));

      // Attach rope joint with maxDistance = 90
      const rope = world.createEntity();
      world.addComponent(
        rope,
        createRopeJoint(grappleAnchor, player, { x: 0, y: 0 }, { x: 0, y: 0 }, hit!.distance)
      );

      // Solve joint constraint
      jointSystem.update(world, 0.016);
      const playerTrans = world.getComponent(player, "Transform")!;
      const distFromAnchor = Math.hypot(playerTrans.x - hit!.point.x, playerTrans.y - hit!.point.y);
      expect(distFromAnchor).toBeLessThanOrEqual(hit!.distance + 0.1);
    });

    it("should keep revolute joint anchors aligned", () => {
      const jointSystem = new JointSolverSystem();

      const entityA = world.createEntity();
      world.addComponent(entityA, {
        type: "Transform",
        x: 50,
        y: 50,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        worldX: 50,
        worldY: 50,
        worldRotation: 0,
        worldScaleX: 1,
        worldScaleY: 1,
        dirty: false
      });
      world.addComponent(entityA, createRigidBody({ isStatic: true }));

      const entityB = world.createEntity();
      world.addComponent(entityB, {
        type: "Transform",
        x: 60,
        y: 60,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        worldX: 60,
        worldY: 60,
        worldRotation: 0,
        worldScaleX: 1,
        worldScaleY: 1,
        dirty: false
      });
      world.addComponent(entityB, { type: "Velocity", vx: 0, vy: 0, angularVelocity: 0 });
      world.addComponent(entityB, createRigidBody({ mass: 1, isStatic: false }));

      const jointEntity = world.createEntity();
      world.addComponent(
        jointEntity,
        createRevoluteJoint(entityA, entityB, { x: 0, y: 0 }, { x: 0, y: 0 })
      );

      jointSystem.update(world, 0.016);

      const transB = world.getComponent(entityB, "Transform")!;
      expect(transB.x).toBeCloseTo(50, 1);
      expect(transB.y).toBeCloseTo(50, 1);
    });
  });

  describe("Snapshot Serialization Compatibility", () => {
    it("should correctly serialize and restore RigidBody and Joint components", () => {
      const entityA = world.createEntity();
      world.addComponent(entityA, {
        type: "Transform",
        x: 10,
        y: 20,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        worldX: 10,
        worldY: 20,
        worldRotation: 0,
        worldScaleX: 1,
        worldScaleY: 1,
        dirty: false
      });
      world.addComponent(entityA, createRigidBody({ mass: 5, restitution: 0.8, friction: 0.4 }));

      const entityB = world.createEntity();
      world.addComponent(entityB, {
        type: "Transform",
        x: 30,
        y: 20,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        worldX: 30,
        worldY: 20,
        worldRotation: 0,
        worldScaleX: 1,
        worldScaleY: 1,
        dirty: false
      });
      world.addComponent(entityB, createRigidBody({ mass: 1 }));

      const jointEntity = world.createEntity();
      world.addComponent(
        jointEntity,
        createSpringJoint(entityA, entityB, { x: 0, y: 0 }, { x: 0, y: 0 }, 20, 150, 12)
      );

      const snapshot = SnapshotSerializer.snapshot(world);

      const newWorld = new World<CoreComponentRegistry>();
      SnapshotRestore.restore(newWorld, snapshot);

      const restoredBodyA = newWorld.getComponent(entityA, "RigidBody");
      expect(restoredBodyA).toBeDefined();
      expect(restoredBodyA?.mass).toBe(5);
      expect(restoredBodyA?.restitution).toBe(0.8);

      const restoredJoint = newWorld.getComponent(jointEntity, "Joint");
      expect(restoredJoint).toBeDefined();
      expect(restoredJoint?.jointType).toBe("spring");
      if (restoredJoint && restoredJoint.jointType === "spring") {
        expect(restoredJoint.stiffness).toBe(150);
        expect(restoredJoint.restLength).toBe(20);
      }
    });
  });
});
