import { VerticalShmupGame } from "../VerticalShmupGame";
import { createEnemy } from "../EntityFactory";
import type { PlayerBulletPool } from "../EntityPool";
import type { ShmupConfig } from "../types/ShmupConfigSchema";
import { ShmupOptionSystem } from "../systems/ShmupOptionSystem";
import { resolveShmupPlayerDrawContext } from "../rendering/ShmupVisualHelpers";
import {
  applyPowerLoss,
  applyPowerPickup,
  derivePowerLevel,
  getShotDensity,
  grantLives,
  mainStreamLayout,
  optionBulletsFiredInTicks
} from "../player/powerMath";

describe("Vertical Shmup Type-A player power/options/focus (ST-092A)", () => {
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

  function requirePlayer(game: VerticalShmupGame): number {
    const player = game.world.query("ShmupPlayer", "Input", "Transform", "Velocity")[0];
    if (player === undefined) throw new Error("Expected initialized vertical-shmup player");
    return player;
  }

  it("derives power levels at the locked thresholds (7/8/24/38)", () => {
    expect(derivePowerLevel(0)).toBe(1);
    expect(derivePowerLevel(7)).toBe(1);
    expect(derivePowerLevel(8)).toBe(2);
    expect(derivePowerLevel(23)).toBe(2);
    expect(derivePowerLevel(24)).toBe(3);
    expect(derivePowerLevel(37)).toBe(3);
    expect(derivePowerLevel(38)).toBe(4);
    expect(derivePowerLevel(100)).toBe(4);
  });

  it("exposes the typed shot-density table per level", () => {
    expect(getShotDensity(1)).toEqual({ mainStreams: 1, optionStreamsPerOption: 0, optionCooldownTicks: 12 });
    expect(getShotDensity(2)).toEqual({ mainStreams: 2, optionStreamsPerOption: 1, optionCooldownTicks: 10 });
    expect(getShotDensity(3)).toEqual({ mainStreams: 3, optionStreamsPerOption: 2, optionCooldownTicks: 10 });
    expect(getShotDensity(4)).toEqual({ mainStreams: 5, optionStreamsPerOption: 2, optionCooldownTicks: 8 });

    for (const level of [1, 2, 3, 4] as const) {
      expect(mainStreamLayout(getShotDensity(level).mainStreams)).toHaveLength(getShotDensity(level).mainStreams);
    }
    // One option at L4 over 120 fixed ticks: volleys at ticks 1,9,...,117 = 15 volleys x 2 streams.
    expect(optionBulletsFiredInTicks(4, 120)).toBe(30);
    expect(optionBulletsFiredInTicks(1, 120)).toBe(0);
  });

  it("converts power beyond the L4 cap into score instead of a level change (overflow hook)", () => {
    const atCap = applyPowerPickup(38, 3);
    expect(atCap).toEqual({ powerCount: 38, level: 4, overflowPoints: 3, overflowScore: 3000 });

    const crossing = applyPowerPickup(37, 5);
    expect(crossing.powerCount).toBe(38);
    expect(crossing.level).toBe(4);
    expect(crossing.overflowPoints).toBe(4);
    expect(crossing.overflowScore).toBe(4000);
  });

  it("loses one level per miss with an L2 floor", () => {
    expect(applyPowerLoss(38)).toEqual({ powerCount: 24, level: 3, previousLevel: 4 });
    expect(applyPowerLoss(30)).toEqual({ powerCount: 8, level: 2, previousLevel: 3 });
    // Floor: L2 stays L2 (count settles at the L2 threshold), L1 is a no-op.
    expect(applyPowerLoss(8)).toEqual({ powerCount: 8, level: 2, previousLevel: 2 });
    expect(applyPowerLoss(20)).toEqual({ powerCount: 8, level: 2, previousLevel: 2 });
    expect(applyPowerLoss(5)).toEqual({ powerCount: 5, level: 1, previousLevel: 1 });
  });

  it("grants power through the ECS seam, crossing thresholds and scoring overflow", async () => {
    const game = await createGame();
    const player = requirePlayer(game);

    game.grantPlayerPower(7);
    expect(game.world.getComponent(player, "ShmupPower")).toMatchObject({ powerCount: 7, level: 1 });

    game.grantPlayerPower(1);
    expect(game.world.getComponent(player, "ShmupPower")).toMatchObject({ powerCount: 8, level: 2 });

    game.grantPlayerPower(16);
    expect(game.world.getComponent(player, "ShmupPower")).toMatchObject({ powerCount: 24, level: 3 });

    game.grantPlayerPower(14);
    expect(game.world.getComponent(player, "ShmupPower")).toMatchObject({ powerCount: 38, level: 4 });
    expect(game.world.getSingleton("ShmupGameState")?.score).toBe(0);

    const overflow = game.grantPlayerPower(2);
    expect(overflow?.overflowPoints).toBe(2);
    expect(game.world.getComponent(player, "ShmupPower")).toMatchObject({ powerCount: 38, level: 4 });
    expect(game.world.getSingleton("ShmupGameState")?.score).toBe(2000);

    // Loss helper via the public seam: L4 -> L3 -> L2 -> stays L2.
    expect(game.applyPlayerPowerLoss()?.level).toBe(3);
    expect(game.applyPlayerPowerLoss()?.level).toBe(2);
    expect(game.applyPlayerPowerLoss()?.level).toBe(2);
    expect(game.world.getComponent(player, "ShmupPower")).toMatchObject({ powerCount: 8, level: 2 });
  });

  it("fires main + option streams matching the table on the first volley at each level", async () => {
    const game = await createGame();
    const world = game.world;
    const player = requirePlayer(game);
    const pool = world.getResource<PlayerBulletPool>("PlayerBulletPool");
    if (!pool) throw new Error("Expected player bullet pool");

    const expectedFirstVolley: Record<number, { powerCount: number; total: number }> = {
      1: { powerCount: 0, total: 1 }, // 1 main + 2 options x 0 streams
      2: { powerCount: 8, total: 4 }, // 2 main + 2 options x 1 stream
      3: { powerCount: 24, total: 7 }, // 3 main + 2 options x 2 streams
      4: { powerCount: 38, total: 9 } // 5 main + 2 options x 2 streams
    };

    game.setInputState({ actions: ["shoot"] });
    for (const level of [1, 2, 3, 4] as const) {
      const expected = expectedFirstVolley[level];
      world.mutateComponent(player, "ShmupPower", (p) => {
        p.powerCount = expected.powerCount;
        p.level = level;
      });
      world.mutateComponent(player, "Input", (i) => {
        i.shootCooldownRemaining = 0;
      });
      for (const option of world.query("ShmupOption")) {
        world.mutateComponent(option, "ShmupOption", (o) => {
          o.cooldownTicksRemaining = 0;
        });
      }
      const acquireBullet = jest.spyOn(pool, "acquireBullet");
      game.update(1 / 60);
      const calls = acquireBullet.mock.calls.length;
      acquireBullet.mockRestore();
      expect(calls).toBe(expected.total);
    }
  });

  it("spawns 2 options orbiting the player with no health or collider", async () => {
    const game = await createGame();
    const world = game.world;
    const player = requirePlayer(game);

    const options = world.query("ShmupOption", "Transform");
    expect(options).toHaveLength(2);
    for (const option of options) {
      expect(world.getComponent(option, "ShmupOption")?.owner).toBe(player);
      expect(world.getComponent(option, "Health")).toBeUndefined();
      expect(world.getComponent(option, "Collider")).toBeUndefined();
      expect(world.getComponent(option, "Damage")).toBeUndefined();
    }

    const playerTransform = world.getComponent(player, "Transform");
    if (!playerTransform) throw new Error("Expected player transform");
    game.setInputState({ actions: ["shoot"] });
    for (let tick = 0; tick < 30; tick += 1) game.update(1 / 60);

    const config = world.getResource<ShmupConfig>("GameConfig");
    const orbitRadius = config?.OPTION_ORBIT_RADIUS ?? 44;
    for (const option of options) {
      const optionTransform = world.getComponent(option, "Transform");
      const movedPlayer = world.getComponent(player, "Transform");
      if (!optionTransform || !movedPlayer) throw new Error("Expected option/player transforms after ticks");
      const distance = Math.hypot(optionTransform.x - movedPlayer.x, optionTransform.y - movedPlayer.y);
      expect(distance).toBeCloseTo(orbitRadius, 6);
      expect(world.getComponent(option, "ShmupOption")?.tick).toBeGreaterThan(0);
    }
    expect(playerTransform).toBeDefined();
  });

  it("fires the L4 option table count over 120 ticks and options are never damaged by enemy contact", async () => {
    const game = await createGame();
    const world = game.world;
    const player = requirePlayer(game);
    const pool = world.getResource<PlayerBulletPool>("PlayerBulletPool");
    const config = world.getResource<ShmupConfig>("GameConfig");
    if (!pool || !config) throw new Error("Expected bullet pool and config");

    game.grantPlayerPower(38);
    expect(world.getComponent(player, "ShmupPower")?.level).toBe(4);
    game.setInputState({ actions: ["shoot"] });

    const acquireBullet = jest.spyOn(pool, "acquireBullet");
    const optionSystem = new ShmupOptionSystem();
    for (let tick = 0; tick < 120; tick += 1) {
      optionSystem.update(world, 1 / 60);
    }
    const fired = acquireBullet.mock.calls.length;
    acquireBullet.mockRestore();
    // 2 options x 15 volleys (cooldown 8 ticks) x 2 streams = 60 option bullets.
    expect(fired).toBe(2 * optionBulletsFiredInTicks(4, 120));

    // Enemy body contact at an option's position must not damage/destroy it.
    for (const enemy of world.query("ShmupEnemy", "Collider")) {
      world.mutateComponent(enemy, "Collider", (c) => {
        c.enabled = false;
      });
    }
    const playerTransform = world.getMutableComponent(player, "Transform");
    if (!playerTransform) throw new Error("Expected player transform");
    playerTransform.x = config.WORLD_WIDTH / 2;
    playerTransform.y = config.WORLD_HEIGHT / 2;
    playerTransform.dirty = true;
    game.update(0);

    const options = world.query("ShmupOption", "Transform");
    expect(options).toHaveLength(2);
    const firstOption = world.getComponent(options[0], "Transform");
    if (!firstOption) throw new Error("Expected option transform");
    createEnemy(world, firstOption.x, firstOption.y, "straight", 1);
    game.update(0);

    for (const option of options) {
      expect(world.isAlive(option)).toBe(true);
      expect(world.getComponent(option, "Health")).toBeUndefined();
    }
  });

  it("moves at focus speed (100 px/s) only while focused, ratio ~1/3 of full speed", async () => {
    async function distanceWithFocus(focused: boolean): Promise<{ distance: number; game: VerticalShmupGame; player: number }> {
      const game = await createGame();
      const world = game.world;
      const player = requirePlayer(game);
      const config = world.getResource<ShmupConfig>("GameConfig");
      const transform = world.getMutableComponent(player, "Transform");
      if (!config || !transform) throw new Error("Expected player transform and config");
      transform.x = config.WORLD_WIDTH / 2;
      transform.y = config.WORLD_HEIGHT / 2;
      transform.dirty = true;
      const startX = transform.x;

      game.setInputState(focused ? { moveX: 1, focus: true } : { moveX: 1, focus: false });
      for (let tick = 0; tick < 60; tick += 1) game.update(1 / 60);

      const end = world.getComponent(player, "Transform");
      if (!end) throw new Error("Expected player transform after movement");
      return { distance: end.x - startX, game, player };
    }

    const fullSpeed = await distanceWithFocus(false);
    expect(fullSpeed.distance).toBeCloseTo(300, 3);
    expect(fullSpeed.game.world.getComponent(fullSpeed.player, "ShmupPower")).toMatchObject({
      focused: false,
      hitboxVisible: false
    });

    const focusedRun = await distanceWithFocus(true);
    expect(focusedRun.distance).toBeCloseTo(100, 3);
    expect(focusedRun.distance / fullSpeed.distance).toBeCloseTo(100 / 300, 3);
    expect(focusedRun.game.world.getComponent(focusedRun.player, "ShmupPower")).toMatchObject({
      focused: true,
      hitboxVisible: true
    });
  });

  it("shows the 2 px hitbox visual (collision radius 2.5 px) only in focus", async () => {
    const game = await createGame();
    const world = game.world;
    const player = requirePlayer(game);

    const unfocused = resolveShmupPlayerDrawContext(world, player);
    expect(unfocused?.hitboxVisible).toBe(false);
    expect(unfocused?.hitboxVisualRadius).toBe(2);

    game.setInputState({ focus: true });
    game.update(1 / 60);

    const focused = resolveShmupPlayerDrawContext(world, player);
    expect(focused?.focused).toBe(true);
    expect(focused?.hitboxVisible).toBe(true);
    expect(focused?.hitboxVisualRadius).toBe(2);
    // Graze ring radius follows the gameplay graze annulus (2.5 + margin 12).
    expect(focused?.grazeRadius).toBeCloseTo(14.5, 6);
    expect(world.getComponent(player, "Collider")?.shape).toMatchObject({ radius: 2.5 });
  });

  it("starts with 3 lives, caps grants/sync at 5, and defaults respawn i-frames to 2 s", async () => {
    expect(grantLives(3, 1, 5)).toBe(4);
    expect(grantLives(4, 5, 5)).toBe(5);
    expect(grantLives(9, 0, 5)).toBe(5);

    const game = await createGame();
    const world = game.world;
    const player = requirePlayer(game);
    const config = world.getResource<ShmupConfig>("GameConfig");
    if (!config) throw new Error("Expected game config");

    expect(config.PLAYER_START_LIVES).toBe(3);
    expect(config.PLAYER_MAX_LIVES).toBe(5);
    expect(config.RESPAWN_IFRAME_SECONDS).toBe(2);
    expect(world.getSingleton("ShmupGameState")?.lives).toBe(3);
    expect(world.getComponent(player, "Health")).toMatchObject({ current: 3, max: 5 });

    // The lives sync write path (extends seam for ST-096A) never exceeds the cap.
    world.mutateComponent(player, "Health", (h) => {
      h.current = 10;
    });
    game.update(0);
    expect(world.getSingleton("ShmupGameState")?.lives).toBe(5);
  });
});
