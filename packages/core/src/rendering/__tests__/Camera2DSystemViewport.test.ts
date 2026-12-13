import { World } from "../../ecs/World";
import { SystemPhase } from "../../ecs/System";
import { Camera2DSystem } from "../Camera2D";
import { EntityBuilder } from "../../ecs/EntityBuilder";

describe("Camera2DSystem Viewport and Group Tracking", () => {
  it("uses explicit viewport dimensions, then ScreenConfig, without treating world bounds as the viewport", () => {
    const world = new World();
    world.setResource("GameConfig", { worldWidth: 5000, worldHeight: 3000 });
    world.setResource("ScreenConfig", { width: 390, height: 844 });

    expect(Camera2DSystem.getViewportAndWorldDimensions(world)).toEqual({
      viewportWidth: 390,
      viewportHeight: 844,
      worldWidth: 5000,
      worldHeight: 3000
    });

    world.setResource("GameConfig", {
      worldWidth: 5000,
      worldHeight: 3000,
      viewportWidth: 800,
      viewportHeight: 600
    });
    expect(Camera2DSystem.getViewportAndWorldDimensions(world)).toEqual({
      viewportWidth: 800,
      viewportHeight: 600,
      worldWidth: 5000,
      worldHeight: 3000
    });
  });

  it("computes viewport bounds and checks entity visibility", () => {
    const world = new World();
    const cameraSystem = new Camera2DSystem();
    world.addSystem(cameraSystem, { phase: SystemPhase.Presentation });

    world.setResource("ScreenConfig", { width: 800, height: 600 });

    const cameraEntity = EntityBuilder.create(world).build();
    world.addComponent(cameraEntity, {
      type: "Camera2D",
      x: 0,
      y: 0,
      targetX: 0,
      targetY: 0,
      zoom: 1,
      isMain: true
    });

    const insideEntity = EntityBuilder.create(world)
      .withTransform({ x: 400, y: 300 })
      .build();

    const outsideEntity = EntityBuilder.create(world)
      .withTransform({ x: 1200, y: 900 })
      .build();

    world.update(1 / 60);

    const bounds = Camera2DSystem.getViewportBounds(world, cameraEntity);
    expect(bounds).not.toBeNull();
    expect(bounds!.width).toBe(800);
    expect(bounds!.height).toBe(600);

    expect(Camera2DSystem.isEntityInViewport(world, insideEntity, 0, cameraEntity)).toBe(true);
    expect(Camera2DSystem.isEntityInViewport(world, outsideEntity, 0, cameraEntity)).toBe(false);
  });

  it("tracks the centroid of followEntities", () => {
    const world = new World();
    const cameraSystem = new Camera2DSystem();
    world.addSystem(cameraSystem, { phase: SystemPhase.Presentation });

    world.setResource("ScreenConfig", { width: 800, height: 600 });

    const ent1 = EntityBuilder.create(world).withTransform({ x: 100, y: 100 }).build();
    const ent2 = EntityBuilder.create(world).withTransform({ x: 300, y: 100 }).build();

    const cameraEntity = EntityBuilder.create(world).build();
    world.addComponent(cameraEntity, {
      type: "Camera2D",
      x: 0,
      y: 0,
      targetX: 0,
      targetY: 0,
      zoom: 1,
      isMain: true,
      followEntities: [ent1, ent2],
      smoothingX: 100,
      smoothingY: 100
    });

    world.update(1 / 60);

    const cam = world.getComponent(cameraEntity, "Camera2D")!;
    expect(cam.targetX).toBe(-200);
    expect(cam.targetY).toBe(-200);
  });

  it("supports fixed sign-based look-ahead when lookAheadMaxSpeed is omitted and zero at rest", () => {
    const world = new World();
    world.addSystem(new Camera2DSystem(), { phase: SystemPhase.Presentation });
    world.setResource("ScreenConfig", { width: 800, height: 600 });

    const player = EntityBuilder.create(world)
      .withTransform({ x: 500, y: 300 })
      .withVelocity({ vx: 0, vy: 0 })
      .build();

    const cameraEntity = EntityBuilder.create(world).build();
    world.addComponent(cameraEntity, {
      type: "Camera2D",
      x: 100,
      y: 0,
      targetX: 100,
      targetY: 0,
      zoom: 1,
      isMain: true,
      followEntity: player,
      lookAheadX: 80,
      smoothingX: 8,
      smoothingY: 4,
      verticalDeadzone: 45
    });

    // Stopped: look-ahead is 0
    world.update(1 / 60);
    expect(world.getComponent(cameraEntity, "Camera2D")!.targetX).toBe(100);

    // Moving right slowly (no lookAheadMaxSpeed -> full +80 offset)
    world.mutateComponent(player, "Velocity", (v) => { v.vx = 25; });
    world.update(1 / 60);
    expect(world.getComponent(cameraEntity, "Camera2D")!.targetX).toBe(180);

    // Moving left slowly (no lookAheadMaxSpeed -> full -80 offset)
    world.mutateComponent(player, "Velocity", (v) => { v.vx = -25; });
    world.update(1 / 60);
    expect(world.getComponent(cameraEntity, "Camera2D")!.targetX).toBe(20);
  });

  it("scales look-ahead proportionally with velocity, clamps to lookAheadX, and avoids abrupt jumps on reversal", () => {
    const world = new World();
    world.addSystem(new Camera2DSystem(), { phase: SystemPhase.Presentation });
    world.setResource("ScreenConfig", { width: 800, height: 600 });

    const player = EntityBuilder.create(world)
      .withTransform({ x: 500, y: 300 })
      .withVelocity({ vx: 0, vy: 0 })
      .build();

    const cameraEntity = EntityBuilder.create(world).build();
    world.addComponent(cameraEntity, {
      type: "Camera2D",
      x: 100,
      y: 0,
      targetX: 100,
      targetY: 0,
      zoom: 1,
      isMain: true,
      followEntity: player,
      lookAheadX: 90,
      lookAheadMaxSpeed: 200,
      smoothingX: 9,
      smoothingY: 3.5,
      verticalDeadzone: 45
    });

    // Stationary: zero look-ahead
    world.update(1 / 60);
    expect(world.getComponent(cameraEntity, "Camera2D")!.targetX).toBe(100);

    // Half max speed right -> half lookAheadX (+45)
    world.mutateComponent(player, "Velocity", (v) => { v.vx = 100; });
    world.update(1 / 60);
    expect(world.getComponent(cameraEntity, "Camera2D")!.targetX).toBe(145);

    // Above max speed right (e.g. dash vx=500) -> clamped to +90
    world.mutateComponent(player, "Velocity", (v) => { v.vx = 500; });
    world.update(1 / 60);
    expect(world.getComponent(cameraEntity, "Camera2D")!.targetX).toBe(190);

    // Moving left at -100 -> -45
    world.mutateComponent(player, "Velocity", (v) => { v.vx = -100; });
    world.update(1 / 60);
    expect(world.getComponent(cameraEntity, "Camera2D")!.targetX).toBe(55);

    // Smooth reversal across 0: targetX changes gradually rather than snapping by 180px
    let prevTargetX = world.getComponent(cameraEntity, "Camera2D")!.targetX;
    let maxStepTargetJump = 0;
    for (const vx of [-50, -10, 0, 10, 50]) {
      world.mutateComponent(player, "Velocity", (v) => { v.vx = vx; });
      world.update(1 / 60);
      const nextTargetX = world.getComponent(cameraEntity, "Camera2D")!.targetX;
      maxStepTargetJump = Math.max(maxStepTargetJump, Math.abs(nextTargetX - prevTargetX));
      prevTargetX = nextTargetX;
    }
    expect(maxStepTargetJump).toBeLessThan(25);
  });

  it("applies independent X and Y smoothing and clamps camera position to world boundaries", () => {
    const world = new World();
    world.addSystem(new Camera2DSystem(), { phase: SystemPhase.Presentation });
    world.setResource("GameConfig", {
      viewportWidth: 800,
      viewportHeight: 600,
      worldWidth: 1200,
      worldHeight: 800
    });

    const player = EntityBuilder.create(world)
      .withTransform({ x: 600, y: 500 })
      .withVelocity({ vx: 200, vy: 0 })
      .build();

    const cameraEntity = EntityBuilder.create(world).build();
    world.addComponent(cameraEntity, {
      type: "Camera2D",
      x: 0,
      y: 0,
      targetX: 0,
      targetY: 0,
      zoom: 1,
      isMain: true,
      followEntity: player,
      lookAheadX: 90,
      lookAheadMaxSpeed: 200,
      smoothingX: 12,
      smoothingY: 2,
      verticalDeadzone: 10
    });

    world.update(0.1);
    const midCam = world.getComponent(cameraEntity, "Camera2D")!;
    // X converges noticeably faster than Y because smoothingX (12) > smoothingY (2)
    const xProgress = midCam.x / midCam.targetX;
    const yProgress = midCam.y / midCam.targetY;
    expect(xProgress).toBeGreaterThan(yProgress);

    // Move player past world bounds and verify clamping to [0, worldWidth - viewW] / [0, worldHeight - viewH]
    world.mutateComponent(player, "Transform", (t) => {
      t.x = 1190;
      t.y = 790;
    });
    for (let i = 0; i < 60; i++) {
      world.update(0.1);
    }
    const clampedCam = world.getComponent(cameraEntity, "Camera2D")!;
    expect(clampedCam.x).toBeLessThanOrEqual(400);
    expect(clampedCam.y).toBeLessThanOrEqual(200);
    expect(clampedCam.x).toBeGreaterThanOrEqual(0);
    expect(clampedCam.y).toBeGreaterThanOrEqual(0);

    // Move player near origin with leftward look-ahead -> clamped >= 0
    world.mutateComponent(player, "Transform", (t) => {
      t.x = 20;
      t.y = 20;
    });
    world.mutateComponent(player, "Velocity", (v) => { v.vx = -200; });
    for (let i = 0; i < 60; i++) {
      world.update(0.1);
    }
    const originCam = world.getComponent(cameraEntity, "Camera2D")!;
    expect(originCam.x).toBe(0);
    expect(originCam.y).toBe(0);
  });
});
