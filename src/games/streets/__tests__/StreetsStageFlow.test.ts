import { StreetsGame } from "../StreetsGame";
import { findPlayerEntity } from "../systems/StreetsSpawnUtils";
import { STREETS_INPUT_BITS } from "../types/StreetsTypes";

describe("StreetsGame stage flow across 10 stages (ST-034 AC-05)", () => {
  it("clears zone 0, unlocks zone 1 on triggerX, and supports starting on any stage 1..10", async () => {
    const game = new StreetsGame({
      seed: 1992,
      headless: true,
      gameOptions: { startStage: 10 },
    });
    await game.init();
    game.start();

    expect(game.getGameState().stageIndex).toBe(9);

    for (const eid of game.world.query("Fighter")) {
      const f = game.world.getMutableComponent(eid, "Fighter");
      if (f && f.team === "enemy") {
        f.action = "ko";
        f.actionDuration = 0.01;
      }
    }

    game.step({ t: 0, b: STREETS_INPUT_BITS.RIGHT });
    expect(game.getGameState().zoneCleared[0]).toBe(true);

    const playerId = findPlayerEntity(game.world)!;
    const heroT = game.world.getMutableComponent(playerId, "Transform")!;
    heroT.x = 1200;
    heroT.dirty = true;

    game.step({ t: 1, b: STREETS_INPUT_BITS.RIGHT });

    const ss = game.getGameState();
    expect(ss.zoneCleared[0]).toBe(true);
    expect(ss.zoneIndex).toBe(1);
    expect(ss.zoneSpawned[1]).toBe(true);
  });

  it("transitions from stage 1 to stage 2 with carryOverPlayer and respects timeScale", async () => {
    const game = new StreetsGame({
      seed: 1992,
      headless: true,
      gameOptions: { startStage: 1 },
    });
    await game.init();
    game.world.setResource("GameConfig", { ...game.getConfig(), timeScale: 0.5 });
    game.start();

    // Damage player slightly to verify +40 HP carry-over heal
    const playerId = findPlayerEntity(game.world)!;
    const hero = game.world.getMutableComponent(playerId, "Fighter")!;
    hero.hp = 40;

    // Mark zones 0 and 1 already cleared, clear zone 2 enemies to trigger stage 1 -> 2 transition
    game.world.mutateSingleton("StreetState", (s) => {
      s.zoneIndex = 2;
      s.zoneSpawned = [true, true, true];
      s.zoneCleared = [true, true, false];
    });
    for (const eid of game.world.query("Fighter")) {
      const f = game.world.getMutableComponent(eid, "Fighter");
      if (f && f.team === "enemy") {
        f.action = "ko";
        f.actionDuration = 0.01;
      }
    }

    game.step({ t: 0, b: 0 });
    expect(game.getGameState().stageTransitionTimer).toBeCloseTo(1.6, 5);

    // At timeScale 0.5, 1.6s transition takes ~192 ticks (not 96)
    for (let t = 1; t <= 100; t++) {
      game.step({ t, b: 0 });
    }
    expect(game.getGameState().stageIndex).toBe(0);

    for (let t = 101; t <= 200; t++) {
      game.step({ t, b: 0 });
    }
    expect(game.getGameState().stageIndex).toBe(1);
    const carriedHero = game.world.getComponent(findPlayerEntity(game.world)!, "Fighter")!;
    expect(carriedHero.hp).toBe(80);
    const carriedT = game.world.getComponent(findPlayerEntity(game.world)!, "Transform")!;
    expect(carriedT.worldX).toBe(160);
    expect(carriedT.worldY).toBe(396);
  });

  it("buffers an attack pressed during hurt recovery and fires on recovery", async () => {
    const game = new StreetsGame({ seed: 1992, headless: true });
    await game.init();
    game.start();

    const playerId = findPlayerEntity(game.world)!;
    const hero = game.world.getMutableComponent(playerId, "Fighter")!;
    hero.action = "hurt";
    hero.actionTimer = 0;
    hero.actionDuration = 0.05; // 3 ticks at 60Hz

    // Press attack while in hurt state
    game.step({ t: 0, b: STREETS_INPUT_BITS.ATTACK });
    expect(game.getGameState().attackBufferTicks).toBeGreaterThan(0);

    // Step through recovery without holding attack
    for (let t = 1; t <= 5; t++) {
      game.step({ t, b: 0 });
    }
    const afterHero = game.world.getComponent(playerId, "Fighter")!;
    expect(afterHero.action).toBe("attack");
  });

  it("allows an active player swing to land before same-tick enemy damage interrupts it", async () => {
    const game = new StreetsGame({ seed: 1992, headless: true });
    await game.init();
    game.start();

    const playerId = findPlayerEntity(game.world)!;
    const heroT = game.world.getMutableComponent(playerId, "Transform")!;
    const hero = game.world.getMutableComponent(playerId, "Fighter")!;
    hero.invuln = 0;
    hero.action = "attack";
    hero.attackKind = "jab";
    hero.actionTimer = 0.05;
    hero.actionDuration = 0.21;
    hero.hitApplied = false;

    // Position an enemy right in front of the player, mid-swing on the same tick
    const enemyId = game.world.query("Fighter").find((id) => {
      const f = game.world.getComponent(id, "Fighter");
      return f?.team === "enemy";
    })!;
    const et = game.world.getMutableComponent(enemyId, "Transform")!;
    const ef = game.world.getMutableComponent(enemyId, "Fighter")!;
    et.x = heroT.x + 30;
    et.y = hero.z;
    et.dirty = true;
    ef.z = hero.z;
    ef.facing = -1;
    ef.action = "attack";
    ef.attackKind = "enemy_punch";
    ef.actionTimer = 0.1;
    ef.actionDuration = 0.34;
    ef.hitApplied = false;
    const initialEnemyHp = ef.hp;

    game.step({ t: 0, b: 0 });

    const enemyAfter = game.world.getComponent(enemyId, "Fighter")!;
    expect(enemyAfter.hp).toBeLessThan(initialEnemyHp);
  });
});
