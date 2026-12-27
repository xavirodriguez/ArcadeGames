import { World, CoreComponentRegistry } from "@arcadekernel/core";
import { CanvasRenderer } from "@arcadekernel/renderer-canvas";
import { PlatformerGame } from "../PlatformerGame";

describe("Platformer Game Simulation Tests", () => {
  let game: PlatformerGame;
  let world: World<CoreComponentRegistry>;

  beforeEach(async () => {
    game = new PlatformerGame({ seed: 41873 });
    await game.init();
    world = game.getWorld();
    world.flush();
  });

  it("should verify end-to-end simulation chain: input -> velocity -> transform -> camera", () => {
    const playerEntity = world.query("PlatformerInput")[0];
    const cameraEntity = world.query("Camera2D")[0];

    const initialTransform = { ...world.getComponent(playerEntity, "Transform")! };

    // Set input right
    game.setInputState({ moveRight: true });
    game.update(0.1);

    const inputComp = world.getComponent(playerEntity, "PlatformerInput") as { moveDir: number } | undefined;
    expect(inputComp?.moveDir).toBe(1);

    const vel = world.getComponent(playerEntity, "Velocity")!;
    expect(vel.vx).toBeGreaterThan(0);

    const newTransform = world.getComponent(playerEntity, "Transform")!;
    expect(newTransform.x).toBeGreaterThan(initialTransform.x);

    const cameraComp = world.getComponent(cameraEntity, "Camera2D")!;
    // Camera target top-left X = (player.x + proportionalLookAheadX) - (screenWidth / 2)
    const maxLookAheadX = cameraComp.lookAheadX ?? 0;
    const maxSpeed = cameraComp.lookAheadMaxSpeed;
    const expectedLookAhead = maxSpeed && maxSpeed > 0
      ? Math.max(-1, Math.min(1, vel.vx / maxSpeed)) * maxLookAheadX
      : Math.sign(vel.vx) * maxLookAheadX;
    expect(cameraComp.targetX).toBeCloseTo(newTransform.x + expectedLookAhead - 400, 5);
  });

  it("should initialize with level plan and player entity", () => {
    const state = game.getGameState();
    expect(state.attempts).toBe(1);
    expect(state.lives).toBe(3);
    expect(state.score).toBe(0);
    expect(state.isGameOver).toBe(false);

    const players = world.query("PlatformerInput");
    expect(players.length).toBe(1);

    const cameras = world.query("Camera2D");
    expect(cameras.length).toBe(1);
    const cameraComp = world.getComponent(cameras[0], "Camera2D")!;
    expect(cameraComp.followEntity).toBe(players[0]);
  });

  it("should execute jump and apply gravity physics", () => {
    const playerEntity = world.query("PlatformerInput")[0];

    // Simulate jump input
    game.setInputState({ jump: true });
    game.update(0.016);

    const vel = world.getComponent(playerEntity, "Velocity")!;
    expect(vel.vy).toBeLessThan(0); // Upward jump velocity

    // Release jump and step forward to observe gravity pulled downward
    game.setInputState({ jump: false });
    for (let i = 0; i < 20; i++) {
      game.update(0.016);
    }

    const updatedVel = world.getComponent(playerEntity, "Velocity")!;
    expect(updatedVel.vy).toBeGreaterThan(vel.vy); // Gravity accelerates downwards
  });

  it("should process physical movement, dash, and double jump input", () => {
    const playerEntity = world.query("PlatformerInput")[0];

    // Move right
    game.setInputState({ moveRight: true });
    game.update(0.1);

    let vel = world.getComponent(playerEntity, "Velocity")!;
    expect(vel.vx).toBeGreaterThan(0);

    // Trigger dash
    game.setInputState({ dash: true });
    game.update(0.016);
    vel = world.getComponent(playerEntity, "Velocity")!;
    expect(vel.vx).toBeGreaterThanOrEqual(400);

    // Double jump check
    const jumper = world.getComponent(playerEntity, "PlatformerJumper") as { maxJumps: number } | undefined;
    expect(jumper?.maxJumps).toBe(2);
  });

  it("should maintain opposite directional state when partial input updates are sent", () => {
    const playerEntity = world.query("PlatformerInput")[0];

    // Send touch down for moveRight only
    game.setInputState({ moveRight: true });
    let inputComp = world.getComponent(playerEntity, "PlatformerInput") as { moveDir: number } | undefined;
    expect(inputComp?.moveDir).toBe(1);

    // Send jump trigger without passing moveRight/moveLeft
    game.setInputState({ jump: true });
    inputComp = world.getComponent(playerEntity, "PlatformerInput") as { moveDir: number } | undefined;
    expect(inputComp?.moveDir).toBe(1);

    // Send touch up for moveRight
    game.setInputState({ moveRight: false });
    inputComp = world.getComponent(playerEntity, "PlatformerInput") as { moveDir: number } | undefined;
    expect(inputComp?.moveDir).toBe(0);
  });

  it("should materialize level plan (tilemap, collectibles, goal, player) during game.init() production path without manual flush", async () => {
    const prodGame = new PlatformerGame({ seed: 41873 });
    try {
      await prodGame.init();
      const prodWorld = prodGame.getWorld();

      const players = prodWorld.query("PlatformerInput");
      expect(players.length).toBe(1);

      const tilemaps = prodWorld.query("Tilemap");
      expect(tilemaps.length).toBeGreaterThan(0);

      const goals = prodWorld.query("LevelGoal");
      expect(goals.length).toBeGreaterThan(0);

      prodGame.update(0.016);
      prodGame.setInputState({ moveRight: true });
      prodGame.update(0.1);

      const playerVel = prodWorld.getComponent(players[0], "Velocity");
      expect(playerVel?.vx).toBeGreaterThan(0);
    } finally {
      prodGame.destroy();
    }
  });

  it("should complete level when reaching the goal entity", () => {
    const playerEntity = world.query("PlatformerInput")[0];
    const goals = world.query("LevelGoal");
    expect(goals.length).toBeGreaterThan(0);

    const goalEntity = goals[0];
    const gTrans = world.getComponent(goalEntity, "Transform")!;

    // Move player directly to goal position
    world.mutateComponent(playerEntity, "Transform", (t) => {
      t.x = gTrans.x;
      t.y = gTrans.y;
    });

    game.update(0.1);

    expect(game.isGameOver()).toBe(true);
    const state = game.getGameState();
    expect(state.isGameOver).toBe(true);
  });

  it("should decrease player health on collision with enemy", () => {
    const playerEntity = world.query("PlatformerInput", "Health")[0];
    const enemies = world.query("Enemy");
    expect(enemies.length).toBeGreaterThan(0);

    const enemyEntity = enemies[0];
    const eTrans = world.getComponent(enemyEntity, "Transform")!;

    // Move enemy onto player
    world.mutateComponent(playerEntity, "Transform", (t) => {
      t.x = eTrans.x;
      t.y = eTrans.y;
    });

    const initialHealth = world.getComponent(playerEntity, "Health")!.current;
    game.update(0.001);

    const newHealth = world.getComponent(playerEntity, "Health")!.current;
    expect(newHealth).toBeLessThan(initialHealth);
  });

  it("should support custom levelData in configuration", async () => {
    const customData = {
      grammar: ["custom_tag"],
      templates: [
        {
          id: "custom_segment",
          entry: { x: 0, y: 5 },
          exit: { x: 10, y: 5 },
          bounds: { width: 10, height: 10 },
          difficulty: 1,
          tags: ["custom_tag"],
          tileData: Array(10).fill(Array(10).fill(0)),
          spawnPoints: []
        }
      ]
    };

    const customGame = new PlatformerGame({ seed: 123, levelData: customData });
    await customGame.init();

    const goals = customGame.getWorld().query("LevelGoal");
    expect(goals.length).toBe(0);
  });

  it("keeps the classic level as the default experience", () => {
    expect(world.query("Enemy").length).toBeGreaterThan(0);
    expect(world.query("LevelGoal").length).toBeGreaterThan(0);
  });

  it("integrates the opt-in locomotion campaign, moving-platform transport and slide controls", async () => {
    const campaignGame = new PlatformerGame({
      seed: 41873,
      gameOptions: { levelSet: "locomotion" }
    });
    try {
      await campaignGame.init();
      const campaignWorld = campaignGame.getWorld();
      const playerEntity = campaignWorld.query("PlatformerInput")[0];
      expect(campaignWorld.hasComponent(playerEntity, "Collider2D")).toBe(true);
      expect(campaignWorld.hasComponent(playerEntity, "PlatformerPosture")).toBe(true);

      const profile = campaignWorld.getComponent(playerEntity, "LocomotionProfile") as {
        momentum: { preserveMomentum: number };
      };
      expect(profile.momentum.preserveMomentum).toBe(1);

      const tilemapEntity = campaignWorld.query("Tilemap")[0];
      const tilemap = campaignWorld.getComponent(tilemapEntity, "Tilemap")!;
      const tileIds = new Set(tilemap.data.flat());
      // The campaign grammar stitches three authored sections into one playable route.
      expect(tilemap.data[0].length).toBeGreaterThan(24);
      expect(tileIds.has(2)).toBe(true);
      expect(tileIds.has(3) || tileIds.has(7)).toBe(true);
      expect(tileIds.has(5)).toBe(true);
      expect(tileIds.has(6)).toBe(true);
      expect(campaignWorld.query("MovingPlatform")).toHaveLength(1);
      const ceilings = campaignWorld.query("Tag").filter((entity) => {
        const tag = campaignWorld.getComponent(entity, "Tag") as { tags?: string[] } | undefined;
        return tag?.tags?.includes("LocomotionCeiling") === true;
      });
      expect(ceilings).toHaveLength(1);

      campaignGame.setInputState({ slide: true });
      expect(
        (campaignWorld.getComponent(playerEntity, "PlatformerInput") as { slideHeld: boolean }).slideHeld
      ).toBe(true);
      campaignGame.setInputState({ slide: false });
      expect(
        (campaignWorld.getComponent(playerEntity, "PlatformerInput") as { slideHeld: boolean }).slideHeld
      ).toBe(false);
    } finally {
      campaignGame.destroy();
    }
  });

  it("advances the campaign moving platform during Platformer simulation", async () => {
    const campaignGame = new PlatformerGame({
      seed: 41873,
      gameOptions: { levelSet: "locomotion" }
    });
    try {
      await campaignGame.init();
      const campaignWorld = campaignGame.getWorld();
      const platform = campaignWorld.query("MovingPlatform")[0];
      const before = campaignWorld.getComponent(platform, "Transform")!.x;
      campaignGame.update(0.1);
      const after = campaignWorld.getComponent(platform, "Transform")!.x;
      expect(after).not.toBe(before);
    } finally {
      campaignGame.destroy();
    }
  });

  it("should initialize renderer and render frame cleanly", () => {
    const renderer = new CanvasRenderer();
    expect(() => game.initializeRenderer(renderer as any)).not.toThrow();

    const dummyCtx = {
      canvas: { width: 800, height: 600 },
      clearRect: jest.fn(),
      save: jest.fn(),
      restore: jest.fn(),
      translate: jest.fn(),
      rotate: jest.fn(),
      scale: jest.fn(),
      beginPath: jest.fn(),
      moveTo: jest.fn(),
      lineTo: jest.fn(),
      stroke: jest.fn(),
      fill: jest.fn(),
      fillRect: jest.fn(),
      strokeRect: jest.fn(),
      rect: jest.fn(),
      clip: jest.fn(),
      arc: jest.fn(),
      ellipse: jest.fn(),
      closePath: jest.fn(),
      createLinearGradient: jest.fn().mockReturnValue({ addColorStop: jest.fn() }),
      createRadialGradient: jest.fn().mockReturnValue({ addColorStop: jest.fn() }),
      roundRect: jest.fn(),
    } as unknown as CanvasRenderingContext2D;

    expect(() => renderer.render(world, dummyCtx)).not.toThrow();
  });

  it("should collect collectibles when player overlaps them", () => {
    const playerEntity = world.query("PlatformerInput")[0];
    const playerTrans = world.getComponent(playerEntity, "Transform")!;

    // Spawn a collectible fragment directly at player's position
    const fragEntity = world.createEntity();
    game.blueprints.get("collectible_fragment")?.spawn(world, fragEntity, {
      x: playerTrans.x,
      y: playerTrans.y,
      id: "plat_frag_1"
    });
    world.flush();

    expect(world.isAlive(fragEntity)).toBe(true);

    game.update(0.016);

    expect(world.isAlive(fragEntity)).toBe(false);
    expect(game.getGameState().score).toBeGreaterThan(0);
  });
});
