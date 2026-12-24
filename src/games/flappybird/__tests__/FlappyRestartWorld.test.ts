import {
  EventBus,
  TouchInputState,
  World,
  SystemPhase,
  TTLSystem,
  type InputStateComponent,
} from "@tiny-aster/core";
import { FlappyBirdGame } from "../FlappyBirdGame";
import { FlappyBirdInputSystem } from "../systems/FlappyBirdInputSystem";
import {
  FLAPPY_CONFIG,
  type FlappyBirdComponentRegistry,
} from "../types/FlappyBirdTypes";

const DT = 1 / 60;

function countFlapGustEffects(world: World<FlappyBirdComponentRegistry>): number {
  let count = 0;
  for (const entity of world.query("Render")) {
    const render = world.getComponent(entity, "Render");
    if (render?.shape === "pixelfx_flap_gust") {
      count += 1;
    }
  }
  return count;
}

function createStandaloneFlappyWorld(): {
  world: World<FlappyBirdComponentRegistry>;
  bird: number;
  touchState: TouchInputState;
} {
  const world = new World<FlappyBirdComponentRegistry>();
  world.setResource("EventBus", new EventBus());
  world.addSystem(new TTLSystem(), { phase: SystemPhase.Simulation });

  const stateEntity = world.createEntity();
  world.addComponent(stateEntity, {
    type: "FlappyState",
    score: 0,
    highScore: 0,
    pipesPassed: 0,
    pipeSpawnTimer: 0,
    isGameOver: false,
    difficultyFactor: 1.0,
    graceTimeRemaining: 0,
    currentScenario: "classic",
    scenarioPipesCount: 0,
    nearMissCount: 0,
    totalNearMissScore: 0,
    activeSectorEvent: null,
    sectorEventTimer: 0,
    scenarioLaps: 0,
    rampSpeedFactor: 1.0,
    rampGapPx: FLAPPY_CONFIG.GAP_SIZE,
  });

  const inputSingleton = world.createEntity();
  const inputState: InputStateComponent = {
    type: "InputState",
    axes: {},
    buttons: {},
    pointer: null,
  };
  world.addComponent(inputSingleton, inputState);

  const bird = world.createEntity();
  world.addComponent(bird, {
    type: "Bird",
    isAlive: true,
    wingAngle: 0,
    wingDirection: 1,
    glideEnergy: FLAPPY_CONFIG.GLIDE_MAX_ENERGY,
    isGliding: false,
    glideOverheated: false,
  });
  world.addComponent(bird, {
    type: "Transform",
    x: 100,
    y: 300,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    worldX: 100,
    worldY: 300,
    worldRotation: 0,
    worldScaleX: 1,
    worldScaleY: 1,
    dirty: false,
  });
  world.addComponent(bird, {
    type: "Velocity",
    vx: 0,
    vy: 0,
  });
  world.addComponent(bird, {
    type: "FlappyInput",
    flap: false,
    glide: false,
    flapCooldownRemaining: 0,
    flapBufferRemaining: 0,
  });

  const touchState = new TouchInputState();
  world.setResource("TouchInputState", touchState);

  return { world, bird, touchState };
}

describe("FlappyRestartWorld (ST-023 / TD-005)", () => {
  it("AC-01/AC-02: FlappyBirdGame.restart() swaps World and bird:flap lands in the new world, not the old", async () => {
    const game = new FlappyBirdGame({ gameOptions: { seed: 42 } });
    await game.init();

    const firstWorld = game.getWorld();
    const firstTouch = new TouchInputState();
    firstWorld.setResource("TouchInputState", firstTouch);

    // Trigger flap in first world
    firstTouch.pushTap({ x: 100, y: 100 });
    firstWorld.update(DT);
    expect(countFlapGustEffects(firstWorld)).toBe(1);

    // Restart via BaseGame.restart()
    await game.restart(99);
    const secondWorld = game.getWorld();
    expect(secondWorld).not.toBe(firstWorld);

    const effectsInOldWorldBefore = countFlapGustEffects(firstWorld);
    const secondTouch = new TouchInputState();
    secondWorld.setResource("TouchInputState", secondTouch);

    secondTouch.pushTap({ x: 100, y: 100 });
    secondWorld.update(DT);

    expect(countFlapGustEffects(secondWorld)).toBe(1);
    expect(countFlapGustEffects(firstWorld)).toBe(effectsInOldWorldBefore);
  });

  it("AC-01/AC-02: Reusing the same FlappyBirdInputSystem across worlds binds JuiceOrchestrator per world", () => {
    const sharedInputSystem = new FlappyBirdInputSystem(FLAPPY_CONFIG);

    const { world: worldA, touchState: touchA } = createStandaloneFlappyWorld();
    worldA.addSystem(sharedInputSystem, { phase: SystemPhase.Simulation });

    touchA.pushTap({ x: 50, y: 50 });
    worldA.update(DT);
    expect(countFlapGustEffects(worldA)).toBe(1);

    const oldWorldEffectsBeforeSwap = countFlapGustEffects(worldA);

    // Swap to worldB reusing the exact same FlappyBirdInputSystem instance
    const { world: worldB, touchState: touchB } = createStandaloneFlappyWorld();
    worldB.addSystem(sharedInputSystem, { phase: SystemPhase.Simulation });

    touchB.pushTap({ x: 50, y: 50 });
    worldB.update(DT);

    expect(countFlapGustEffects(worldB)).toBe(1);
    expect(countFlapGustEffects(worldA)).toBe(oldWorldEffectsBeforeSwap);
  });

  it("Edge Case: restart while a juice effect is active does not leak or block new-world juice", async () => {
    const game = new FlappyBirdGame({ gameOptions: { seed: 77 } });
    await game.init();

    const firstWorld = game.getWorld();
    const firstTouch = new TouchInputState();
    firstWorld.setResource("TouchInputState", firstTouch);

    firstTouch.pushTap({ x: 100, y: 100 });
    firstWorld.update(DT);
    expect(countFlapGustEffects(firstWorld)).toBe(1);

    // Restart immediately while pixelfx_flap_gust TTL (0.2s) is still active in firstWorld
    await game.restart(78);
    const secondWorld = game.getWorld();
    expect(countFlapGustEffects(secondWorld)).toBe(0);

    const secondTouch = new TouchInputState();
    secondWorld.setResource("TouchInputState", secondTouch);
    secondTouch.pushTap({ x: 100, y: 100 });
    secondWorld.update(DT);
    expect(countFlapGustEffects(secondWorld)).toBe(1);
    expect(countFlapGustEffects(firstWorld)).toBe(1);
  });

  it("Edge Case: restart with a pending buffered input does not carry buffer or spurious flap into new world", async () => {
    const game = new FlappyBirdGame({ gameOptions: { seed: 101 } });
    await game.init();

    const firstWorld = game.getWorld();
    const firstTouch = new TouchInputState();
    firstWorld.setResource("TouchInputState", firstTouch);

    // First flap starts cooldown, release tick resets isPressed, second tap arms flapBufferRemaining
    firstTouch.pushTap({ x: 100, y: 100 });
    firstWorld.update(DT);
    firstWorld.update(DT);
    firstTouch.pushTap({ x: 100, y: 100 });
    firstWorld.update(DT);

    const firstBird = firstWorld.query("Bird")[0];
    const firstInput = firstWorld.getComponent(firstBird, "FlappyInput");
    expect(firstInput?.flapBufferRemaining ?? 0).toBeGreaterThan(0);

    await game.restart(102);
    const secondWorld = game.getWorld();
    const secondBird = secondWorld.query("Bird")[0];
    const secondInput = secondWorld.getComponent(secondBird, "FlappyInput");
    expect(secondInput?.flapBufferRemaining ?? 0).toBe(0);

    // Advance one tick with no input: no spurious flap or gust in new world
    secondWorld.update(DT);
    expect(countFlapGustEffects(secondWorld)).toBe(0);
  });

  it("Edge Case: two worlds alive simultaneously with a shared system keep isolated orchestrators", () => {
    const sharedInputSystem = new FlappyBirdInputSystem(FLAPPY_CONFIG);
    const { world: world1, touchState: touch1 } = createStandaloneFlappyWorld();
    const { world: world2, touchState: touch2 } = createStandaloneFlappyWorld();
    world1.addSystem(sharedInputSystem, { phase: SystemPhase.Simulation });
    world2.addSystem(sharedInputSystem, { phase: SystemPhase.Simulation });

    touch1.pushTap({ x: 10, y: 10 });
    world1.update(DT);
    expect(countFlapGustEffects(world1)).toBe(1);
    expect(countFlapGustEffects(world2)).toBe(0);

    touch2.pushTap({ x: 10, y: 10 });
    world2.update(DT);
    expect(countFlapGustEffects(world1)).toBe(1);
    expect(countFlapGustEffects(world2)).toBe(1);
  });

  it("Edge Case: re-simulation tick suppresses bird:flap juice", () => {
    const sharedInputSystem = new FlappyBirdInputSystem(FLAPPY_CONFIG);
    const { world, touchState } = createStandaloneFlappyWorld();
    world.addSystem(sharedInputSystem, { phase: SystemPhase.Simulation });

    world.isReSimulating = true;
    touchState.pushTap({ x: 50, y: 50 });
    world.update(DT);

    expect(countFlapGustEffects(world)).toBe(0);
  });

  it("AC-03: FlappyBirdMultiplayerMode world resource skips local input and juice", () => {
    const sharedInputSystem = new FlappyBirdInputSystem(FLAPPY_CONFIG);
    const { world, touchState } = createStandaloneFlappyWorld();
    world.addSystem(sharedInputSystem, { phase: SystemPhase.Simulation });
    world.setResource("FlappyBirdMultiplayerMode", true);

    touchState.pushTap({ x: 50, y: 50 });
    world.update(DT);

    expect(countFlapGustEffects(world)).toBe(0);
  });

  it("AC-01/AC-04: system instance exposes no mutable gameplay or world-bound orchestrator field", () => {
    const sharedInputSystem = new FlappyBirdInputSystem(FLAPPY_CONFIG);
    const { world, touchState } = createStandaloneFlappyWorld();
    world.addSystem(sharedInputSystem, { phase: SystemPhase.Simulation });

    touchState.pushTap({ x: 50, y: 50 });
    world.update(DT);

    const ownKeys = Object.keys(sharedInputSystem);
    expect(ownKeys).not.toContain("juice");
    expect(ownKeys).not.toContain("isMultiplayer");
  });
});
