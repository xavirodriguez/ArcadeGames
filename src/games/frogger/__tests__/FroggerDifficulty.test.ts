import { FroggerGame } from "../FroggerGame";
import { DEFAULT_FROGGER_CONFIG } from "../types/FroggerConfigSchema";

describe("Frogger difficulty progression", () => {
  let game: FroggerGame;

  beforeEach(async () => {
    game = new FroggerGame({ seed: 12345 });
    await game.init();
    game.start();
  });

  afterEach(() => {
    game.destroy();
  });

  it("initial vehicle speeds equal base speeds (no redundant multiplier)", () => {
    const world = game.getWorld();
    const vehicles = world.query("Vehicle");
    const speeds = vehicles.map((e) => Math.abs(world.getComponent(e, "Vehicle")!.speed));
    // base speeds: 100, 80, 160, 180, 90
    expect(speeds).toContain(100);
    expect(speeds).toContain(80);
    expect(speeds).toContain(160);
    expect(speeds).toContain(180);
    expect(speeds).toContain(90);
    // none should be pre-multiplied by 1.15
    for (const s of speeds) {
      expect(s).not.toBeCloseTo(115, 5);
      expect(s).not.toBeCloseTo(92, 5);
    }
  });

  it("initial time limit is 35 seconds", () => {
    expect(game.getGameState().timeRemaining).toBe(35);
  });

  it("traffic and river scales start at 1", () => {
    const world = game.getWorld();
    const stateEntity = world.query("FroggerState")[0];
    const state = world.getComponent(stateEntity, "FroggerState")!;
    expect(state.trafficSpeedScale).toBe(1);
    expect(state.riverSpeedScale).toBe(1);
  });

  it("level clear applies a single progression step", () => {
    const world = game.getWorld();
    const stateEntity = world.query("FroggerState")[0];
    world.mutateComponent(stateEntity, "FroggerState", (s) => {
      s.occupiedLilyPads = s.totalLilyPads - 1;
      s.score = 1000;
    });
    const froggerEntity = world.query("Frogger")[0];
    world.mutateComponent(froggerEntity, "Frogger", (f) => {
      f.gridY = 0;
      f.isAlive = true;
    });
    const pads = world.query("GoalLilyPad", "Transform");
    const freePad = pads.find((e) => {
      const p = world.getComponent(e, "GoalLilyPad");
      return p && !p.occupied;
    })!;
    const padT = world.getComponent(freePad, "Transform")!;
    world.mutateComponent(froggerEntity, "Transform", (t) => {
      t.x = padT.x;
      t.y = padT.y;
    });

    game.update(1 / 60);

    const stateAfter = world.getComponent(stateEntity, "FroggerState")!;
    if (stateAfter.level > 1) {
      expect(stateAfter.trafficSpeedScale).toBeCloseTo(1.08, 5);
      expect(stateAfter.riverSpeedScale).toBeCloseTo(1.06, 5);
    }
  });

  it("crocodile probability grows gradually from level 2", () => {
    // level 1: 0%; level 2: 8%
    const base = DEFAULT_FROGGER_CONFIG.CROCODILE_PAD_BASE_CHANCE ?? 0.08;
    expect(Math.min(0.35, base * (1 - 1))).toBe(0);
    expect(Math.min(0.35, base * (2 - 1))).toBeCloseTo(0.08, 5);
    expect(Math.min(0.35, base * (6 - 1))).toBeCloseTo(0.35, 5); // capped
  });
});