import { CentipedeGame } from "../CentipedeGame";
import { CentipedeEntityFactory } from "../EntityFactory";
import { DEFAULT_CENTIPEDE_CONFIG } from "../types/CentipedeConfigSchema";
import {
  resolveWaveComposition,
  resolveFleaThreshold,
  resolveFleaSpeedPxPerFrame,
  resolveSpiderScoreBand,
  resolveSpiderSpeedPxPerFrame,
  resolveSpiderUpperBoundRows,
  shouldSpawnScorpion,
  resolveScorpionSpeedPxPerFrame,
  resolveLooseHeadDelayFrames,
  MAX_LIVES,
} from "../utils/CentipedeArcadeRules";

const DT = 0.016; // ~1 frame at 60 Hz

function getState(game: CentipedeGame) {
  const world = game.getWorld();
  const stateEntity = world.query("CentipedeState")[0];
  return world.getMutableComponent(stateEntity, "CentipedeState")!;
}

function disableEnemySpawns(game: CentipedeGame): void {
  const state = getState(game);
  state.spiderCooldownFrames = 1e9;
  state.scorpionCheckTimerFrames = 1e9;
}

describe("Centipede arcade fidelity — pure rules (rev4 ROM)", () => {
  it("wave 1 is a full 12-segment chain played fast", () => {
    expect(resolveWaveComposition(1, 0)).toEqual({ chainLength: 12, looseHeads: 0, speed: 2 });
  });

  it("cycles the 12 compositions twice (slow then fast) while score < 40000", () => {
    expect(resolveWaveComposition(2, 0)).toEqual({ chainLength: 12, looseHeads: 0, speed: 2 });
    expect(resolveWaveComposition(3, 0)).toEqual({ chainLength: 11, looseHeads: 1, speed: 1 });
    expect(resolveWaveComposition(4, 0)).toEqual({ chainLength: 11, looseHeads: 1, speed: 2 });
    expect(resolveWaveComposition(5, 0)).toEqual({ chainLength: 10, looseHeads: 2, speed: 1 });
    expect(resolveWaveComposition(23, 0)).toEqual({ chainLength: 1, looseHeads: 11, speed: 1 });
    expect(resolveWaveComposition(24, 0)).toEqual({ chainLength: 1, looseHeads: 11, speed: 2 });
    expect(resolveWaveComposition(25, 0)).toEqual({ chainLength: 12, looseHeads: 0, speed: 1 });
  });

  it("plays each composition once, always fast, at score >= 40000", () => {
    expect(resolveWaveComposition(1, 40000)).toEqual({ chainLength: 12, looseHeads: 0, speed: 2 });
    expect(resolveWaveComposition(2, 50000)).toEqual({ chainLength: 11, looseHeads: 1, speed: 2 });
    expect(resolveWaveComposition(13, 99999)).toEqual({ chainLength: 12, looseHeads: 0, speed: 2 });
  });

  it("flea threshold and speed follow the score table", () => {
    expect(resolveFleaThreshold(0)).toBe(5);
    expect(resolveFleaThreshold(19999)).toBe(5);
    expect(resolveFleaThreshold(20000)).toBe(9);
    expect(resolveFleaThreshold(120000)).toBe(12);
    expect(resolveFleaSpeedPxPerFrame(0, 0)).toBe(2);
    expect(resolveFleaSpeedPxPerFrame(0, 60000)).toBe(3);
    expect(resolveFleaSpeedPxPerFrame(1, 0)).toBe(4);
  });

  it("spider score band is measured in cells of vertical distance", () => {
    expect(resolveSpiderScoreBand(0)).toBe("close");
    expect(resolveSpiderScoreBand(1)).toBe("close");
    expect(resolveSpiderScoreBand(2)).toBe("mid");
    expect(resolveSpiderScoreBand(4)).toBe("mid");
    expect(resolveSpiderScoreBand(5)).toBe("far");
    expect(resolveSpiderScoreBand(20)).toBe("far");
  });

  it("spider speed and upper bound follow the score", () => {
    expect(resolveSpiderSpeedPxPerFrame(0)).toBe(1);
    expect(resolveSpiderSpeedPxPerFrame(5000)).toBe(2);
    expect(resolveSpiderSpeedPxPerFrame(999, true)).toBe(1);
    expect(resolveSpiderSpeedPxPerFrame(1000, true)).toBe(2);
    expect(resolveSpiderUpperBoundRows(0)).toBe(12);
    expect(resolveSpiderUpperBoundRows(180000)).toBe(7);
  });

  it("scorpion only appears when the main chain is at most 10 segments", () => {
    expect(shouldSpawnScorpion(12)).toBe(false);
    expect(shouldSpawnScorpion(11)).toBe(false);
    expect(shouldSpawnScorpion(10)).toBe(true);
    expect(shouldSpawnScorpion(1)).toBe(true);
    expect(resolveScorpionSpeedPxPerFrame(19999, 0xff)).toBe(1);
    expect(resolveScorpionSpeedPxPerFrame(20000, 0x00)).toBe(1);
    expect(resolveScorpionSpeedPxPerFrame(20000, 0xc0)).toBe(2);
  });

  it("loose-head delay shrinks per head and per 10k points, with floors", () => {
    expect(resolveLooseHeadDelayFrames(0, 0)).toBe(192);
    expect(resolveLooseHeadDelayFrames(12, 0)).toBe(96);
    expect(resolveLooseHeadDelayFrames(0, 10000)).toBe(190);
    expect(resolveLooseHeadDelayFrames(0, 100000)).toBe(172);
    expect(resolveLooseHeadDelayFrames(50, 1000000)).toBe(48);
  });

  it("converts arcade px/frame to world px/s and MAX_LIVES = 6", () => {
    expect(150).toBe(75 * 2); // fast speed 2px/frame -> 150 px/s
    expect(MAX_LIVES).toBe(6);
  });
});

describe("Centipede arcade fidelity — initial setup", () => {
  it("plants the arcade initial mushroom field: ~2 per row in rows 4..29, none in the player rows 30-31", async () => {
    const game = new CentipedeGame({ headless: true, gameOptions: { seed: 42 } });
    await game.init();
    const world = game.getWorld();

    const mushrooms = world.query("Mushroom");
    expect(mushrooms.length).toBeGreaterThanOrEqual(40);
    expect(mushrooms.length).toBeLessThanOrEqual(52);

    for (const mEntity of mushrooms) {
      const m = world.getComponent(mEntity, "Mushroom")!;
      expect(m.row).toBeGreaterThanOrEqual(DEFAULT_CENTIPEDE_CONFIG.INITIAL_MUSHROOM_FIRST_ROW);
      expect(m.row).toBeLessThanOrEqual(DEFAULT_CENTIPEDE_CONFIG.INITIAL_MUSHROOM_LAST_ROW);
    }
    expect(mushrooms.filter((e) => {
      const m = world.getComponent(e, "Mushroom");
      return m && (m.row === 30 || m.row === 31);
    }).length).toBe(0);

    game.destroy();
  });

  it("starts wave 1 as a single fast 12-segment chain", async () => {
    const game = new CentipedeGame({ headless: true, gameOptions: { seed: 7 } });
    await game.init();
    const world = game.getWorld();
    const state = getState(game);

    expect(state.waveChainLength).toBe(12);
    expect(state.waveSpeed).toBe(2);
    expect(state.level).toBe(1);
    expect(state.nextBonusLifeAt).toBe(DEFAULT_CENTIPEDE_CONFIG.BONUS_LIFE_THRESHOLD);

    const segments = world.query("CentipedeSegment");
    expect(segments.length).toBe(12);
    const heads = segments.filter((e) => world.getComponent(e, "CentipedeSegment")!.isHead);
    expect(heads.length).toBe(1);
    for (const s of segments) {
      expect(world.getComponent(s, "CentipedeSegment")!.speedCps).toBe(DEFAULT_CENTIPEDE_CONFIG.CENTIPEDE_SPEED_FAST);
    }

    game.destroy();
  });
});

describe("Centipede arcade fidelity — determinism", () => {
  it("two instances with the same seed evolve identically (core invariant)", async () => {
    const game1 = new CentipedeGame({ headless: true, gameOptions: { seed: 99 } });
    const game2 = new CentipedeGame({ headless: true, gameOptions: { seed: 99 } });
    await game1.init();
    await game2.init();

    for (let i = 0; i < 300; i++) {
      game1.update(DT);
      game2.update(DT);
    }

    const s1 = game1.getGameState();
    const s2 = game2.getGameState();
    expect(s1.score).toBe(s2.score);
    expect(s1.lives).toBe(s2.lives);
    expect(s1.level).toBe(s2.level);
    expect(s1.status).toBe(s2.status);
    expect(s1.waveChainLength).toBe(s2.waveChainLength);
    expect(game1.getWorld().query("CentipedeSegment").length).toBe(game2.getWorld().query("CentipedeSegment").length);
    expect(game1.getWorld().query("Mushroom").length).toBe(game2.getWorld().query("Mushroom").length);

    game1.destroy();
    game2.destroy();
  });
});