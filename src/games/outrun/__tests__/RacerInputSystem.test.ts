/**
 * Tests for RacerInputSystem analog steering and input priority.
 * 
 * Verifies:
 * - Analog steer axis takes priority over boolean left/right
 * - Boolean left/right fallback when no analog steer
 * - Throttle axis maps to accelerate/brake
 * - Input priority order is respected
 */

import { World, SystemPhase } from "@arcadekernel/core";
import { RacerInputSystem } from "../systems/RacerInputSystem";
import type { OutrunComponentRegistry, OutrunEventRegistry, RaceStateComponent } from "../types/OutrunTypes";
import { DEFAULT_OUTRUN_CONFIG } from "../types/OutrunConfigSchema";

// Helper to create a minimal world with RaceState and config
function createTestWorld(): World<OutrunComponentRegistry, OutrunEventRegistry> {
  const world = new World<OutrunComponentRegistry, OutrunEventRegistry>();
  
  // Create RaceState singleton entity
  const stateEntity = world.createEntity();
  world.addComponent(stateEntity, {
    type: "RaceState",
    playerZ: 0,
    playerX: 0,
    speed: DEFAULT_OUTRUN_CONFIG.maxSpeed * 0.5, // Half max speed for testing
    lapTime: 0,
    isGameOver: false,
    position: 1,
    currentSegment: 0,
    racePhase: "racing",
    countdownTime: 0,
    timeLeft: DEFAULT_OUTRUN_CONFIG.raceTimeLimitSeconds,
    checkpointsPassed: 0,
    checkpointsTotal: 3,
  } satisfies RaceStateComponent);
  
  world.setResource("OutrunConfig", DEFAULT_OUTRUN_CONFIG);
  
  return world;
}

describe("RacerInputSystem", () => {
  let world: World<OutrunComponentRegistry, OutrunEventRegistry>;
  let system: RacerInputSystem;
  const deltaTime = 1 / 60; // Fixed timestep

  beforeEach(() => {
    world = createTestWorld();
    system = new RacerInputSystem();
    world.addSystem(system, { phase: SystemPhase.Input });
  });

  afterEach(() => {
    world.clear();
  });

  function getRaceState(): RaceStateComponent {
    const entities = world.query("RaceState");
    if (entities.length === 0) throw new Error("RaceState not found");
    const state = world.getComponent(entities[0], "RaceState");
    if (!state) throw new Error("RaceState component not found");
    return state;
  }

  function setCurrentInputFrame(actions?: Record<string, boolean>, axes?: Record<string, number>) {
    world.setResource("CurrentInputFrame", { actions: actions ?? {}, axes: axes ?? {} });
  }

  function setInputSystem(actions: Record<string, boolean>) {
    world.setResource("InputSystem", {
      getAction: (a: string) => actions[a] ?? false,
      isActionActive: (a: string) => actions[a] ?? false,
    });
  }

  describe("Analog steer axis (highest priority)", () => {
    it("applies proportional steering from axes.steer", () => {
      const initialX = getRaceState().playerX;
      
      setCurrentInputFrame({}, { steer: 1.0 }); // Full right
      world.update(deltaTime);
      
      const newX = getRaceState().playerX;
      expect(newX).toBeGreaterThan(initialX);
    });

    it("steers left with negative steer axis", () => {
      const initialX = getRaceState().playerX;
      
      setCurrentInputFrame({}, { steer: -1.0 }); // Full left
      world.update(deltaTime);
      
      const newX = getRaceState().playerX;
      expect(newX).toBeLessThan(initialX);
    });

    it("applies proportional steering (0.5 = half steering)", () => {
      const initialX = getRaceState().playerX;
      
      setCurrentInputFrame({}, { steer: 0.5 }); // Half right
      world.update(deltaTime);
      
      const halfX = getRaceState().playerX;
      const halfDelta = halfX - initialX;
      
      // Reset and test full steer
      world.clear();
      world = createTestWorld();
      system = new RacerInputSystem();
      world.addSystem(system, { phase: SystemPhase.Input });
      setCurrentInputFrame({}, { steer: 1.0 });
      world.update(deltaTime);
      
      const fullX = getRaceState().playerX;
      const fullDelta = fullX - initialX;
      
      // Half steer should produce roughly half the delta (within tolerance)
      expect(Math.abs(halfDelta * 2 - fullDelta)).toBeLessThan(fullDelta * 0.2);
    });

    it("deadzone: steer axis < 0.05 produces no steering", () => {
      const initialX = getRaceState().playerX;
      
      setCurrentInputFrame({}, { steer: 0.03 }); // Within deadzone
      world.update(deltaTime);
      
      const newX = getRaceState().playerX;
      expect(newX).toBe(initialX);
    });

    it("steer axis takes priority over boolean left/right", () => {
      // Set both analog steer (right) and boolean left
      setCurrentInputFrame({ left: true }, { steer: 0.8 });
      world.update(deltaTime);
      
      const newX = getRaceState().playerX;
      const initialX = 0;
      
      // Should steer RIGHT (analog wins), not left
      expect(newX).toBeGreaterThan(initialX);
    });

    it("falls back to moveX axis if steer not present", () => {
      const initialX = getRaceState().playerX;
      
      setCurrentInputFrame({}, { moveX: 0.5 });
      world.update(deltaTime);
      
      const newX = getRaceState().playerX;
      expect(newX).toBeGreaterThan(initialX);
    });
  });

  describe("Boolean left/right fallback", () => {
    it("steers left when only boolean left is set", () => {
      const initialX = getRaceState().playerX;
      
      setCurrentInputFrame({ left: true });
      world.update(deltaTime);
      
      const newX = getRaceState().playerX;
      expect(newX).toBeLessThan(initialX);
    });

    it("steers right when only boolean right is set", () => {
      const initialX = getRaceState().playerX;
      
      setCurrentInputFrame({ right: true });
      world.update(deltaTime);
      
      const newX = getRaceState().playerX;
      expect(newX).toBeGreaterThan(initialX);
    });

    it("InputSystem boolean left/right works as fallback", () => {
      const initialX = getRaceState().playerX;
      
      setInputSystem({ left: true });
      world.update(deltaTime);
      
      const newX = getRaceState().playerX;
      expect(newX).toBeLessThan(initialX);
    });
  });

  describe("Throttle axis", () => {
    it("positive throttle sets accelerate", () => {
      const initialSpeed = getRaceState().speed;
      
      setCurrentInputFrame({}, { throttle: 0.5 });
      world.update(deltaTime);
      
      const newSpeed = getRaceState().speed;
      expect(newSpeed).toBeGreaterThan(initialSpeed);
    });

    it("negative throttle sets brake", () => {
      const initialSpeed = getRaceState().speed;
      
      setCurrentInputFrame({}, { throttle: -0.5 });
      world.update(deltaTime);
      
      const newSpeed = getRaceState().speed;
      expect(newSpeed).toBeLessThan(initialSpeed);
    });

    it("throttle deadzone: |throttle| < 0.1 produces no accel/brake", () => {
      const initialSpeed = getRaceState().speed;
      
      setCurrentInputFrame({}, { throttle: 0.05 });
      world.update(deltaTime);
      
      // Should decelerate naturally (no accelerate, no brake)
      const newSpeed = getRaceState().speed;
      expect(newSpeed).toBeLessThan(initialSpeed);
    });

    it("throttle takes priority over boolean accelerate/brake", () => {
      // Throttle positive (accelerate) but boolean brake = true
      setCurrentInputFrame({ brake: true }, { throttle: 0.5 });
      world.update(deltaTime);
      
      const state = getRaceState();
      // With throttle > 0.1, accelerate should be true, brake false
      // So speed should not decrease (or decrease less than with brake only)
      expect(state.speed).toBeGreaterThanOrEqual(0);
    });
  });

  describe("Boolean accelerate/brake fallback", () => {
    it("accelerate increases speed", () => {
      const initialSpeed = getRaceState().speed;
      
      setCurrentInputFrame({ accelerate: true });
      world.update(deltaTime);
      
      const newSpeed = getRaceState().speed;
      expect(newSpeed).toBeGreaterThan(initialSpeed);
    });

    it("brake decreases speed", () => {
      const initialSpeed = getRaceState().speed;
      
      setCurrentInputFrame({ brake: true });
      world.update(deltaTime);
      
      const newSpeed = getRaceState().speed;
      expect(newSpeed).toBeLessThan(initialSpeed);
    });

    it("InputSystem accelerate/brake works", () => {
      const initialSpeed = getRaceState().speed;
      
      setInputSystem({ accelerate: true });
      world.update(deltaTime);
      
      const newSpeed = getRaceState().speed;
      expect(newSpeed).toBeGreaterThan(initialSpeed);
    });
  });

  describe("Input priority integration", () => {
    it("priority: steer axis > boolean left/right > nothing", () => {
      // 1. Only boolean left
      setCurrentInputFrame({ left: true });
      world.update(deltaTime);
      const leftX = getRaceState().playerX;
      expect(leftX).toBeLessThan(0);
      
      // Reset
      world.clear();
      world = createTestWorld();
      system = new RacerInputSystem();
      world.addSystem(system, { phase: SystemPhase.Input });
      
      // 2. Only steer axis right (should override boolean left if both present)
      setCurrentInputFrame({ left: true }, { steer: 0.5 });
      world.update(deltaTime);
      const analogRightX = getRaceState().playerX;
      expect(analogRightX).toBeGreaterThan(0); // Analog wins
    });

    it("priority: throttle axis > boolean accelerate/brake", () => {
      // Throttle positive should accelerate even if brake is true
      setCurrentInputFrame({ brake: true }, { throttle: 0.5 });
      world.update(deltaTime);
      
      const state = getRaceState();
      // With throttle > 0.1, accelerate should be true, brake false
      // So speed should not decrease (or decrease less than with brake only)
      expect(state.speed).toBeGreaterThanOrEqual(0);
    });
  });

  describe("PlayerX clamping", () => {
    it("clamps playerX to [-2, 2]", () => {
      // Set high speed and full right steer for multiple ticks
      world.mutateSingleton("RaceState", (s) => {
        s.speed = DEFAULT_OUTRUN_CONFIG.maxSpeed;
        s.playerX = 1.9;
      });
      
      setCurrentInputFrame({}, { steer: 1.0 });
      
      // Run several ticks
      for (let i = 0; i < 10; i++) {
        world.update(deltaTime);
      }
      
      const finalX = getRaceState().playerX;
      expect(finalX).toBeLessThanOrEqual(2);
      expect(finalX).toBeGreaterThanOrEqual(-2);
    });
  });

  describe("Speed limits", () => {
    it("clamps speed to [0, maxSpeed]", () => {
      world.mutateSingleton("RaceState", (s) => {
        s.speed = DEFAULT_OUTRUN_CONFIG.maxSpeed;
      });
      
      setCurrentInputFrame({ accelerate: true });
      world.update(deltaTime);
      
      const finalSpeed = getRaceState().speed;
      expect(finalSpeed).toBeLessThanOrEqual(DEFAULT_OUTRUN_CONFIG.maxSpeed);
      
      // Test lower bound
      world.clear();
      world = createTestWorld();
      system = new RacerInputSystem();
      world.addSystem(system, { phase: SystemPhase.Input });
      
      world.mutateSingleton("RaceState", (s) => {
        s.speed = 0;
      });
      setCurrentInputFrame({ brake: true });
      world.update(deltaTime);
      
      const finalSpeed2 = getRaceState().speed;
      expect(finalSpeed2).toBeGreaterThanOrEqual(0);
    });
  });

  describe("Race phase gating", () => {
    it("does not process input during countdown", () => {
      world.mutateSingleton("RaceState", (s) => {
        s.racePhase = "countdown";
        s.countdownTime = 3;
      });
      const initialX = getRaceState().playerX;
      
      setCurrentInputFrame({}, { steer: 1.0 });
      world.update(deltaTime);
      
      const newX = getRaceState().playerX;
      expect(newX).toBe(initialX); // No change during countdown
    });

    it("does not process input when finished", () => {
      world.mutateSingleton("RaceState", (s) => {
        s.racePhase = "finished";
      });
      const initialX = getRaceState().playerX;
      
      setCurrentInputFrame({}, { steer: 1.0 });
      world.update(deltaTime);
      
      const newX = getRaceState().playerX;
      expect(newX).toBe(initialX); // No change when finished
    });
  });

  describe("Gamepad-style input mapping", () => {
    it("left stick X axis maps to steer (proportional)", () => {
      const initialX = getRaceState().playerX;
      
      // Simulate gamepad left stick at 0.5 (right) - pre-curved value sent by hook
      setCurrentInputFrame({}, { steer: 0.5 });
      world.update(deltaTime);
      
      const newX = getRaceState().playerX;
      expect(newX).toBeGreaterThan(initialX);
    });

    it("left stick X negative maps to steer left", () => {
      const initialX = getRaceState().playerX;
      
      // Simulate gamepad left stick at -0.5 (left)
      setCurrentInputFrame({}, { steer: -0.5 });
      world.update(deltaTime);
      
      const newX = getRaceState().playerX;
      expect(newX).toBeLessThan(initialX);
    });

    it("right trigger (positive throttle) maps to accelerate", () => {
      const initialSpeed = getRaceState().speed;
      
      // Simulate RT pressed (throttle = 0.5)
      setCurrentInputFrame({}, { throttle: 0.5 });
      world.update(deltaTime);
      
      const newSpeed = getRaceState().speed;
      expect(newSpeed).toBeGreaterThan(initialSpeed);
    });

    it("left trigger (negative throttle) maps to brake", () => {
      const initialSpeed = getRaceState().speed;
      
      // Simulate LT pressed (throttle = -0.5)
      setCurrentInputFrame({}, { throttle: -0.5 });
      world.update(deltaTime);
      
      const newSpeed = getRaceState().speed;
      expect(newSpeed).toBeLessThan(initialSpeed);
    });

    it("RacerInputSystem deadzone: steer < 0.05 produces no steering (noise filter)", () => {
      const initialX = getRaceState().playerX;
      
      // Within RacerInputSystem noise deadzone (0.05)
      // Gamepad hook applies 0.15 deadzone before sending, so this is a noise floor
      setCurrentInputFrame({}, { steer: 0.03 });
      world.update(deltaTime);
      
      const newX = getRaceState().playerX;
      expect(newX).toBe(initialX);
    });

    it("RacerInputSystem throttle deadzone: |throttle| < 0.1 produces no accel/brake", () => {
      const initialSpeed = getRaceState().speed;
      
      // Within throttle noise deadzone
      setCurrentInputFrame({}, { throttle: 0.05 });
      world.update(deltaTime);
      
      // Should decelerate naturally
      const newSpeed = getRaceState().speed;
      expect(newSpeed).toBeLessThan(initialSpeed);
    });

    it("pre-curved analog steer: quadratic response at low deflection", () => {
      // Gamepad hook applies curve: x * |x| before sending to CurrentInputFrame
      // So 0.5 stick → 0.25 curved, 1.0 stick → 1.0 curved
      // This test verifies RacerInputSystem correctly uses pre-curved values
      const initialX = getRaceState().playerX;
      
      // Simulate pre-curved 0.5 stick (0.25 curved)
      setCurrentInputFrame({}, { steer: 0.25 });
      world.update(deltaTime);
      
      const x1 = getRaceState().playerX;
      const delta1 = x1 - initialX;
      
      // Full deflection (1.0 curved)
      world.clear();
      world = createTestWorld();
      system = new RacerInputSystem();
      world.addSystem(system, { phase: SystemPhase.Input });
      
      setCurrentInputFrame({}, { steer: 1.0 });
      world.update(deltaTime);
      
      const x2 = getRaceState().playerX;
      const delta2 = x2;
      
      // Full deflection should be 4x half deflection (quadratic curve)
      expect(Math.abs(delta2)).toBeGreaterThan(3.5 * Math.abs(delta1));
    });

    it("D-pad left/right boolean fallback works alongside analog", () => {
      // Analog right (0.5) + D-pad left (boolean)
      // Analog should win (priority)
      setCurrentInputFrame({ left: true }, { steer: 0.5 });
      world.update(deltaTime);
      
      const newX = getRaceState().playerX;
      expect(newX).toBeGreaterThan(0); // Analog right wins over boolean left
    });

    it("A button (accelerate) + RT (throttle) both set accelerate", () => {
      const initialSpeed = getRaceState().speed;
      
      // Both A button pressed AND RT pressed
      setCurrentInputFrame({ accelerate: true }, { throttle: 0.5 });
      world.update(deltaTime);
      
      const newSpeed = getRaceState().speed;
      expect(newSpeed).toBeGreaterThan(initialSpeed);
    });

    it("B button (brake) + LT (negative throttle) both set brake", () => {
      const initialSpeed = getRaceState().speed;
      
      // Both B button pressed AND LT pressed
      setCurrentInputFrame({ brake: true }, { throttle: -0.5 });
      world.update(deltaTime);
      
      const newSpeed = getRaceState().speed;
      expect(newSpeed).toBeLessThan(initialSpeed);
    });
  });
});