import { World, TouchInputState } from "@arcadekernel/core";
import { AsteroidsGame } from "../AsteroidsGame";
import { createShip } from "../EntityFactory";
import { LOCAL_HUMAN_PLAYER_ID } from "../types/AsteroidTypes";
import { AsteroidsComponentRegistry, AsteroidsEventRegistry } from "../types/AsteroidRegistry";

describe("AsteroidInputSystem TouchInputState Integration", () => {
  let game: AsteroidsGame;

  afterEach(() => {
    if (game) {
      game.destroy();
    }
  });

  it("should process ship rotation, thrust, and shooting from TouchInputState", async () => {
    game = new AsteroidsGame({ headless: true, gameOptions: { seed: 12345 } });
    await game.init();
    const world = game.getWorld();

    const touchState = new TouchInputState();
    world.setResource("TouchInputState", touchState);

    const players = world.query("LocalPlayer", "Transform", "Velocity");
    expect(players.length).toBeGreaterThan(0);
    const shipEntity = players[0];

    const initialTransform = { ...world.getComponent(shipEntity, "Transform")! };
    const initialVel = { ...world.getComponent(shipEntity, "Velocity")! };

    // 1. Simulate joystick rotation (moveX = 1.0)
    touchState.setMoveAxis(1.0, 0);
    world.update(1 / 60);

    const rotatedTransform = world.getComponent(shipEntity, "Transform")!;
    expect(rotatedTransform.rotation).not.toEqual(initialTransform.rotation);

    // 2. Simulate thrust (moveY = -1.0)
    touchState.setMoveAxis(0, -1.0);
    world.update(1 / 60);

    const thrustVel = world.getComponent(shipEntity, "Velocity")!;
    expect(Math.hypot(thrustVel.vx, thrustVel.vy)).toBeGreaterThan(Math.hypot(initialVel.vx, initialVel.vy));

    // Reset axis
    touchState.setMoveAxis(0, 0);

    // 3. Simulate shooting button
    const bulletCountBefore = world.query("Bullet").length;
    touchState.setButton("shoot", true);
    world.update(1 / 60);

    const bulletCountAfter = world.query("Bullet").length;
    expect(bulletCountAfter).toBeGreaterThan(bulletCountBefore);
  });

  // ---------------------------------------------------------------------------
  // C2 characterization: current real semantics of the touch joystick as
  // consumed by AsteroidInputSystem + computeShipPhysics. These tests pin the
  // behaviour that existed before the C2 routing fix; they must keep passing
  // after it. Conventions (verified in source):
  //  - Screen coordinates, y grows downward; rotation 0 faces +X (right),
  //    positive rotation turns clockwise on screen (y-down trig).
  //  - moveY !== 0 and hypot(moveX, moveY) > 0.15  => ABSOLUTE orientation:
  //    targetAngle = atan2(moveY, moveX), approached shortest-arc, limited to
  //    SHIP_ROTATION_SPEED * dt per tick (rotationAmount is NOT consulted).
  //  - moveY === 0 and moveX !== 0 => RELATIVE rotation: rotationAmount =
  //    moveX, rotation += moveX * SHIP_ROTATION_SPEED * dt (no deadzone here).
  //  - moveY !== 0 but hypot <= 0.15 => dead band: neither branch applies
  //    (the rotationAmount branch is consumed by the moveY branch).
  //  - Thrust in the targetAngle branch iff moveY < -0.25 || dist > 0.5 ||
  //    "thrust" touch button; in the pure-X branch only via the button.
  //  - Keyboard/gamepad actions arrive through the entity Input component;
  //    buttons compose by union (hasAction OR). computeShipPhysics precedence:
  //    targetAngle > axes.rotate_x/horizontal > rotateLeft/rotateRight.
  //  - C2 finding (fixed in AsteroidsGame): LocalPredictionSystem used to run
  //    computeShipPhysics a second time in single-player (NullTransport), so
  //    component-driven rotation/thrust applied 2x per tick while touch-only
  //    input applied 1x. Prediction is now registered only when multiplayer;
  //    the precedence tests below pin the single-application semantics.
  // ---------------------------------------------------------------------------
  describe("C2 joystick characterization (TouchInputState -> AsteroidInputSystem)", () => {
    const DT = 1 / 60;
    const STEP = Math.PI * DT; // SHIP_ROTATION_SPEED (Math.PI) * dt

    async function makeLocalGame(): Promise<{
      world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>;
      touchState: TouchInputState;
      ship: number;
      rotation0: number;
    }> {
      game = new AsteroidsGame({ headless: true, gameOptions: { seed: 12345 } });
      await game.init();
      const world = game.getWorld();
      const touchState = new TouchInputState();
      world.setResource("TouchInputState", touchState);
      const ship = world.query("LocalPlayer", "Transform", "Velocity")[0];
      expect(ship).toBeDefined();
      return { world, touchState, ship, rotation0: world.getComponent(ship, "Transform")!.rotation };
    }

    const rotationOf = (world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>, ship: number): number =>
      world.getComponent(ship, "Transform")!.rotation;
    const speedOf = (world: World<AsteroidsComponentRegistry, AsteroidsEventRegistry>, ship: number): number => {
      const v = world.getComponent(ship, "Velocity")!;
      return Math.hypot(v.vx, v.vy);
    };

    it("neutral stick: no rotation, no thrust, no bullets", async () => {
      const { world, ship, rotation0 } = await makeLocalGame();
      world.update(DT);
      expect(rotationOf(world, ship)).toBe(rotation0);
      expect(speedOf(world, ship)).toBe(0);
      expect(world.query("Bullet")).toHaveLength(0);
    });

    it("pure X right (moveY = 0): relative rotation by moveX * step, no thrust", async () => {
      const { world, touchState, ship, rotation0 } = await makeLocalGame();
      touchState.setMoveAxis(1, 0);
      world.update(DT);
      expect(rotationOf(world, ship)).toBeCloseTo(rotation0 + STEP, 10);
      expect(speedOf(world, ship)).toBe(0);
    });

    it("pure X partial (0.1, 0): proportional relative rotation, no deadzone in this branch", async () => {
      const { world, touchState, ship, rotation0 } = await makeLocalGame();
      touchState.setMoveAxis(0.1, 0);
      world.update(DT);
      expect(rotationOf(world, ship)).toBeCloseTo(rotation0 + 0.1 * STEP, 10);
    });

    it("pure X left (-1, 0): relative rotation in the negative direction", async () => {
      const { world, touchState, ship, rotation0 } = await makeLocalGame();
      touchState.setMoveAxis(-1, 0);
      world.update(DT);
      expect(rotationOf(world, ship)).toBeCloseTo(rotation0 - STEP, 10);
      expect(speedOf(world, ship)).toBe(0);
    });

    it("up (0, -1): absolute targetAngle -PI/2 approached by one step, with thrust", async () => {
      const { world, touchState, ship, rotation0 } = await makeLocalGame();
      touchState.setMoveAxis(0, -1);
      world.update(DT);
      expect(rotationOf(world, ship)).toBeCloseTo(rotation0 - STEP, 10);
      expect(speedOf(world, ship)).toBeGreaterThan(0);
    });

    it("down (0, 1): absolute targetAngle +PI/2 approached by one step, and thrust (dist > 0.5)", async () => {
      const { world, touchState, ship, rotation0 } = await makeLocalGame();
      touchState.setMoveAxis(0, 1);
      world.update(DT);
      expect(rotationOf(world, ship)).toBeCloseTo(rotation0 + STEP, 10);
      expect(speedOf(world, ship)).toBeGreaterThan(0);
    });

    it("diagonal up-right (0.7, -0.7): absolute targetAngle -PI/4, step-limited, with thrust", async () => {
      const { world, touchState, ship, rotation0 } = await makeLocalGame();
      touchState.setMoveAxis(0.7, -0.7);
      world.update(DT);
      // One tick cannot cover PI/4; rotation moves exactly one step toward it.
      expect(rotationOf(world, ship)).toBeCloseTo(rotation0 - STEP, 10);
      expect(speedOf(world, ship)).toBeGreaterThan(0);
    });

    it("tiny diagonal (0.1, 0.1): dist <= 0.15 dead band consumes the branch — no rotation, no thrust", async () => {
      const { world, touchState, ship, rotation0 } = await makeLocalGame();
      touchState.setMoveAxis(0.1, 0.1);
      world.update(DT);
      expect(rotationOf(world, ship)).toBe(rotation0);
      expect(speedOf(world, ship)).toBe(0);
    });

    it("release to center: rotation and thrust stop on the following tick", async () => {
      const { world, touchState, ship, rotation0 } = await makeLocalGame();
      touchState.setMoveAxis(1, 0);
      world.update(DT);
      const afterDeflection = rotationOf(world, ship);
      expect(afterDeflection).toBeCloseTo(rotation0 + STEP, 10);

      touchState.setMoveAxis(0, 0); // releaseState() equivalent (joystick onFinalize)
      world.update(DT);
      expect(rotationOf(world, ship)).toBe(afterDeflection);
      expect(speedOf(world, ship)).toBe(0);
    });

    it("absolute target across the ±PI boundary takes the shortest arc", async () => {
      const { world, touchState, ship } = await makeLocalGame();
      world.mutateComponent(ship, "Transform", (t) => { t.rotation = Math.PI - 0.05; });
      const target = Math.atan2(-0.01, -1); // just above -PI
      touchState.setMoveAxis(-1, -0.01);
      world.update(DT);
      world.update(DT);
      expect(rotationOf(world, ship)).toBeCloseTo(target, 5);
    });

    it("simultaneous rotate + shoot: ship turns and fires a bullet owned by local-0", async () => {
      const { world, touchState, ship, rotation0 } = await makeLocalGame();
      touchState.setMoveAxis(1, 0);
      touchState.setButton("shoot", true);
      world.update(DT);
      expect(rotationOf(world, ship)).toBeCloseTo(rotation0 + STEP, 10);
      const bullets = world.query("Bullet");
      expect(bullets).toHaveLength(1);
      expect(world.getComponent(bullets[0], "Bullet")?.ownerId).toBe(LOCAL_HUMAN_PLAYER_ID);
    });

    it("keyboard actions still rotate with a neutral stick (union composition)", async () => {
      const { world, ship, rotation0 } = await makeLocalGame();
      game.setInputState({ rotateRight: true });
      world.update(DT);
      expect(rotationOf(world, ship)).toBeCloseTo(rotation0 + STEP, 10);
    });

    it("precedence: entity axes.rotate_x beats touch relative rotationAmount on pure X", async () => {
      const { world, touchState, ship, rotation0 } = await makeLocalGame();
      game.setInputState({ rotationAmount: -1 }); // writes axes.rotate_x = -1
      touchState.setMoveAxis(1, 0); // touch alone would rotate +STEP
      world.update(DT);
      expect(rotationOf(world, ship)).toBeCloseTo(rotation0 - STEP, 10);
    });

    it("precedence: touch absolute targetAngle beats entity axes.rotate_x", async () => {
      const { world, touchState, ship, rotation0 } = await makeLocalGame();
      game.setInputState({ rotationAmount: 1 }); // writes axes.rotate_x = +1 (would rotate +STEP)
      touchState.setMoveAxis(0, -1); // absolute -PI/2: rotates -STEP from 0
      world.update(DT);
      expect(rotationOf(world, ship)).toBeCloseTo(rotation0 - STEP, 10);
      expect(speedOf(world, ship)).toBeGreaterThan(0);
    });

    it("touch affects only the LocalPlayer ship, never a second ship in the same World", async () => {
      const { world, touchState, ship } = await makeLocalGame();
      const other = createShip({ world, x: 600, y: 100, playerId: "player-2" });
      touchState.setMoveAxis(1, 0);
      touchState.setButton("shoot", true);
      world.update(DT);

      expect(rotationOf(world, other)).toBe(0);
      const owners = world.query("Bullet").map((b) => world.getComponent(b, "Bullet")?.ownerId);
      expect(owners).toEqual([LOCAL_HUMAN_PLAYER_ID]);
      expect(rotationOf(world, ship)).not.toBe(0);
    });

    it("restart leaves no residual input on the new local ship", async () => {
      const { touchState } = await makeLocalGame();
      game.setInputState({ thrust: true, shoot: true, rotateRight: true });
      touchState.setMoveAxis(1, 0);
      touchState.setButton("shoot", true);

      await game.restart();

      const world = game.getWorld();
      const ships = world.query("LocalPlayer", "Input");
      expect(ships).toHaveLength(1);
      const input = world.getComponent(ships[0], "Input")!;
      expect(input.actions).toHaveLength(0);
    });
  });
});
