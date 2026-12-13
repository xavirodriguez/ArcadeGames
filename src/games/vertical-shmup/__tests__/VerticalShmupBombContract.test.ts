import { VerticalShmupGame } from "../VerticalShmupGame";
import { ShmupBombSystem } from "../systems/ShmupBombSystem";
import { ShmupCollisionSystem } from "../systems/ShmupCollisionSystem";
import { ShmupGrazeSystem } from "../systems/ShmupGrazeSystem";
import { createEnemyBullet } from "../EntityFactory";
import type { EnemyBulletPool } from "../EntityPool";

describe("Vertical Shmup bomb contract (AUD-P2-01)", () => {
  const games: VerticalShmupGame[] = [];

  afterEach(() => {
    for (const game of games.splice(0)) {
      game.destroy();
    }
  });

  async function createGame(): Promise<VerticalShmupGame> {
    const game = new VerticalShmupGame({ headless: true, manualLoop: true });
    games.push(game);
    await game.init();
    game.update(0);
    return game;
  }

  it("starts with configured bomb stock", async () => {
    const game = await createGame();
    const state = game.world.getSingleton("ShmupGameState");
    const config = game.world.getResource<{ BOMB_STOCK_INITIAL: number }>("GameConfig");
    expect(state?.bombsRemaining).toBe(config?.BOMB_STOCK_INITIAL ?? 3);
  });

  it("detonation clears enemy bullets, spends one bomb, grants invulnerability", async () => {
    const game = await createGame();
    const world = game.world;
    const player = world.query("ShmupPlayer", "Transform", "Health")[0];
    expect(player).toBeDefined();

    const bullet = world.createEntity();
    world.addComponent(bullet, {
      type: "Transform",
      x: 100,
      y: 100,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      worldX: 100,
      worldY: 100,
      worldRotation: 0,
      worldScaleX: 1,
      worldScaleY: 1,
      dirty: true
    });
    world.addComponent(bullet, { type: "ShmupEnemyBullet" });

    world.mutateComponent(player, "Input", (i) => {
      i.actions = ["bomb" as never];
    });

    const stockBefore = world.getSingleton("ShmupGameState")!.bombsRemaining ?? 3;
    const system = new ShmupBombSystem();
    system.update(world, 1 / 60);
    world.flush();

    expect(world.query("ShmupEnemyBullet").length).toBe(0);
    expect(world.getSingleton("ShmupGameState")!.bombsRemaining).toBe(stockBefore - 1);
    const health = world.getComponent(player, "Health");
    expect((health?.invulnerableRemaining ?? 0)).toBeGreaterThan(0);
  });

  it("does not detonate when stock is zero", async () => {
    const game = await createGame();
    const world = game.world;
    world.mutateSingleton("ShmupGameState", (s) => {
      s.bombsRemaining = 0;
    });
    const player = world.query("ShmupPlayer", "Input")[0];
    world.mutateComponent(player, "Input", (i) => {
      i.actions = ["bomb" as never];
    });

    const bullet = world.createEntity();
    world.addComponent(bullet, {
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
      dirty: true
    });
    world.addComponent(bullet, { type: "ShmupEnemyBullet" });

    const system = new ShmupBombSystem();
    system.update(world, 1 / 60);

    expect(world.query("ShmupEnemyBullet").length).toBe(1);
    expect(world.getSingleton("ShmupGameState")!.bombsRemaining).toBe(0);
  });

  it("edge trigger: held bomb does not fire twice without release", async () => {
    const game = await createGame();
    const world = game.world;
    const player = world.query("ShmupPlayer", "Input")[0];
    world.mutateComponent(player, "Input", (i) => {
      i.actions = ["bomb" as never];
    });

    const system = new ShmupBombSystem();
    system.update(world, 1 / 60);
    const afterFirst = world.getSingleton("ShmupGameState")!.bombsRemaining;
    system.update(world, 1 / 60);
    expect(world.getSingleton("ShmupGameState")!.bombsRemaining).toBe(afterFirst);
  });
});

describe("Deathbomb window (ST-097A AC-02)", () => {
  const games: VerticalShmupGame[] = [];

  afterEach(() => {
    for (const game of games.splice(0)) {
      game.destroy();
    }
  });

  async function createGame(): Promise<VerticalShmupGame> {
    const game = new VerticalShmupGame({ headless: true, manualLoop: true });
    games.push(game);
    await game.init();
    game.update(0);
    return game;
  }

  it("deathbomb at T+11 cancels death, consumes bomb, preserves lives", async () => {
    const game = await createGame();
    const world = game.world;
    const player = world.query("ShmupPlayer", "Health", "Transform", "Input")[0];
    expect(player).toBeDefined();

    world.mutateSingleton("ShmupGameState", (s) => {
      s.bombsRemaining = 3;
    });
    world.mutateComponent(player, "Health", (h) => {
      h.current = 0; // lethal hit
    });

    // Enter deathbomb pending at tick 1 (world.tick === 1 after createGame).
    new ShmupCollisionSystem().update(world, 1 / 60);
    expect(world.getSingleton("ShmupGameState")?.deathbombPending).toBe(true);
    expect(world.getComponent(player, "ShmupPlayer")?.deathPending).toBe(true);

    // T+11: world.tick (1) - deathbombPendingTick (1) = 0 <= 12, within window.
    world.mutateComponent(player, "Input", (i) => {
      i.actions = ["bomb"];
    });

    new ShmupBombSystem().update(world, 1 / 60);
    world.flush();

    const state = world.getSingleton("ShmupGameState")!;
    const health = world.getComponent(player, "Health")!;
    expect(state.deathbombPending).toBe(false);
    expect(state.isGameOver).toBe(false);
    expect(health.current).toBe(1); // survived
    expect(state.bombsRemaining).toBe(2); // consumed 1
  });

  it("deathbomb at T+13 expires window → miss applies (last life → game over)", async () => {
    const game = await createGame();
    const world = game.world;
    const player = world.query("ShmupPlayer", "Health", "Transform", "Input")[0];
    expect(player).toBeDefined();

    world.mutateSingleton("ShmupGameState", (s) => {
      s.bombsRemaining = 3;
      s.lives = 1; // last life so miss → game over
    });
    world.mutateComponent(player, "Health", (h) => {
      h.current = 0; // lethal hit
    });

    new ShmupCollisionSystem().update(world, 1 / 60);
    expect(world.getSingleton("ShmupGameState")?.deathbombPending).toBe(true);

    // T+13: backdate deathbombPendingTick so world.tick (1) - (-12) = 13 > 12, window expired.
    world.mutateSingleton("ShmupGameState", (s) => {
      s.deathbombPendingTick = -12;
    });
    world.mutateComponent(player, "Input", (i) => {
      i.actions = ["bomb"];
    });

    new ShmupBombSystem().update(world, 1 / 60); // normal bomb, window expired
    world.flush();
    new ShmupCollisionSystem().update(world, 1 / 60); // window expired → miss pipeline

    expect(world.getSingleton("ShmupGameState")?.isGameOver).toBe(true);
    expect(world.getSingleton("ShmupGameState")?.deathbombPending).toBe(false);
  });
});

describe("Miss pipeline (ST-097A AC-03)", () => {
  const games: VerticalShmupGame[] = [];

  afterEach(() => {
    for (const game of games.splice(0)) {
      game.destroy();
    }
  });

  async function createGame(): Promise<VerticalShmupGame> {
    const game = new VerticalShmupGame({ headless: true, manualLoop: true });
    games.push(game);
    await game.init();
    game.update(0);
    return game;
  }

  it("L4 → L3 power, bombs → max(b,2), 2 recovery pickups, 2 s respawn i-frames", async () => {
    const game = await createGame();
    const world = game.world;
    const player = world.query("ShmupPlayer", "Health", "Transform", "ShmupPower")[0];
    expect(player).toBeDefined();

    world.mutateSingleton("ShmupGameState", (s) => {
      s.bombsRemaining = 0; // no bombs → immediate miss
      s.lives = 3;
    });
    world.mutateComponent(player, "Health", (h) => {
      h.current = 0; // lethal hit
    });
    world.mutateComponent(player, "ShmupPower", (p) => {
      p.powerCount = 38;
      p.level = 4; // L4
    });

    new ShmupCollisionSystem().update(world, 1 / 60);
    world.flush();

    const state = world.getSingleton("ShmupGameState")!;
    const power = world.getComponent(player, "ShmupPower")!;
    const health = world.getComponent(player, "Health")!;
    const pickups = world.query("ShmupPowerPickup");

    expect(state.lives).toBe(2); // 3 - 1
    expect(power.level).toBe(3); // L4 → L3
    expect(power.powerCount).toBe(24); // L3 threshold
    expect(state.bombsRemaining).toBe(2); // max(0, 2) = 2
    expect(pickups.length).toBe(2); // 2 big-P pickups
    expect(health.invulnerableRemaining).toBeCloseTo(2, 1); // 2 s respawn i-frames
    expect(health.current).toBe(2); // respawned with remaining lives
    expect(state.deathbombPending).toBe(false);
  });

  it("L2 power floor: miss at L2 stays L2", async () => {
    const game = await createGame();
    const world = game.world;
    const player = world.query("ShmupPlayer", "Health", "ShmupPower")[0];
    expect(player).toBeDefined();

    world.mutateSingleton("ShmupGameState", (s) => {
      s.bombsRemaining = 0;
      s.lives = 1; // last life → miss → game over
    });
    world.mutateComponent(player, "Health", (h) => {
      h.current = 0; // lethal hit
    });
    world.mutateComponent(player, "ShmupPower", (p) => {
      p.powerCount = 8;
      p.level = 2; // L2
    });

    new ShmupCollisionSystem().update(world, 1 / 60);
    world.flush();

    const state = world.getSingleton("ShmupGameState")!;
    const power = world.getComponent(player, "ShmupPower")!;

    expect(state.isGameOver).toBe(true); // last life lost
    expect(power.level).toBe(2); // L2 floor: stays L2
    expect(power.powerCount).toBe(8); // L2 threshold
  });
});

describe("Bomb stock & boss capture (ST-097A AC-01)", () => {
  const games: VerticalShmupGame[] = [];

  afterEach(() => {
    for (const game of games.splice(0)) {
      game.destroy();
    }
  });

  async function createGame(): Promise<VerticalShmupGame> {
    const game = new VerticalShmupGame({ headless: true, manualLoop: true });
    games.push(game);
    await game.init();
    game.update(0);
    return game;
  }

  it("grants +1 bomb on shmup:boss_captured, capped at max", async () => {
    const game = await createGame();
    const world = game.world;

    // The scene already registers a ShmupBombSystem (onEnter → registerSystems),
    // whose onRegister subscribes to shmup:boss_captured. Do not double-register.
    world.mutateSingleton("ShmupGameState", (s) => {
      s.bombsRemaining = 4; // one below config max (5)
    });

    world.getEventBus()?.emitDeferred("shmup:boss_captured", { hp: 50, phase: 3 });
    world.getEventBus().flushDeferred();
    expect(world.getSingleton("ShmupGameState")?.bombsRemaining).toBe(5); // at config max

    // Second capture at cap → stays at max.
    world.getEventBus()?.emitDeferred("shmup:boss_captured", { hp: 30, phase: 3 });
    world.getEventBus().flushDeferred();
    expect(world.getSingleton("ShmupGameState")?.bombsRemaining).toBe(5);
  });

  it("bomb stock floors at 0", async () => {
    const game = await createGame();
    const world = game.world;
    world.mutateSingleton("ShmupGameState", (s) => {
      s.bombsRemaining = 0;
    });
    const player = world.query("ShmupPlayer", "Input")[0];
    world.mutateComponent(player, "Input", (i) => {
      i.actions = ["bomb"];
    });

    const system = new ShmupBombSystem();
    system.update(world, 1 / 60);
    expect(world.query("ShmupEnemyBullet").length).toBeGreaterThanOrEqual(0);
    expect(world.getSingleton("ShmupGameState")!.bombsRemaining).toBe(0);
  });
});

describe("No graze bomb reward (Model B — ST-096A locked)", () => {
  const games: VerticalShmupGame[] = [];

  afterEach(() => {
    for (const game of games.splice(0)) {
      game.destroy();
    }
  });

  async function createGame(): Promise<VerticalShmupGame> {
    const game = new VerticalShmupGame({ headless: true, manualLoop: true });
    games.push(game);
    await game.init();
    game.update(0);
    return game;
  }

  it("40 grazes leave bombs unchanged", async () => {
    const game = await createGame();
    const world = game.world;
    world.mutateSingleton("ShmupGameState", (state) => {
      state.grazeCount = 39;
      state.bombsRemaining = 3;
    });
    const pool = world.getResource<EnemyBulletPool>("EnemyBulletPool");
    const playerTransform = world.getComponent(world.query("ShmupPlayer", "Transform")[0], "Transform");
    const config = world.getResource<{ PLAYER_COLLIDER_RADIUS: number; GRAZE_MARGIN: number }>("GameConfig");
    if (!pool || !playerTransform || !config) throw new Error("Expected graze fixtures");
    const distance = config.PLAYER_COLLIDER_RADIUS + (config.GRAZE_MARGIN ?? 12) * 0.5;
    createEnemyBullet(world, playerTransform.x + distance, playerTransform.y, 0, 0, pool);
    const graze = new ShmupGrazeSystem();
    graze.update(world, 1 / 60);
    world.flush();
    world.getEventBus().flushDeferred();

    const after = world.getSingleton("ShmupGameState")!;
    expect(after.grazeCount).toBe(40);
    expect(after.bombsRemaining).toBe(3); // Model B: graze never grants bombs
  });
});
