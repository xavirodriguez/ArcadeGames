import { World, CoreComponentRegistry, EventRegistry, MiniGameRunContext, RunState, ConfigService, Renderer, RenderContext } from "@arcadekernel/core";
import { CanvasRenderer } from "@arcadekernel/renderer-canvas";
import { EchoRunnerGame } from "../EchoRunnerGame";
import { PlatformerInputSystem } from "../../shared/systems/PlatformerInputSystem";
import { PlatformerJumpSystem } from "@arcadekernel/core";
import { EchoRunnerArcadeAdapter } from "../story/EchoRunnerEncounter";
import { EchoRunnerConfigSchema, EchoRunnerConfig } from "../types/EchoRunnerConfigSchema";
import { EchoRunnerInputComponent } from "../types/EchoRunnerTypes";
import { createThemeFromGameAccents } from "../../../theme/gameAccents";
import { resolveEchoRunnerPalette } from "../rendering/EchoRunnerVisualUtils";
import { createEchoRunnerTheme } from "../rendering/EchoRunnerPalette";

class TestEchoRunnerAdapter extends EchoRunnerArcadeAdapter {
  public getGame(): EchoRunnerGame | null {
    return this.game;
  }
  public buildTestResult(context: MiniGameRunContext, payload?: Record<string, unknown>) {
    return this.buildResult(context, payload);
  }
}

const mockPaintInstance = {
  reset: jest.fn(),
  setAntiAlias: jest.fn(),
  setStyle: jest.fn(),
  setColor: jest.fn(),
  setStrokeWidth: jest.fn(),
  setAlphaf: jest.fn()
};

jest.mock("@shopify/react-native-skia", () => ({
  Skia: {
    Color: jest.fn((col) => col),
    PaintStyle: { Fill: 0, Stroke: 1 },
    XYWHRect: jest.fn((x, y, w, h) => ({ x, y, w, h })),
    RRectXY: jest.fn((rect, rx, ry) => ({ rect, rx, ry })),
    Paint: jest.fn(() => mockPaintInstance),
    Path: {
      Make: jest.fn(() => ({
        addArc: jest.fn(),
        close: jest.fn(),
        moveTo: jest.fn(),
        lineTo: jest.fn()
      }))
    }
  }
}));

describe("Echo Runner Game Simulation Tests", () => {
  let game: EchoRunnerGame;
  let world: World<CoreComponentRegistry>;

  beforeEach(async () => {
    // Create game simulation using the seed
    game = new EchoRunnerGame({ seed: 41873 });
    await (game as any).onRegisterSystems();
    await (game as any).onInitializeEntities();
    world = game.getWorld();
    world.flush(); // Flush deferred commands to spawn segment templates
  });

  afterEach(() => {
    game?.destroy();
  });

  it("should maintain expected registered platformer and echorunner systems schedule snapshot", () => {
    const registeredSystems = (world.schedule as any).systems.map((s: any) => ({
      phase: s.phase,
      systemName: s.system.constructor.name
    }));

    expect(registeredSystems).toMatchSnapshot();
    expect(world.schedule.getSystems().length).toBeGreaterThan(0);
  });

  it("should throw a descriptive validation error when invalid config overrides are passed to ConfigService.load", () => {
    expect(() => {
      ConfigService.load("echorunner", EchoRunnerConfigSchema, { PLAYER_SPEED: -5 });
    }).toThrow(/Configuration validation failed for game "echorunner"/);

    expect(() => {
      ConfigService.load("echorunner", EchoRunnerConfigSchema, { TILE_SIZE: 0 });
    }).toThrow(/Configuration validation failed for game "echorunner"/);

    expect(() => {
      ConfigService.load("echorunner", EchoRunnerConfigSchema, { PLAYER_JUMP_VEL: "super_high" });
    }).toThrow(/Configuration validation failed for game "echorunner"/);

    expect(() => {
      ConfigService.load("echorunner", EchoRunnerConfigSchema, {
        PLAYER_JUMP_VEL: 200,
        PLAYER_MIN_JUMP_VEL: 250
      });
    }).toThrow(/Configuration validation failed for game "echorunner"/);
  });

  it("should correctly parse and apply valid config overrides when loaded via ConfigService.load", () => {
    const loaded = ConfigService.load<EchoRunnerConfig>("echorunner", EchoRunnerConfigSchema, {
      PLAYER_SPEED: 350,
      TILE_SIZE: 32
    });

    expect(loaded.PLAYER_SPEED).toBe(350);
    expect(loaded.TILE_SIZE).toBe(32);
    expect(loaded.DEATH_PLANE_Y).toBe(650);
    expect(loaded.worldWidth).toBe(800); // verify Zod defaults are merged
  });

  it("should initialize with 1 attempt, 0 deaths, 0 fragments, and 0 cores collected", () => {
    const state = game.getGameState();
    expect(state.attempts).toBe(1);
    expect(state.deaths).toBe(0);
    expect(state.fragments).toBe(0);
    expect(state.cores).toBe(0);
    expect(state.isGameOver).toBe(false);
  });

  it("should process physical movement input and alter player velocities", () => {
    // Set movement to the right
    game.setInputState({ moveLeft: false, moveRight: true });

    // Simulate some frames
    game.update(0.1);

    const playerEntity = world.query("PlatformerInput")[0];
    const vel = world.getComponent(playerEntity, "Velocity")!;
    expect(vel.vx).toBeGreaterThan(0);

    // Set movement to the left
    game.setInputState({ moveLeft: true, moveRight: false });
    game.update(0.1);
    expect(vel.vx).toBeLessThan(220); // Should decelerate or accelerate left
  });

  it("should maintain opposite directional state when partial input updates are sent", () => {
    const playerEntity = world.query("PlatformerInput")[0];

    // Send touch down for moveRight only
    game.setInputState({ moveRight: true });
    let inputComp = world.getComponent(playerEntity, "PlatformerInput") as any;
    expect(inputComp.moveDir).toBe(1);

    // Send jump trigger without passing moveRight/moveLeft
    game.setInputState({ jump: true });
    inputComp = world.getComponent(playerEntity, "PlatformerInput") as any;
    expect(inputComp.moveDir).toBe(1);

    // Send touch up for moveRight
    game.setInputState({ moveRight: false });
    inputComp = world.getComponent(playerEntity, "PlatformerInput") as any;
    expect(inputComp.moveDir).toBe(0);
  });

  it("should spend the grounded jump before preserving the remaining multi-jump budget and support short hops", () => {
    const playerEntity = world.query("PlatformerInput")[0];
    const inputSystem = new PlatformerInputSystem();
    const jumpSystem = new PlatformerJumpSystem();

    world.mutateComponent(playerEntity, "PlatformerJumper", (jumper) => {
      jumper.maxJumps = 2;
      jumper.jumpsRemaining = 2;
      jumper.coyoteTimer = 0;
      jumper.jumpBufferTimer = 0;
    });
    world.mutateComponent(playerEntity, "PlatformerGroundState", (ground) => {
      ground.isGrounded = true;
    });
    world.mutateComponent(playerEntity, "PlatformerInput", (input) => {
      input.jumpHeld = true;
    });

    inputSystem.update(world, 1 / 60);
    jumpSystem.update(world, 1 / 60);

    const jumperAfterJump = world.getComponent(playerEntity, "PlatformerJumper")!;
    const groundAfterJump = world.getComponent(playerEntity, "PlatformerGroundState")!;
    const velocityAfterJump = world.getComponent(playerEntity, "Velocity")!;
    const gravity = world.getComponent(playerEntity, "PlatformerGravityConfig")!;

    expect(groundAfterJump.isGrounded).toBe(false);
    expect(jumperAfterJump.jumpsRemaining).toBe(1);
    expect(velocityAfterJump.vy).toBe(-gravity.jumpVelocity);

    world.mutateComponent(playerEntity, "PlatformerInput", (input) => {
      input.jumpHeld = false;
    });
    inputSystem.update(world, 1 / 60);
    jumpSystem.update(world, 1 / 60);

    expect(world.getComponent(playerEntity, "Velocity")!.vy).toBe(-gravity.minJumpVelocity);
    expect(world.getComponent(playerEntity, "PlatformerJumper")!.jumpsRemaining).toBe(1);
  });

  it("should discard a Pulse press during cooldown rather than firing it later", () => {
    const playerEntity = world.query("EchoRunnerInput")[0];

    world.mutateComponent(playerEntity, "EchoRunnerInput", (input) => {
      (input as EchoRunnerInputComponent).pulseCooldown = 0.2;
      (input as EchoRunnerInputComponent).pulsePressed = false;
    });

    game.setInputState({ pulse: true });
    game.update(0.016);

    expect((world.getComponent(playerEntity, "EchoRunnerInput") as EchoRunnerInputComponent)!.pulsePressed).toBe(false);
    expect(world.query("Hitbox")).toHaveLength(0);

    for (let frame = 0; frame < 20; frame++) {
      game.update(0.016);
    }

    expect((world.getComponent(playerEntity, "EchoRunnerInput") as EchoRunnerInputComponent)!.pulseCooldown).toBe(0);
    expect(world.query("Hitbox")).toHaveLength(0);
  });

  it("should activate a matching state gate once when Pulse hits a state trigger", () => {
    const playerEntity = world.query("PlatformerInput")[0];
    const playerTransform = world.getComponent(playerEntity, "Transform")!;
    const switchEntity = world.createEntity();
    const gateEntity = world.createEntity();

    game.blueprints.get("state_switch")?.spawn(world, switchEntity, {
      x: playerTransform.x + 30,
      y: playerTransform.y,
      id: "test_switch",
      targetId: "test_gate"
    });
    game.blueprints.get("state_gate")?.spawn(world, gateEntity, {
      x: playerTransform.x + 80,
      y: playerTransform.y,
      id: "test_gate",
      targetId: "test_gate"
    });
    world.flush();

    const activated = jest.fn();
    game.getEventBus().on("StateTriggerActivated", activated);

    expect(world.getComponent(gateEntity, "StateGate")!.isOpen).toBe(false);
    expect(world.getComponent(gateEntity, "Collider2D")!.enabled).toBe(true);

    game.getEventBus().emit("hitbox:hit", {
      attacker: playerEntity,
      victim: switchEntity
    });

    expect(world.getComponent(switchEntity, "StateTrigger")!.activated).toBe(true);
    expect(world.getComponent(gateEntity, "StateGate")!.isOpen).toBe(true);
    expect(world.getComponent(gateEntity, "Collider2D")!.enabled).toBe(false);
    expect(activated).toHaveBeenCalledTimes(1);

    // Repeated hit events must not reactivate an already-used trigger.
    game.getEventBus().emit("hitbox:hit", {
      attacker: playerEntity,
      victim: switchEntity
    });
    expect(activated).toHaveBeenCalledTimes(1);
  });

  it("should trigger a Pulse attack on input, spawning a Hitbox child entity with TTL", () => {
    const playerEntity = world.query("PlatformerInput")[0];

    // Set pulse attack trigger
    game.setInputState({ pulse: true });

    // Update simulation frame
    game.update(0.016);

    // A pulse attack entity should have been created with Hitbox, Collider2D, and TTL
    const hitboxes = world.query("Hitbox");
    expect(hitboxes.length).toBe(1);

    const hitboxEntity = hitboxes[0];
    const ttl = world.getComponent(hitboxEntity, "TTL")!;
    expect(ttl).toBeDefined();
    expect(ttl.remaining).toBeCloseTo(0.15);

    const trans = world.getComponent(hitboxEntity, "Transform")!;
    expect(trans.parentEntity).toBe(playerEntity);
  });

  it("should damage enemies from the core hitbox event victim payload", () => {
    const playerEntity = world.query("PlatformerInput")[0];
    const enemyEntity = world.query("Enemy", "Health")[0];
    expect(playerEntity).toBeDefined();
    expect(enemyEntity).toBeDefined();

    const enemyHealth = world.getComponent(enemyEntity, "Health")!;
    const healthBefore = enemyHealth.current;

    game.getEventBus().emit("hitbox:hit", {
      attacker: playerEntity,
      victim: enemyEntity
    });

    expect(world.getComponent(enemyEntity, "Health")!.current).toBe(healthBefore - 1);
  });

  it("should decrease player health on contact with enemies unless invulnerable", () => {
    const playerEntity = world.query("PlatformerInput", "Health")[0];
    const enemyEntity = world.query("Enemy")[0];

    // Place enemy directly on top of the player
    const pTrans = world.getComponent(playerEntity, "Transform")!;

    world.mutateComponent(enemyEntity, "Transform", (t) => {
      t.x = pTrans.x;
      t.y = pTrans.y;
    });

    const healthBefore = world.getComponent(playerEntity, "Health")!.current;

    // Update simulation (0.0001s timestep so position is kept identical but systems run)
    game.update(0.0001);

    const healthAfter = world.getComponent(playerEntity, "Health")!.current;
    expect(healthAfter).toBeLessThan(healthBefore);

    // Player should now be invulnerable
    const health = world.getComponent(playerEntity, "Health")!;
    expect(health.invulnerableRemaining).toBeGreaterThan(0);
  });

  it("should emit game:over event and transition ArcadeKernel to GAME_OVER when core is collected", () => {
    // Transition ArcadeKernel from BOOT -> LOADING -> TITLE -> MENU -> PLAYING
    game.kernel.transitionTo("LOADING" as any);
    game.kernel.transitionTo("MENU" as any);
    game.kernel.transitionTo("PLAYING" as any);

    const runState = world.getResource<any>("RunState");
    expect(runState).toBeDefined();

    const gameOverListener = jest.fn();
    game.getEventBus().on("game:over", gameOverListener);

    // Simulate archive core collection
    runState.collectedPermanentIds.push("archive_core_1");

    // Advance simulation
    game.update(0.016);

    expect(game.isGameOver()).toBe(true);
    expect(gameOverListener).toHaveBeenCalledTimes(1);
    expect(game.kernel.getState()).toBe("GAME_OVER");
  });

  it("should render a frame with CanvasRenderer executing background and shape drawing functions on the 2D context", () => {
    const renderer = new CanvasRenderer();
    game.initializeRenderer(renderer as Renderer<CoreComponentRegistry, RenderContext>);

    const mockCtx: Partial<CanvasRenderingContext2D> = {
      canvas: { width: 800, height: 600 } as HTMLCanvasElement,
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
    };

    renderer.render(world, mockCtx as CanvasRenderingContext2D);

    // Verify specific drawing calls were executed on the 2D context
    expect(mockCtx.fillRect).toHaveBeenCalledWith(0, 0, 800, 600); // Letterbox / void fill
    expect(mockCtx.save).toHaveBeenCalled();
    expect(mockCtx.restore).toHaveBeenCalled();
    expect(mockCtx.translate).toHaveBeenCalled();
    expect(mockCtx.beginPath).toHaveBeenCalled();
    expect(mockCtx.fill).toHaveBeenCalled();
    expect(mockCtx.arc).toHaveBeenCalled();
  });

  it("should register and execute all Skia visual drawers on a frame draw call", () => {
    const registeredShapes = new Map<string, any>();
    const registeredEffects = new Map<string, any>();

    const skiaRenderer: Partial<Renderer<CoreComponentRegistry, RenderContext>> = {
      type: "skia",
      registerShape: (name: string, drawer: any) => { registeredShapes.set(name, drawer); },
      registerBackgroundEffect: (name: string, drawer: any) => { registeredEffects.set(name, drawer); },
    };

    game.initializeRenderer(skiaRenderer as Renderer<CoreComponentRegistry, RenderContext>);

    expect(registeredEffects.has("echo_bg")).toBe(true);
    expect(Array.from(registeredShapes.keys())).toEqual(
      expect.arrayContaining([
        "player",
        "fragment",
        "core",
        "node",
        "pulse_attack",
        "sentinel",
        "hopper",
        "watcher",
        "charger"
      ])
    );

    const mockSkiaCanvas = {
      save: jest.fn(),
      restore: jest.fn(),
      translate: jest.fn(),
      rotate: jest.fn(),
      scale: jest.fn(),
      drawRect: jest.fn(),
      drawLine: jest.fn(),
      drawCircle: jest.fn(),
      drawOval: jest.fn(),
      drawPath: jest.fn(),
      drawRoundRect: jest.fn(),
      drawRRect: jest.fn(),
    };

    // 1. Execute Skia Background Effect
    const bgDrawer = registeredEffects.get("echo_bg");
    bgDrawer.draw(mockSkiaCanvas, world);
    expect(mockSkiaCanvas.drawRect).toHaveBeenCalled();
    expect(mockSkiaCanvas.drawLine).toHaveBeenCalled();

    // 2. Execute Skia Player Shape Drawer
    const playerEntity = world.query("PlatformerInput")[0];
    const playerDrawer = registeredShapes.get("player");
    playerDrawer.draw(mockSkiaCanvas, world, playerEntity);

    expect(mockSkiaCanvas.save).toHaveBeenCalled();
    expect(mockSkiaCanvas.drawOval).toHaveBeenCalled();
    expect(mockSkiaCanvas.drawRect).toHaveBeenCalled();
    expect(mockSkiaCanvas.restore).toHaveBeenCalled();

    // 3. Execute enemy and collectible drawers
    const enemies = world.query("Enemy");
    for (const enemy of enemies) {
      const render = world.getComponent(enemy, "Render");
      if (render && render.shape && registeredShapes.has(render.shape)) {
        registeredShapes.get(render.shape).draw(mockSkiaCanvas, world, enemy);
      }
    }
    expect(mockSkiaCanvas.drawCircle).toHaveBeenCalled();
  });

  it("should throw a descriptive error when required player blueprint is missing during entity initialization", async () => {
    const badGame = new EchoRunnerGame({ seed: 12345 });
    // Intentionally bypass blueprint registration or clear blueprints
    (badGame as any).blueprints.blueprints.clear();
    await expect((badGame as any).onInitializeEntities()).rejects.toThrow("[EchoRunnerGame]");
  });

  it("should materialize level plan (tilemap, enemies, collectibles, player) during game.init() production path without manual flush", async () => {
    const prodGame = new EchoRunnerGame({ seed: 41873 });
    try {
      await prodGame.init();
      const prodWorld = prodGame.getWorld();

      // Verify all level elements exist immediately after init()
      const players = prodWorld.query("PlatformerInput");
      expect(players.length).toBeGreaterThan(0);

      const tilemaps = prodWorld.query("Tilemap");
      expect(tilemaps.length).toBeGreaterThan(0);

      const enemies = prodWorld.query("Enemy");
      expect(enemies.length).toBeGreaterThan(0);

      const collectibles = prodWorld.query("Collectible");
      expect(collectibles.length).toBeGreaterThan(0);
      expect(collectibles.some((entity) => prodWorld.getComponent(entity, "Collectible")?.kind === "coin")).toBe(true);
      expect(prodWorld.query("StateTrigger").length).toBeGreaterThan(0);
      expect(prodWorld.query("StateGate").length).toBeGreaterThan(0);
      expect(prodWorld.query("DeathZone").length).toBeGreaterThan(0);

      // Simulate 2 frames of gameplay update
      prodGame.update(0.016);
      prodGame.update(0.016);

      // Verify player is alive and level geometry remains intact
      const playerEntity = players[0];
      expect(prodWorld.isAlive(playerEntity)).toBe(true);

      const playerTrans = prodWorld.getComponent(playerEntity, "Transform");
      expect(playerTrans).toBeDefined();

      // Simulate input movement
      prodGame.setInputState({ moveRight: true });
      prodGame.update(0.1);

      const playerVel = prodWorld.getComponent(playerEntity, "Velocity");
      expect(playerVel?.vx).toBeGreaterThan(0);
    } finally {
      prodGame.destroy();
    }
  });

  it("should equip player with Collider2D and Health components, ensuring ground collision resolution", async () => {
    const testGame = new EchoRunnerGame({ seed: 41873 });
    try {
      await testGame.init();
      const testWorld = testGame.getWorld();
      const playerEntity = testWorld.query("PlatformerInput")[0];

      // Assert player possesses Collider2D and Health components
      expect(testWorld.hasComponent(playerEntity, "Collider2D")).toBe(true);
      expect(testWorld.hasComponent(playerEntity, "Health")).toBe(true);

      const initialTrans = testWorld.getComponent(playerEntity, "Transform")!;
      const initialY = initialTrans.y;

      // Update simulation over multiple frames (~0.6s) to allow gravity to pull player onto tilemap ground
      for (let i = 0; i < 40; i++) {
        testGame.update(0.016);
      }

      const groundState = testWorld.getComponent(playerEntity, "PlatformerGroundState")!;
      expect(groundState.isGrounded).toBe(true);

      const currentTrans = testWorld.getComponent(playerEntity, "Transform")!;
      // Player should be resting on the tile ground (~425 y) rather than falling endlessly into death plane (650+)
      expect(currentTrans.y).toBeLessThan(600);
      expect(currentTrans.y).toBeGreaterThan(initialY);
    } finally {
      testGame.destroy();
    }
  });

  it("should update worldX and worldY coordinates to match x and y after simulation ticks, including child entities", async () => {
    const testGame = new EchoRunnerGame({ seed: 41873 });
    try {
      await testGame.init();
      const testWorld = testGame.getWorld();
      const playerEntity = testWorld.query("PlatformerInput")[0];

      // Update frames until player is grounded
      for (let i = 0; i < 40; i++) {
        testGame.update(0.016);
      }

      let playerTrans = testWorld.getComponent(playerEntity, "Transform")!;
      // Player should be grounded at y ≈ 425 and worldY should follow y (not frozen at spawn 350)
      expect(Math.abs(playerTrans.worldY - playerTrans.y)).toBeLessThan(1.0);
      expect(playerTrans.worldY).toBeGreaterThan(400);

      const spawnWorldX = playerTrans.worldX;

      // Move player right
      testGame.setInputState({ moveRight: true });
      for (let i = 0; i < 10; i++) {
        testGame.update(0.016);
      }

      playerTrans = testWorld.getComponent(playerEntity, "Transform")!;
      expect(playerTrans.x).toBeGreaterThan(100);
      expect(playerTrans.worldX).toBeCloseTo(playerTrans.x, 1);
      expect(playerTrans.worldX).toBeGreaterThan(spawnWorldX);

      // Trigger pulse attack child entity
      testGame.setInputState({ pulse: true });
      testGame.update(0.016);

      const hitboxes = testWorld.query("Hitbox");
      expect(hitboxes.length).toBe(1);
      const pulseEntity = hitboxes[0];
      const pulseTrans = testWorld.getComponent(pulseEntity, "Transform")!;

      expect(pulseTrans.parentEntity).toBe(playerEntity);
      // Local x is dir * 25 (dir = 1), local y is 0.
      // So worldX should be playerTrans.worldX + 25, worldY should be playerTrans.worldY.
      expect(pulseTrans.worldX).toBeCloseTo(playerTrans.worldX + 25, 1);
      expect(Math.abs(pulseTrans.worldY - playerTrans.worldY)).toBeLessThan(1.0);
    } finally {
      testGame.destroy();
    }
  });

  it("should update GameConfig worldWidth/worldHeight with level dimensions and allow Camera2D to follow player beyond initial screen bounds", async () => {
    const testGame = new EchoRunnerGame({ seed: 41873 });
    try {
      await testGame.init();
      const testWorld = testGame.getWorld();
      const levelPlan = testGame.getLevelPlan();
      const gameConfig = testWorld.getResource<{ TILE_SIZE: number; worldWidth?: number; worldHeight?: number }>("GameConfig");

      expect(gameConfig).toBeDefined();
      expect(gameConfig?.worldWidth).toBe(levelPlan.totalWidth * (gameConfig?.TILE_SIZE ?? 40));
      expect(gameConfig?.worldHeight).toBe(levelPlan.totalHeight * (gameConfig?.TILE_SIZE ?? 40));
      expect(gameConfig?.worldWidth).toBeGreaterThan(1000);

      const cameraEntity = testWorld.query("Camera2D")[0];
      expect(cameraEntity).toBeDefined();

      const initialCam = testWorld.getComponent(cameraEntity, "Camera2D")!;
      const initialCamX = initialCam.x;

      // Move player significantly to the right
      testGame.setInputState({ moveRight: true });
      for (let i = 0; i < 120; i++) {
        testGame.update(0.016);
      }

      const playerEntity = testWorld.query("PlatformerInput")[0];
      const playerTrans = testWorld.getComponent(playerEntity, "Transform")!;
      expect(playerTrans.x).toBeGreaterThan(400);

      const updatedCam = testWorld.getComponent(cameraEntity, "Camera2D")!;
      expect(updatedCam.x).toBeGreaterThan(initialCamX);
      expect(updatedCam.x).toBeGreaterThan(0);
    } finally {
      testGame.destroy();
    }
  });

  it("should handle full gameplay death lifecycle by respawning player at active checkpoint and incrementing attempts and deaths", async () => {
    const lifecycleGame = new EchoRunnerGame({ seed: 41873 });
    try {
      await lifecycleGame.init();
      const testWorld = lifecycleGame.getWorld();
      const playerEntity = testWorld.query("PlatformerInput")[0];

      let state = lifecycleGame.getGameState();
      expect(state.attempts).toBe(1);
      expect(state.deaths).toBe(0);

      const runState = testWorld.getResource<RunState>("RunState");
      expect(runState).toBeDefined();
      runState!.activeCheckpoint = "checkpoint_node_1";

      const cpEntity = testWorld.createEntity();
      testWorld.addComponent(cpEntity, {
        type: "RespawnPoint",
        checkpointId: "checkpoint_node_1",
        x: 400,
        y: 300
      } as CoreComponentRegistry["RespawnPoint"] & { type: "RespawnPoint" });
      testWorld.flush();

      testWorld.mutateComponent(playerEntity, "Health", (h) => {
        h.current = 0;
      });

      // Frame 1: DeathSystem detects health <= 0, marks Dead, increments attempt and deaths
      lifecycleGame.update(0.016);

      state = lifecycleGame.getGameState();
      expect(state.deaths).toBe(1);
      expect(state.attempts).toBe(2);

      // Frame 2: RespawnSystem resets position to active checkpoint, restores health, removes Dead
      lifecycleGame.update(0.016);

      expect(testWorld.hasComponent(playerEntity, "Dead")).toBe(false);
      const playerTrans = testWorld.getComponent(playerEntity, "Transform")!;
      expect(playerTrans.x).toBe(400);
      expect(playerTrans.y).toBe(300);

      const health = testWorld.getComponent(playerEntity, "Health")!;
      expect(health.current).toBe(health.max);
    } finally {
      lifecycleGame.destroy();
    }
  });

  it("should kill the player when entering an authored death zone and emit the zone event once", async () => {
    const zoneGame = new EchoRunnerGame({ seed: 41873 });
    try {
      await zoneGame.init();
      const zoneWorld = zoneGame.getWorld();
      const playerEntity = zoneWorld.query("PlatformerInput")[0];
      const transform = zoneWorld.getComponent(playerEntity, "Transform")!;
      const zoneEntity = zoneWorld.createEntity();

      zoneGame.blueprints.get("death_zone")?.spawn(zoneWorld, zoneEntity, {
        x: transform.x,
        y: transform.y,
        id: "test_death_zone",
        halfWidth: 24,
        halfHeight: 24
      });
      zoneWorld.flush();

      const enteredZone = jest.fn();
      zoneGame.getEventBus().on("DeathZoneEntered", enteredZone);

      zoneGame.update(0.016);
      zoneGame.update(0.016);
      expect(zoneWorld.getComponent(playerEntity, "Health")!.current).toBe(0);
      expect(enteredZone).toHaveBeenCalledTimes(1);

      zoneGame.update(0.016);
      expect(zoneGame.getGameState().deaths).toBe(1);
    } finally {
      zoneGame.destroy();
    }
  });

  it("should activate an overlapping checkpoint and use it for the next respawn", () => {
    const playerEntity = world.query("PlatformerInput")[0];
    const playerTransform = world.getComponent(playerEntity, "Transform")!;
    const checkpointEntity = world.createEntity();
    const checkpointId = "echorunner_contract_checkpoint";
    const checkpointNodePosition = { x: playerTransform.x, y: playerTransform.y };
    const respawnPosition = { x: checkpointNodePosition.x, y: checkpointNodePosition.y - 10 };

    game.blueprints.get("checkpoint_node")?.spawn(world, checkpointEntity, {
      ...checkpointNodePosition,
      id: checkpointId
    });
    world.flush();

    expect(world.hasComponent(checkpointEntity, "Collider2D")).toBe(true);
    expect(world.hasComponent(checkpointEntity, "CollisionEvents")).toBe(true);

    const checkpointActivated = jest.fn();
    game.getEventBus().on("CheckpointActivated", checkpointActivated);

    // CollisionSystem2D populates trigger overlaps after the Simulation phase;
    // CheckpointSystem consumes that overlap on the next frame.
    game.update(0.016);
    game.update(0.016);

    const runState = world.getResource<RunState>("RunState");
    expect(runState?.activeCheckpoint).toBe(checkpointId);
    expect(checkpointActivated).toHaveBeenCalledTimes(1);

    world.mutateComponent(playerEntity, "Health", (health) => {
      health.current = 0;
    });
    game.update(0.016);
    game.update(0.016);

    const transform = world.getComponent(playerEntity, "Transform")!;
    expect(transform.x).toBe(respawnPosition.x);
    expect(transform.y).toBe(respawnPosition.y);
    expect(world.hasComponent(playerEntity, "Dead")).toBe(false);
  });

  it("should apply a configured death plane to the shared death system", async () => {
    const lifecycleGame = new EchoRunnerGame({
      seed: 41873,
      gameOptions: { rawConfig: { DEATH_PLANE_Y: 700 } }
    });
    try {
      await lifecycleGame.init();
      const testWorld = lifecycleGame.getWorld();
      const playerEntity = testWorld.query("PlatformerInput")[0];

      expect(testWorld.getResource<number>("DeathPlaneY")).toBe(700);

      testWorld.mutateComponent(playerEntity, "Transform", (transform) => {
        transform.y = 701;
      });

      lifecycleGame.update(0.016);
      expect(lifecycleGame.getGameState().deaths).toBe(1);
    } finally {
      lifecycleGame.destroy();
    }
  });

  it("should trigger death when falling below DeathPlaneY and respawn player at default start position", async () => {
    const lifecycleGame = new EchoRunnerGame({ seed: 41873 });
    try {
      await lifecycleGame.init();
      const testWorld = lifecycleGame.getWorld();
      const playerEntity = testWorld.query("PlatformerInput")[0];

      testWorld.mutateComponent(playerEntity, "Transform", (t) => {
        t.y = 1050;
      });

      // Frame 1: DeathSystem detects y >= DeathPlaneY
      lifecycleGame.update(0.016);
      expect(lifecycleGame.getGameState().deaths).toBe(1);

      // Frame 2: RespawnSystem resets player to start position (100, 350)
      lifecycleGame.update(0.016);
      const playerTrans = testWorld.getComponent(playerEntity, "Transform")!;
      expect(playerTrans.x).toBe(100);
      expect(playerTrans.y).toBe(350);
    } finally {
      lifecycleGame.destroy();
    }
  });

  it("should generate deterministic level plans when instantiated with identical seeds", async () => {
    const seed = 98765;
    const game1 = new EchoRunnerGame({ seed });
    const game2 = new EchoRunnerGame({ seed });
    const gameDifferentSeed = new EchoRunnerGame({ seed: 12345 });

    try {
      await game1.init();
      await game2.init();
      await gameDifferentSeed.init();

      const plan1 = game1.getLevelPlan();
      const plan2 = game2.getLevelPlan();
      const planDiff = gameDifferentSeed.getLevelPlan();

      expect(plan1).toBeDefined();
      expect(plan2).toBeDefined();

      // Deep equality check for determinism
      expect(plan1).toEqual(plan2);

      // Verify different seed produces different level plan
      expect(plan1).not.toEqual(planDiff);
    } finally {
      game1.destroy();
      game2.destroy();
      gameDifferentSeed.destroy();
    }
  });

  it("should reflect actual game state score in buildResult when payload score is omitted in EchoRunnerArcadeAdapter", async () => {
    const adapter = new TestEchoRunnerAdapter();
    const context: MiniGameRunContext = {
      runId: "test_run_01",
      encounterId: "echo_runner_dash_01",
      gameId: "echorunner",
      seed: 41873,
      config: { targetScore: 1500 },
      modifiers: []
    };

    const dummyHost = {} as HTMLElement;
    adapter.initialize(context, dummyHost);

    const gameInstance = adapter.getGame()!;
    await gameInstance.init();

    const runState = gameInstance.getWorld().getResource<RunState>("RunState");
    expect(runState).toBeDefined();
    runState!.collectedTemporalIds.push("frag_1", "frag_2"); // 2 * 10 = 20
    runState!.collectedPermanentIds.push("core_1"); // 1 * 100 = 100 -> score = 120

    const result = adapter.buildTestResult(context, {});
    expect(result.score).toBe(120);
    expect(gameInstance.getGameState().score).toBe(120);

    adapter.dispose();
  });

  it("should detect player overlapping collectibles and collect fragment and core entities", async () => {
    const testGame = new EchoRunnerGame({ seed: 41873 });
    try {
      await testGame.init();
      const testWorld = testGame.getWorld();
      const playerEntity = testWorld.query("PlatformerInput")[0];
      const playerTrans = testWorld.getComponent(playerEntity, "Transform")!;

      const pickupEvents: Array<{ value?: number; collectibleType?: string; playerEntity?: number }> = [];
      testGame.getEventBus().on("CollectiblePickedUp", (event) => {
        pickupEvents.push({
          value: event.value,
          collectibleType: event.collectibleType,
          playerEntity: event.playerEntity
        });
      });

      // Spawn a collectible fragment directly at player's position
      const fragEntity = testWorld.createEntity();
      testGame.blueprints.get("collectible_fragment")?.spawn(testWorld, fragEntity, {
        x: playerTrans.x,
        y: playerTrans.y,
        id: "test_frag_1"
      });
      testWorld.flush();

      expect(testWorld.isAlive(fragEntity)).toBe(true);

      // Advance game simulation frame to let CollisionSystem2D & CollectibleSystem process pickup
      testGame.update(0.016);

      // Collectible entity should be removed from world
      expect(testWorld.isAlive(fragEntity)).toBe(false);

      // RunState should have recorded collectible ID
      const runState = testWorld.getResource<any>("RunState");
      expect(runState.collectedTemporalIds).toContain("test_frag_1");
      expect(testGame.getGameState().fragments).toBeGreaterThan(0);
      expect(pickupEvents).toContainEqual({
        value: 10,
        collectibleType: "fragment",
        playerEntity
      });

      // Now spawn a collectible core at player's position
      const coreEntity = testWorld.createEntity();
      testGame.blueprints.get("collectible_core")?.spawn(testWorld, coreEntity, {
        x: playerTrans.x,
        y: playerTrans.y,
        id: "archive_core_1"
      });
      testWorld.flush();

      expect(testWorld.isAlive(coreEntity)).toBe(true);

      testGame.update(0.016);

      expect(testWorld.isAlive(coreEntity)).toBe(false);
      expect(runState.collectedPermanentIds).toContain("archive_core_1");
      expect(testGame.getGameState().cores).toBe(1);

      // Re-spawning a permanent collectible with the same ID must remain idempotent.
      const duplicateCoreEntity = testWorld.createEntity();
      testGame.blueprints.get("collectible_core")?.spawn(testWorld, duplicateCoreEntity, {
        x: playerTrans.x,
        y: playerTrans.y,
        id: "archive_core_1"
      });
      testWorld.flush();
      testGame.update(0.016);

      expect(testWorld.isAlive(duplicateCoreEntity)).toBe(false);
      expect(runState.collectedPermanentIds.filter((id: string) => id === "archive_core_1")).toHaveLength(1);
      expect(testGame.getGameState().cores).toBe(1);

      const currentPlayerTransform = testWorld.getComponent(playerEntity, "Transform")!;
      const coinEntity = testWorld.createEntity();
      testGame.blueprints.get("collectible_coin")?.spawn(testWorld, coinEntity, {
        x: currentPlayerTransform.x,
        y: currentPlayerTransform.y,
        id: "coin_test_1"
      });
      testWorld.flush();
      testGame.update(0.016);

      expect(testWorld.isAlive(coinEntity)).toBe(false);
      expect(testGame.getGameState().coins).toBe(1);
      expect(testGame.getGameState().fragments).toBe(1);
      expect(testGame.getGameState().score).toBe(130);
      expect(pickupEvents).toContainEqual({
        value: 20,
        collectibleType: "coin",
        playerEntity
      });
    } finally {
      testGame.destroy();
    }
  });

  it("should create echorunner theme via createThemeFromGameAccents with valid vfxProfile and colorMap", () => {
    const theme = createThemeFromGameAccents("echorunner");
    expect(theme).toBeDefined();
    expect(theme.vfxProfile?.backgroundLayers).toEqual(["echo_bg", "grid", "data_pillars"]);
    expect(theme.colorMap?.restorationCyan).toBe("#00D9FF");
    expect(theme.colorMap?.corruptionCrimson).toBe("#FF006E");
    expect(theme.colorMap?.archiveVoidDark).toBe("#060913");
  });

  it("should resolve theme colors dynamically from custom injected Theme without using default ECHO_PALETTE", async () => {
    const customTheme = createThemeFromGameAccents("echorunner", {
      colorMap: {
        player: "#ff0000",
        restorationCyan: "#ff0000",
        archiveVoidDark: "#112233",
        corruptionCrimson: "#990000"
      }
    });

    const themedGame = new EchoRunnerGame({ seed: 41873, theme: customTheme });
    try {
      await themedGame.init();
      const themedWorld = themedGame.getWorld();

      const palette = resolveEchoRunnerPalette(themedWorld);
      expect(palette.restorationCyan).toBe("#ff0000");
      expect(palette.archiveVoidDark).toBe("#112233");
      expect(palette.corruptionCrimson).toBe("#990000");

      // Verify rendering with custom theme executes without error
      const renderer = new CanvasRenderer();
      themedGame.initializeRenderer(renderer as Renderer<CoreComponentRegistry, RenderContext>);

      const mockCtx: Partial<CanvasRenderingContext2D> = {
        canvas: { width: 800, height: 600 } as HTMLCanvasElement,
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
      };

      renderer.render(themedWorld, mockCtx as CanvasRenderingContext2D);
      expect(mockCtx.fillRect).toHaveBeenCalledWith(0, 0, 800, 600);
    } finally {
      themedGame.destroy();
    }
  });

  it("should create distinct themes for dark, light, and sunset skins and resolve palette colors correctly", async () => {
    const darkTheme = createEchoRunnerTheme("dark");
    const lightTheme = createEchoRunnerTheme("light");
    const sunsetTheme = createEchoRunnerTheme("sunset");

    expect(darkTheme.colorMap?.archiveVoidDark).toBe("#060913");
    expect(lightTheme.colorMap?.archiveVoidDark).toBe("#f1f5f9");
    expect(sunsetTheme.colorMap?.archiveVoidDark).toBe("#fdf6e3");

    expect(darkTheme.lore?.subtitle).toBe("Restoration Protocol Active");
    expect(lightTheme.lore?.subtitle).toBe("Daylight Spectrum Active");
    expect(sunsetTheme.lore?.subtitle).toBe("Sunset Horizon Active");

    // Test light skin game instance
    const lightGame = new EchoRunnerGame({ seed: 41873, theme: lightTheme });
    try {
      await lightGame.init();
      const palette = resolveEchoRunnerPalette(lightGame.getWorld());
      expect(palette.archiveVoidDark).toBe("#f1f5f9");
      expect(palette.archiveSlate).toBe("#e2e8f0");
      expect(palette.restorationCyan).toBe("#0284c7");
      expect(palette.shadowColor).toBe("rgba(15, 23, 42, 0.15)");
      expect(palette.watcher).toBe("#0284c7");
    } finally {
      lightGame.destroy();
    }

    // Test sunset skin game instance
    const sunsetGame = new EchoRunnerGame({ seed: 41873, theme: sunsetTheme });
    try {
      await sunsetGame.init();
      const palette = resolveEchoRunnerPalette(sunsetGame.getWorld());
      expect(palette.archiveVoidDark).toBe("#fdf6e3");
      expect(palette.archiveSlate).toBe("#fef3c7");
      expect(palette.restorationCyan).toBe("#e11d48");
      expect(palette.corruptionCrimson).toBe("#c026d3");
    } finally {
      sunsetGame.destroy();
    }
  });
});
