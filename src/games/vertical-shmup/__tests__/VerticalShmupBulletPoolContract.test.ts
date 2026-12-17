import { VerticalShmupGame } from "../VerticalShmupGame";
import { createEnemyBullet, createPlayerBullet } from "../EntityFactory";
import type { EnemyBulletPool, PlayerBulletPool } from "../EntityPool";
import { ShmupConfig } from "../types/ShmupConfigSchema";

/**
 * Typed pooled bullet component contract (type-debt phase 3).
 *
 * Phase 3 replaced the vertical-shmup pool's `Record<string, unknown>` hooks and
 * the `as never` / `as { grazed }` / `as BoundaryComponent` recovery casts with the
 * concrete `ShmupBulletComponents` contract (discriminated `bullet` tag + typed
 * `boundary`). These tests pin the runtime behavior that cleanup must preserve:
 * enemy graze-reset semantics, player bullets untouched by the graze reset, and
 * boundary bounds derived from the GameConfig resource (not hardcoded).
 */
describe("Vertical Shmup bullet pool component contract", () => {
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

  it("starts enemy bullets with grazed=false on acquisition", async () => {
    const game = await createGame();
    const world = game.world;
    const pool = world.getResource<EnemyBulletPool>("EnemyBulletPool");
    if (!pool) throw new Error("Expected enemy bullet pool");

    const bullet = createEnemyBullet(world, 120, 120, 0, 0, pool);
    expect(world.getComponent(bullet, "ShmupEnemyBullet")?.grazed).toBe(false);
  });

  it("leaves player bullets unaffected by the enemy graze reset", async () => {
    const game = await createGame();
    const world = game.world;
    const pool = world.getResource<PlayerBulletPool>("PlayerBulletPool");
    if (!pool) throw new Error("Expected player bullet pool");

    const bullet = createPlayerBullet(world, 120, 220, pool);
    const bulletComp = world.getComponent(bullet, "ShmupPlayerBullet");
    if (bulletComp === undefined) throw new Error("Expected player bullet component");
    // ShmupPlayerBulletComponent carries no graze flag; the reset only targets the
    // enemy variant, so player bullets never acquire a `grazed` property.
    expect("grazed" in bulletComp).toBe(false);
  });

  it("derives bullet boundary bounds from GameConfig, not hardcoded defaults", async () => {
    const game = await createGame();
    const world = game.world;
    const config = world.getResource<ShmupConfig>("GameConfig");
    if (!config) throw new Error("Expected GameConfig");

    // Override with distinctive values so a hardcoded boundary would NOT match.
    const width = 640;
    const height = 1000;
    const margin = 100;
    world.setResource("GameConfig", {
      ...config,
      WORLD_WIDTH: width,
      WORLD_HEIGHT: height,
      OFFSCREEN_MARGIN: margin
    });

    const enemyPool = world.getResource<EnemyBulletPool>("EnemyBulletPool");
    if (!enemyPool) throw new Error("Expected enemy bullet pool");
    const bullet = createEnemyBullet(world, 100, 100, 0, 0, enemyPool);

    const boundary = world.getComponent(bullet, "Boundary");
    if (!boundary) throw new Error("Expected bullet Boundary component");
    expect(boundary.minX).toBe(-margin);
    expect(boundary.maxX).toBe(width + margin);
    expect(boundary.minY).toBe(-margin);
    expect(boundary.maxY).toBe(height + margin);
    expect(boundary.width).toBe(width + margin * 2);
    expect(boundary.height).toBe(height + margin * 2);
    expect(boundary.mode).toBe("destroy");
  });
});