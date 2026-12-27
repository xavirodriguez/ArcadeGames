import { ProjectileParams, World, WorldUtils } from "@arcadekernel/core";
import { VerticalShmupGame } from "../VerticalShmupGame";
import { EnemyBulletPool, PlayerBulletPool } from "../EntityPool";
import { createEnemy } from "../EntityFactory";
import {
  BULLET_REJECTED_RATE_LIMIT_TICKS,
  ENEMY_BULLET_CAP,
  ENEMY_BULLET_POOL_IDLE,
  PLAYER_BULLET_CAP,
  PLAYER_BULLET_POOL_IDLE,
  SHMUP_BULLET_BUDGET_RESOURCE
} from "../bullets/ShmupBulletBudget";
import { ShmupBulletBudgetSystem } from "../systems/ShmupBulletBudgetSystem";
import type { ShmupBulletBudget, ShmupBulletRejectedEvent, ShmupComponentRegistry, ShmupEventRegistry } from "../types/ShmupTypes";
import type { ShmupConfig } from "../types/ShmupConfigSchema";

type ShmupWorld = World<ShmupComponentRegistry, ShmupEventRegistry>;

const ENEMY_TTL = 600;

/** Deterministic static enemy-bullet params; all positions stay inside the boundary. */
function enemyBulletParams(i: number, ttl: number = ENEMY_TTL): ProjectileParams {
  return {
    x: 40 + (i % 64) * 8,
    y: 40 + Math.floor(i / 64) * 8,
    dx: 0,
    dy: 0,
    size: 4,
    color: "#ff8844",
    ttl
  };
}

function playerBulletParams(i: number, ttl: number = ENEMY_TTL): ProjectileParams {
  return {
    x: 40 + (i % 64) * 8,
    y: 1200 + Math.floor(i / 64) * 8,
    dx: 0,
    dy: 0,
    size: 4,
    color: "#88ccff",
    ttl
  };
}

describe("Vertical Shmup bullet budget (ST-094A / ADR-011)", () => {
  const games: VerticalShmupGame[] = [];

  afterEach(() => {
    for (const game of games.splice(0)) game.destroy();
  });

  async function createGame(): Promise<VerticalShmupGame> {
    const game = new VerticalShmupGame({ headless: true, manualLoop: true });
    games.push(game);
    await game.init();
    game.update(0);
    return game;
  }

  async function createSeededGame(seed: number): Promise<VerticalShmupGame> {
    const game = new VerticalShmupGame({ headless: true, manualLoop: true, gameOptions: { seed } });
    games.push(game);
    await game.init();
    game.update(0);
    return game;
  }

  function requireBudget(world: ShmupWorld): ShmupBulletBudget {
    const budget = world.getResource<ShmupBulletBudget>(SHMUP_BULLET_BUDGET_RESOURCE);
    if (!budget) throw new Error("Expected ShmupBulletBudget resource");
    return budget;
  }

  function requireEnemyPool(world: ShmupWorld): EnemyBulletPool {
    const pool = world.getResource<EnemyBulletPool>("EnemyBulletPool");
    if (!pool) throw new Error("Expected EnemyBulletPool resource");
    return pool;
  }

  function requirePlayerPool(world: ShmupWorld): PlayerBulletPool {
    const pool = world.getResource<PlayerBulletPool>("PlayerBulletPool");
    if (!pool) throw new Error("Expected PlayerBulletPool resource");
    return pool;
  }

  /**
   * Isolates the bullet field: no endless spawns, no pattern volleys from the
   * pre-spawned squad, auto-fire off (ST-099A default is always-on), and any
   * bullets already spawned during init are reclaimed, so bullet counts are
   * driven exclusively by the test script.
   */
  function isolateBulletField(world: ShmupWorld): void {
    const config = world.getResource<ShmupConfig>("GameConfig");
    if (config) {
      world.setResource("GameConfig", { ...config, SPAWN_INTERVAL: 1e9 });
    }
    world.setResource("ShmupAutoFire", false);
    for (const enemy of world.query("ShmupEnemy", "BulletPattern")) {
      world.mutateComponent(enemy, "BulletPattern", (pattern) => {
        pattern.cooldownRemaining = 1e9;
      });
    }
    for (const bullet of world.query("ShmupEnemyBullet")) {
      WorldUtils.removeOrReclaim(world, bullet);
    }
    for (const bullet of world.query("ShmupPlayerBullet")) {
      WorldUtils.removeOrReclaim(world, bullet);
    }
    world.flush();
  }

  function fillEnemyPool(world: ShmupWorld, pool: EnemyBulletPool, count: number): number {
    let accepted = 0;
    for (let i = 0; i < count; i += 1) {
      if (pool.tryAcquireBullet(world, enemyBulletParams(i)) !== undefined) accepted += 1;
    }
    return accepted;
  }

  it("installs the ShmupBulletBudget resource with config caps and registers the reconcile system (Input phase, before spawns)", async () => {
    const game = await createGame();
    const world = game.world;
    isolateBulletField(world);
    game.update(1 / 60); // reconcile derived counters after isolation
    const budget = requireBudget(world);
    expect(budget.enemyCap).toBe(ENEMY_BULLET_CAP);
    expect(budget.playerCap).toBe(PLAYER_BULLET_CAP);
    expect(budget.enemyActive).toBe(0);
    expect(budget.playerActive).toBe(0);
    expect(world.isSnapshotResourceRegistered(SHMUP_BULLET_BUDGET_RESOURCE)).toBe(false);

    const config = world.getResource<ShmupConfig>("GameConfig");
    expect(config?.ENEMY_BULLET_CAP).toBe(512);
    expect(config?.PLAYER_BULLET_CAP).toBe(128);
    expect(config?.ENEMY_BULLET_POOL_IDLE).toBe(640);
    expect(config?.PLAYER_BULLET_POOL_IDLE).toBe(160);

    const systems = world.schedule.getSystems();
    expect(systems.some((s) => s instanceof ShmupBulletBudgetSystem)).toBe(true);
  });

  it("prewarms both pools at init (not on the first tick) with initialSize = cap and maxSize = idle cap", async () => {
    const game = new VerticalShmupGame({ headless: true, manualLoop: true });
    games.push(game);
    await game.init();
    // No game.update() call: prewarm happened during init, before any tick.
    const enemyPool = requireEnemyPool(game.world);
    const playerPool = requirePlayerPool(game.world);
    expect(enemyPool.size).toBeGreaterThanOrEqual(ENEMY_BULLET_CAP);
    expect(enemyPool.capacity).toBe(ENEMY_BULLET_POOL_IDLE);
    expect(playerPool.size).toBeGreaterThanOrEqual(PLAYER_BULLET_CAP);
    expect(playerPool.capacity).toBe(PLAYER_BULLET_POOL_IDLE);
  });

  it("AC-01: the 513th enemy bullet and the 129th player bullet are rejected with undefined, query stays at the cap", async () => {
    const game = await createGame();
    const world = game.world;
    isolateBulletField(world);
    game.update(1 / 60); // reconcile derived counters after isolation
    const enemyPool = requireEnemyPool(world);
    const playerPool = requirePlayerPool(world);
    const budget = requireBudget(world);

    expect(fillEnemyPool(world, enemyPool, ENEMY_BULLET_CAP + 8)).toBe(ENEMY_BULLET_CAP);
    expect(enemyPool.tryAcquireBullet(world, enemyBulletParams(900))).toBeUndefined();
    expect(world.query("ShmupEnemyBullet")).toHaveLength(ENEMY_BULLET_CAP);
    expect(budget.enemyActive).toBe(ENEMY_BULLET_CAP);

    let playerAccepted = 0;
    for (let i = 0; i < PLAYER_BULLET_CAP + 4; i += 1) {
      if (playerPool.tryAcquireBullet(world, playerBulletParams(i)) !== undefined) playerAccepted += 1;
    }
    expect(playerAccepted).toBe(PLAYER_BULLET_CAP);
    expect(playerPool.tryAcquireBullet(world, playerBulletParams(200))).toBeUndefined();
    expect(world.query("ShmupPlayerBullet")).toHaveLength(PLAYER_BULLET_CAP);
    expect(budget.playerActive).toBe(PLAYER_BULLET_CAP);

    // Pools are independent: the player cap does not consume the enemy budget.
    expect(enemyPool.tryAcquireBullet(world, enemyBulletParams(901))).toBeUndefined();
    expect(budget.enemyActive).toBe(ENEMY_BULLET_CAP);
  });

  it("AC-01 determinism: two seeded runs with the same 513-request script produce identical hashes", async () => {
    const script = (game: VerticalShmupGame): void => {
      const world = game.world;
      isolateBulletField(world);
      game.update(1 / 60); // reconcile derived counters after isolation
      const pool = requireEnemyPool(world);
      for (let i = 0; i < ENEMY_BULLET_CAP + 5; i += 1) {
        pool.tryAcquireBullet(world, enemyBulletParams(i), 7);
      }
    };

    const first = await createSeededGame(4242);
    const second = await createSeededGame(4242);
    script(first);
    script(second);

    expect(first.world.query("ShmupEnemyBullet")).toHaveLength(ENEMY_BULLET_CAP);
    expect(second.world.query("ShmupEnemyBullet")).toHaveLength(ENEMY_BULLET_CAP);
    expect(first.hash()).toBe(second.hash());
  });

  it("acquireBullet (test-only alias) throws an explicit error at the cap instead of rejecting silently", async () => {
    const game = await createGame();
    const world = game.world;
    isolateBulletField(world);
    game.update(1 / 60);
    const pool = requireEnemyPool(world);
    fillEnemyPool(world, pool, ENEMY_BULLET_CAP);
    expect(() => pool.acquireBullet(world, enemyBulletParams(950))).toThrow(/active cap/);
  });

  it("reclaim: destroying 10 bullets and advancing one tick frees exactly 10 slots (11th is rejected)", async () => {
    const game = await createGame();
    const world = game.world;
    isolateBulletField(world);
    game.update(1 / 60); // reconcile derived counters after isolation
    const pool = requireEnemyPool(world);
    const budget = requireBudget(world);

    fillEnemyPool(world, pool, ENEMY_BULLET_CAP);
    expect(world.query("ShmupEnemyBullet")).toHaveLength(ENEMY_BULLET_CAP);

    const victims = world.query("ShmupEnemyBullet").slice(0, 10);
    for (const victim of victims) {
      WorldUtils.removeOrReclaim(world, victim);
    }
    world.flush();
    expect(world.query("ShmupEnemyBullet")).toHaveLength(ENEMY_BULLET_CAP - 10);

    // The budget system reconciles the derived counter once per tick (Input phase).
    game.update(1 / 60);
    expect(budget.enemyActive).toBe(ENEMY_BULLET_CAP - 10);

    let accepted = 0;
    for (let i = 0; i < 10; i += 1) {
      if (pool.tryAcquireBullet(world, enemyBulletParams(600 + i)) !== undefined) accepted += 1;
    }
    expect(accepted).toBe(10);
    expect(pool.tryAcquireBullet(world, enemyBulletParams(700))).toBeUndefined();
    expect(world.query("ShmupEnemyBullet")).toHaveLength(ENEMY_BULLET_CAP);
    expect(budget.enemyActive).toBe(ENEMY_BULLET_CAP);
  });

  it("AC-02 reuse: a released bullet re-acquired has fresh-spawn graze/TTL/velocity/transform state", async () => {
    const game = await createGame();
    const world = game.world;
    isolateBulletField(world);
    game.update(1 / 60);
    const pool = requireEnemyPool(world);

    const first = pool.tryAcquireBullet(world, enemyBulletParams(0));
    if (first === undefined) throw new Error("Expected first bullet");
    world.mutateComponent(first, "ShmupEnemyBullet", (b) => {
      b.grazed = true;
    });
    world.mutateComponent(first, "TTL", (t) => {
      t.remaining = 0.5;
      t.timeLeft = 0.5;
    });
    world.mutateComponent(first, "Velocity", (v) => {
      v.vx = 99;
      v.vy = 99;
    });

    world.reclaimEntity(first);
    world.flush();

    const reused = pool.tryAcquireBullet(world, enemyBulletParams(1));
    const fresh = pool.tryAcquireBullet(world, enemyBulletParams(2));
    if (reused === undefined || fresh === undefined) throw new Error("Expected re-acquired bullets");

    for (const bullet of [reused, fresh]) {
      expect(world.getComponent(bullet, "ShmupEnemyBullet")?.grazed).toBe(false);
      expect(world.getComponent(bullet, "TTL")?.remaining).toBe(ENEMY_TTL);
      expect(world.getComponent(bullet, "TTL")?.timeLeft).toBe(ENEMY_TTL);
      expect(world.getComponent(bullet, "Velocity")).toMatchObject({ vx: 0, vy: 0 });
    }
    // Reused and fresh spawns are field-identical apart from position params.
    const reusedTransform = world.getComponent(reused, "Transform");
    const freshTransform = world.getComponent(fresh, "Transform");
    expect(reusedTransform?.x).toBe(enemyBulletParams(1).x);
    expect(freshTransform?.x).toBe(enemyBulletParams(2).x);
    expect(reusedTransform?.y).toBe(enemyBulletParams(1).y);
    expect(freshTransform?.y).toBe(enemyBulletParams(2).y);
  });

  it("determinism: same seed + input stream with rejections active yields identical per-tick hashes", async () => {
    const run = async (seed: number): Promise<{ hashes: string[]; rejections: number }> => {
      const game = await createSeededGame(seed);
      const world = game.world;
      isolateBulletField(world);
      game.update(1 / 60); // reconcile derived counters after isolation
      const pool = requireEnemyPool(world);
      const hashes: string[] = [];
      let rejections = 0;
      let spawned = 0;
      for (let tick = 0; tick < 120; tick += 1) {
        for (let k = 0; k < 8; k += 1) {
          if (pool.tryAcquireBullet(world, enemyBulletParams(spawned), `pat-${tick}`) === undefined) {
            rejections += 1;
          }
          spawned += 1;
        }
        game.update(1 / 60);
        hashes.push(game.hash());
      }
      return { hashes, rejections };
    };

    const first = await run(731);
    const second = await run(731);
    expect(first.rejections).toBeGreaterThan(0);
    expect(second.rejections).toBe(first.rejections);
    expect(first.hashes).toEqual(second.hashes);

    const game = games[games.length - 1];
    expect(game.world.query("ShmupEnemyBullet")).toHaveLength(ENEMY_BULLET_CAP);
  });

  it("AC-03 FPS invariance: identical per-tick spawn streams at dt=1/30 vs dt=1/120 give identical tick-based budget and spatial-hash state", async () => {
    const runAtDt = async (dt: number): Promise<Array<{ count: number; active: number; rejected: number; grids: string }>> => {
      const game = await createSeededGame(99);
      const world = game.world;
      isolateBulletField(world);
      game.update(1 / 60); // reconcile derived counters after isolation
      const pool = requireEnemyPool(world);
      const budget = requireBudget(world);
      const perTick: Array<{ count: number; active: number; rejected: number; grids: string }> = [];
      let spawned = 0;
      for (let tick = 0; tick < 60; tick += 1) {
        let rejected = 0;
        for (let k = 0; k < 12; k += 1) {
          const bullet = pool.tryAcquireBullet(world, enemyBulletParams(spawned), `pat-${tick}`);
          if (bullet === undefined) {
            rejected += 1;
          } else {
            world.addComponent(bullet, { type: "SpatialNode", gridX: -1, gridY: -1, active: false });
          }
          spawned += 1;
        }
        game.update(dt);
        const bullets = world.query("ShmupEnemyBullet");
        const grids = bullets
          .map((bullet) => {
            const node = world.getComponent(bullet, "SpatialNode");
            const transform = world.getComponent(bullet, "Transform");
            return `${transform?.x},${transform?.y}->${node?.gridX},${node?.gridY}`;
          })
          .sort()
          .join("|");
        perTick.push({ count: bullets.length, active: budget.enemyActive, rejected, grids });
      }
      return perTick;
    };

    const at30 = await runAtDt(1 / 30);
    const at120 = await runAtDt(1 / 120);
    expect(at30).toEqual(at120);
    // The script attempts 12 spawns/tick (720 total) against the 512 cap, so
    // rejections must have occurred and be identical across render rates.
    expect(at30.reduce((sum, t) => sum + t.rejected, 0)).toBeGreaterThan(0);
    expect(at30[at30.length - 1].count).toBe(ENEMY_BULLET_CAP);
  });

  it("telemetry: shmup:bullet_rejected is rate-limited to 1 event per pattern per 60 ticks", async () => {
    const game = await createGame();
    const world = game.world;
    isolateBulletField(world);
    game.update(1 / 60); // reconcile derived counters after isolation
    const pool = requireEnemyPool(world);
    const events: ShmupBulletRejectedEvent[] = [];
    world.getEventBus()?.on("shmup:bullet_rejected", (event) => {
      events.push(event);
    });

    fillEnemyPool(world, pool, ENEMY_BULLET_CAP);

    // >60 rejections from one pattern inside a single 60-tick window.
    for (let i = 0; i < 200; i += 1) {
      expect(pool.tryAcquireBullet(world, enemyBulletParams(800 + i), 7)).toBeUndefined();
    }
    // A different pattern has its own rate-limit budget.
    expect(pool.tryAcquireBullet(world, enemyBulletParams(999), "boss-ring")).toBeUndefined();

    game.update(1 / 60); // flush deferred events
    expect(events).toHaveLength(2);
    expect(events[0]).toMatchObject({ pool: "enemy", patternId: "p7", active: ENEMY_BULLET_CAP, cap: ENEMY_BULLET_CAP });
    expect(events[1]).toMatchObject({ pool: "enemy", patternId: "boss-ring", active: ENEMY_BULLET_CAP, cap: ENEMY_BULLET_CAP });
    const firstTick = events[0].tick;

    // Advancing a full 60-tick window re-arms the same pattern exactly once.
    for (let i = 0; i < BULLET_REJECTED_RATE_LIMIT_TICKS; i += 1) {
      game.update(1 / 60);
      expect(pool.tryAcquireBullet(world, enemyBulletParams(900 + i), 7)).toBeUndefined();
    }
    game.update(1 / 60); // flush
    expect(events).toHaveLength(3);
    expect(events[2].patternId).toBe("p7");
    expect(events[2].tick - firstTick).toBeGreaterThanOrEqual(BULLET_REJECTED_RATE_LIMIT_TICKS);
  });

  it("pattern system integration: at the cap, BulletPatternSystem skips rejected spawns without throwing and keeps the count at 512", async () => {
    const game = await createGame();
    const world = game.world;
    isolateBulletField(world);
    game.update(1 / 60); // reconcile derived counters after isolation
    const pool = requireEnemyPool(world);
    const events: ShmupBulletRejectedEvent[] = [];
    world.getEventBus()?.on("shmup:bullet_rejected", (event) => {
      events.push(event);
    });

    fillEnemyPool(world, pool, ENEMY_BULLET_CAP);

    const enemy = createEnemy(world, 360, 200, "arc", 1);
    world.mutateComponent(enemy, "BulletPattern", (pattern) => {
      pattern.cooldownRemaining = 0;
    });

    expect(() => game.update(1 / 60)).not.toThrow();
    expect(world.query("ShmupEnemyBullet")).toHaveLength(ENEMY_BULLET_CAP);
    expect(requireBudget(world).enemyActive).toBe(ENEMY_BULLET_CAP);
    // The ring volley (6 bullets) was fully rejected and instrumented.
    expect(events.length).toBeGreaterThanOrEqual(1);
    expect(events[0].pool).toBe("enemy");
    expect(events[0].active).toBe(ENEMY_BULLET_CAP);
    expect(events[0].cap).toBe(ENEMY_BULLET_CAP);
  });
});
