import { PlatformerGame } from "../PlatformerGame";

const FIXED_DT = 1 / 60;

async function createGroundedPlatformerGame(seed = 41873) {
  const game = new PlatformerGame({ seed });
  await game.init();
  const world = game.getWorld();
  const player = world.query("PlatformerInput")[0];
  const camera = world.query("Camera2D")[0];

  // Step until the player lands on the intro normal floor
  for (let i = 0; i < 40; i++) {
    game.update(FIXED_DT);
    const ground = world.getComponent(player, "PlatformerGroundState");
    if (ground?.isGrounded) break;
  }

  return { game, world, player, camera };
}

describe("Platformer Locomotion and Camera Feel", () => {
  it("accelerates quickly to 80% of max speed without exceeding PLAYER_SPEED", async () => {
    const { game, world, player } = await createGroundedPlatformerGame();
    try {
      expect(world.getComponent(player, "PlatformerGroundState")?.isGrounded).toBe(true);

      game.setInputState({ moveRight: true });
      let ticksTo80 = -1;
      let maxObservedVx = 0;

      for (let tick = 1; tick <= 30; tick++) {
        game.update(FIXED_DT);
        const vx = world.getComponent(player, "Velocity")!.vx;
        maxObservedVx = Math.max(maxObservedVx, vx);
        if (ticksTo80 === -1 && vx >= 160) {
          ticksTo80 = tick;
        }
      }

      // Before tuning: 126 ticks (2.10s). After tuning: <= 15 ticks (0.25s).
      expect(ticksTo80).toBeGreaterThan(0);
      expect(ticksTo80).toBeLessThanOrEqual(15);
      expect(maxObservedVx).toBeGreaterThan(180);
      expect(maxObservedVx).toBeLessThanOrEqual(200);
    } finally {
      game.destroy();
    }
  });

  it("stops cleanly on input release and brakes even faster with explicit brake input", async () => {
    const runStopTest = async (useBrake: boolean) => {
      const { game, world, player } = await createGroundedPlatformerGame();
      try {
        game.setInputState({ moveRight: true });
        for (let i = 0; i < 20; i++) game.update(FIXED_DT);
        expect(world.getComponent(player, "Velocity")!.vx).toBeGreaterThan(170);

        game.setInputState({ moveRight: false, brake: useBrake });
        let ticksToStop = -1;
        for (let tick = 1; tick <= 20; tick++) {
          game.update(FIXED_DT);
          if (world.getComponent(player, "Velocity")!.vx === 0) {
            ticksToStop = tick;
            break;
          }
        }
        return ticksToStop;
      } finally {
        game.destroy();
      }
    };

    const passiveTicks = await runStopTest(false);
    const brakeTicks = await runStopTest(true);

    expect(passiveTicks).toBeGreaterThan(0);
    expect(passiveTicks).toBeLessThanOrEqual(8);
    expect(brakeTicks).toBeGreaterThan(0);
    expect(brakeTicks).toBeLessThanOrEqual(passiveTicks);
  });

  it("reverses direction crisply without excessive inertia", async () => {
    const { game, world, player } = await createGroundedPlatformerGame();
    try {
      game.setInputState({ moveRight: true });
      for (let i = 0; i < 20; i++) game.update(FIXED_DT);
      expect(world.getComponent(player, "Velocity")!.vx).toBeGreaterThan(170);

      game.setInputState({ moveRight: false, moveLeft: true });
      let ticksToZero = -1;
      let ticksToNeg80 = -1;

      for (let tick = 1; tick <= 30; tick++) {
        game.update(FIXED_DT);
        const vx = world.getComponent(player, "Velocity")!.vx;
        if (ticksToZero === -1 && vx <= 0) ticksToZero = tick;
        if (ticksToNeg80 === -1 && vx <= -160) {
          ticksToNeg80 = tick;
          break;
        }
      }

      expect(ticksToZero).toBeGreaterThan(0);
      expect(ticksToZero).toBeLessThanOrEqual(8);
      expect(ticksToNeg80).toBeGreaterThan(0);
      expect(ticksToNeg80).toBeLessThanOrEqual(20);
    } finally {
      game.destroy();
    }
  });

  it("keeps air steering responsive yet distinct from ground acceleration", async () => {
    const { game, world, player } = await createGroundedPlatformerGame();
    try {
      const profile = world.getComponent(player, "LocomotionProfile")!;
      expect(profile.air.steeringMultiplier).toBeGreaterThan(0.25);
      expect(profile.air.steeringMultiplier).toBeLessThan(1);

      // Jump from standstill and steer right in mid-air
      game.setInputState({ jump: true, moveRight: true });
      game.update(FIXED_DT);
      game.setInputState({ jump: false, moveRight: true });

      for (let i = 0; i < 15; i++) game.update(FIXED_DT);

      const groundState = world.getComponent(player, "PlatformerGroundState")!;
      const airVx = world.getComponent(player, "Velocity")!.vx;
      expect(groundState.isGrounded).toBe(false);
      expect(airVx).toBeGreaterThan(40);
      expect(airVx).toBeLessThan(120);
    } finally {
      game.destroy();
    }
  });

  it("preserves slide posture, momentum policy, and dash behavior", async () => {
    const { game, world, player } = await createGroundedPlatformerGame();
    try {
      const profile = world.getComponent(player, "LocomotionProfile")!;
      expect(profile.momentum.preserveMomentum).toBe(1);

      // Build speed then slide
      game.setInputState({ moveRight: true });
      for (let i = 0; i < 15; i++) game.update(FIXED_DT);
      game.setInputState({ moveRight: true, slide: true });
      game.update(FIXED_DT);

      expect(world.getComponent(player, "PlatformerPosture")?.current).toBe("sliding");

      // Release slide and wait minimum duration to recover standing posture
      game.setInputState({ moveRight: true, slide: false });
      for (let i = 0; i < 25; i++) game.update(FIXED_DT);
      expect(world.getComponent(player, "PlatformerPosture")?.current).toBe("standing");

      // Trigger dash
      game.setInputState({ moveRight: true, dash: true });
      game.update(FIXED_DT);
      expect(world.getComponent(player, "Velocity")!.vx).toBeGreaterThanOrEqual(400);
    } finally {
      game.destroy();
    }
  });

  it("tracks player with agile horizontal smoothing and velocity-proportional look-ahead", async () => {
    const { game, world, player, camera } = await createGroundedPlatformerGame();
    try {
      const initialCam = world.getComponent(camera, "Camera2D")!;
      expect(initialCam.lookAheadX).toBe(90);
      expect(initialCam.smoothingX).toBe(9);
      expect(initialCam.smoothingY).toBe(3.5);
      expect(initialCam.verticalDeadzone).toBe(45);
      expect(initialCam.lookAheadMaxSpeed).toBe(200);

      // At rest: zero look-ahead relative to player center
      const idlePlayerX = world.getComponent(player, "Transform")!.x;
      expect(initialCam.targetX).toBeCloseTo(idlePlayerX - 400, 3);

      // Run right far enough to unclamp from left world edge (x=0) while staying on intro_01
      game.setInputState({ moveRight: true });
      for (let i = 0; i < 190; i++) game.update(FIXED_DT);

      const runningCam = world.getComponent(camera, "Camera2D")!;
      const runningPlayerX = world.getComponent(player, "Transform")!.x;
      const runningCamCenterX = runningCam.x + 400;
      expect(runningCam.x).toBeGreaterThan(0);
      expect(runningCamCenterX).toBeGreaterThan(runningPlayerX + 40);

      // Reverse direction while still away from left clamp -> camera leads left of player
      game.setInputState({ moveRight: false, moveLeft: true });
      for (let i = 0; i < 35; i++) game.update(FIXED_DT);

      const leftCam = world.getComponent(camera, "Camera2D")!;
      const leftPlayerX = world.getComponent(player, "Transform")!.x;
      const leftCamCenterX = leftCam.x + 400;
      expect(leftCam.x).toBeGreaterThan(0);
      expect(leftCamCenterX).toBeLessThan(leftPlayerX - 30);
    } finally {
      game.destroy();
    }
  });
});
