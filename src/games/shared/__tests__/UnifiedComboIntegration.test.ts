import { World, ComboSystem, Entity } from "@arcadekernel/core";
import { BENEFICIAL_MUTATORS } from "../../../utils/MutatorRegistry";
import { applyComboKill } from "../arcade/ComboUtils";
import type { ComboRegistry } from "../arcade/ComboUtils";

/**
 * Compile-time guards (no runtime effect). If the `applyComboKill` contract
 * regresses (e.g. the world parameter stops accepting ComboRegistry-typed
 * worlds), these fail to compile — no suppression directives needed.
 */
type Expect<T extends true> = T;
type IsAssignable<Source, Target> = [Source] extends [Target] ? true : false;

type _AssertComboWorldSatisfiesApplyComboKill = Expect<
  IsAssignable<World<ComboRegistry>, Parameters<typeof applyComboKill>[0]>
>;

describe("Unified Combo System Regression Tests", () => {
  it("Space Invaders / Generic: should increment combo and update multiplier on hit", () => {
    // ComboSystem.update is typed against World<CoreComponentRegistry> (the
    // default world, which declares Combo: ComboComponent), so this suite uses
    // the core registry instead of a minimal ComboRegistry world.
    const world = new World();
    const comboSystem = new ComboSystem();

    const entity = world.createEntity();
    world.addComponent(entity, {
      type: "Combo",
      combo: 0,
      multiplier: 1,
      timerRemaining: 0,
      timerDuration: 2.0
    });

    // Initial state
    let combo = world.getComponent(entity, "Combo");
    expect(combo?.combo).toBe(0);
    expect(combo?.multiplier).toBe(1);

    // Simulate 5 consecutive hits
    for (let i = 0; i < 5; i++) {
      world.mutateComponent(entity, "Combo", (c) => {
        c.combo = (c.combo || 0) + 1;
        c.multiplier = 1 + Math.floor(c.combo / 5);
        c.timerRemaining = 2.0;
      });
    }

    combo = world.getComponent(entity, "Combo");
    expect(combo?.combo).toBe(5);
    expect(combo?.multiplier).toBe(2);

    // Update system with 1.0s elapsed -> timer decreases, combo remains
    comboSystem.update(world, 1.0);
    combo = world.getComponent(entity, "Combo");
    expect(combo?.combo).toBe(5);
    expect(combo?.timerRemaining).toBeCloseTo(1.0);

    // Update system past duration (1.5s more) -> combo resets
    comboSystem.update(world, 1.5);
    combo = world.getComponent(entity, "Combo");
    expect(combo?.combo).toBe(0);
    expect(combo?.multiplier).toBe(1);
  });

  it("Pong: Paddle hit should increment shared ComboComponent", () => {
    const world = new World<ComboRegistry>();

    const comboEntity = world.createEntity();
    world.addComponent(comboEntity, {
      type: "Combo",
      combo: 0,
      multiplier: 1,
      timerRemaining: 0,
      timerDuration: 2.0
    });

    // Simulate paddle hit logic
    for (let i = 0; i < 10; i++) {
      world.mutateComponent(comboEntity, "Combo", (c) => {
        c.combo = (c.combo || 0) + 1;
        c.multiplier = 1 + Math.floor(c.combo / 5);
        c.timerRemaining = c.timerDuration || 2.0;
      });
    }

    let combo = world.getComponent(comboEntity, "Combo");
    expect(combo?.combo).toBe(10);
    expect(combo?.multiplier).toBe(3);

    // Score event resets combo
    world.mutateComponent(comboEntity, "Combo", (c) => {
      c.combo = 0;
      c.multiplier = 1;
      c.timerRemaining = 0;
    });

    combo = world.getComponent(comboEntity, "Combo");
    expect(combo?.combo).toBe(0);
    expect(combo?.multiplier).toBe(1);
  });

  it("Flappy Bird: Pipe pass should increment shared ComboComponent", () => {
    const world = new World<ComboRegistry>();

    const comboEntity = world.createEntity();
    world.addComponent(comboEntity, {
      type: "Combo",
      combo: 0,
      multiplier: 1,
      timerRemaining: 0,
      timerDuration: 2.0
    });

    // Simulate clearing 5 pipes
    for (let i = 0; i < 5; i++) {
      world.mutateComponent(comboEntity, "Combo", (c) => {
        c.combo = (c.combo || 0) + 1;
        c.multiplier = 1 + Math.floor(c.combo / 5);
        c.timerRemaining = 2.0;
      });
    }

    const combo = world.getComponent(comboEntity, "Combo");
    expect(combo?.combo).toBe(5);
    expect(combo?.multiplier).toBe(2);
  });

  it("combo_head_start mutator: should apply x2 multiplier to shared ComboComponent", () => {
    const world = new World<ComboRegistry>();

    const comboEntity = world.createEntity();
    world.addComponent(comboEntity, {
      type: "Combo",
      combo: 0,
      multiplier: 1,
      timerRemaining: 0,
      timerDuration: 2.0
    });

    BENEFICIAL_MUTATORS["combo_head_start"].apply(world);

    const combo = world.getComponent(comboEntity, "Combo");
    expect(combo?.combo).toBe(5);
    expect(combo?.multiplier).toBe(2);
  });
});

describe("applyComboKill typed contract", () => {
  const makeComboWorld = (): { world: World<ComboRegistry>; entity: Entity } => {
    const world = new World<ComboRegistry>();
    const entity = world.createEntity();
    world.addComponent(entity, {
      type: "Combo",
      combo: 0,
      multiplier: 1,
      timerRemaining: 0,
      timerDuration: 2.0
    });
    return { world, entity };
  };

  it("increments combo, refreshes the timer, and scales the multiplier every 5 kills", () => {
    const { world, entity } = makeComboWorld();

    for (let i = 0; i < 5; i++) {
      applyComboKill(world, entity, { COMBO_TIMEOUT: 3000, MAX_MULTIPLIER: 10 });
    }

    const combo = world.getComponent(entity, "Combo");
    expect(combo?.combo).toBe(5);
    expect(combo?.timerRemaining).toBeCloseTo(3.0); // COMBO_TIMEOUT 3000ms -> 3.0s
    expect(combo?.multiplier).toBe(2); // 1 + floor(5 / 5)
  });

  it("respects the MAX_MULTIPLIER cap", () => {
    const { world, entity } = makeComboWorld();

    for (let i = 0; i < 50; i++) {
      applyComboKill(world, entity, { COMBO_TIMEOUT: 2000, MAX_MULTIPLIER: 2 });
    }

    const combo = world.getComponent(entity, "Combo");
    expect(combo?.combo).toBe(50);
    expect(combo?.multiplier).toBe(2); // capped at MAX_MULTIPLIER, not 1 + floor(50/5) = 11
  });

  it("applies documented defaults when config omits fields", () => {
    const { world, entity } = makeComboWorld();

    applyComboKill(world, entity, {});

    let combo = world.getComponent(entity, "Combo");
    expect(combo?.timerRemaining).toBeCloseTo(2.0); // default COMBO_TIMEOUT: 2000ms

    // Default MAX_MULTIPLIER cap is 5: at combo 30 the uncapped formula would
    // yield 1 + floor(30/5) = 7, which must be clamped to 5.
    for (let i = 0; i < 29; i++) {
      applyComboKill(world, entity, {});
    }

    combo = world.getComponent(entity, "Combo");
    expect(combo?.combo).toBe(30);
    expect(combo?.multiplier).toBe(5);
  });

  it("returns the 1/1 fallback and leaves the world unchanged when Combo is missing", () => {
    const world = new World<ComboRegistry>();
    const entity = world.createEntity(); // intentionally no Combo component

    const result = applyComboKill(world, entity, { COMBO_TIMEOUT: 2000, MAX_MULTIPLIER: 10 });

    expect(result).toEqual({ nextCombo: 1, nextMultiplier: 1 });
    expect(world.getComponent(entity, "Combo")).toBeUndefined();
  });

  it("integrates with ComboSystem: timer expiry resets the combo streak", () => {
    // ComboSystem.update is typed against World<CoreComponentRegistry>, which
    // declares Combo: ComboComponent and satisfies the ComboRegistry constraint.
    const world = new World();
    const comboSystem = new ComboSystem();
    const entity = world.createEntity();
    world.addComponent(entity, {
      type: "Combo",
      combo: 0,
      multiplier: 1,
      timerRemaining: 0,
      timerDuration: 2.0
    });

    const first = applyComboKill(world, entity, { COMBO_TIMEOUT: 2000, MAX_MULTIPLIER: 10 });
    expect(first.nextCombo).toBe(1);
    expect(first.nextMultiplier).toBe(1);

    let combo = world.getComponent(entity, "Combo");
    expect(combo?.combo).toBe(1);
    expect(combo?.timerRemaining).toBeCloseTo(2.0);

    comboSystem.update(world, 1.0);
    combo = world.getComponent(entity, "Combo");
    expect(combo?.combo).toBe(1);
    expect(combo?.timerRemaining).toBeCloseTo(1.0);

    comboSystem.update(world, 1.5); // timer expires
    combo = world.getComponent(entity, "Combo");
    expect(combo?.combo).toBe(0);
    expect(combo?.multiplier).toBe(1);
  });
});