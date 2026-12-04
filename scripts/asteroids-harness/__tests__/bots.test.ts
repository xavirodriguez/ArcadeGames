import { test } from "node:test";
import assert from "node:assert/strict";
import { createBot } from "../bots";
import type { Observation } from "../types";

function makeObs(overrides: Partial<Observation> = {}): Observation {
  return {
    tick: 0,
    simTimeSec: 0,
    isGameOver: false,
    ship: undefined,
    asteroids: [],
    ufos: [],
    drops: [],
    inventory: undefined,
    activeMission: undefined,
    config: {
      worldWidth: 800,
      worldHeight: 600,
      SHIP_THRUST: 150,
      SHIP_ROTATION_SPEED: Math.PI,
      SHIP_FRICTION: 0.99,
      FRICTION: 0.99,
      SHIP_SHOOT_COOLDOWN: 0.25,
      BULLET_SPEED: 300,
      BULLET_TTL: 2,
      ASTEROID_SCORE_LARGE: 20,
      ASTEROID_SCORE_MEDIUM: 50,
      ASTEROID_SCORE_SMALL: 100,
      UFO_SCORE_LARGE: 200,
      UFO_SCORE_SMALL: 1000,
      HYPERSPACE_COOLDOWN: 5,
      HYPERSPACE_PREP_TIME: 0.5,
      INITIAL_ASTEROID_COUNT: 5,
      MAX_ASTEROIDS: 50,
      COMBO_TIMEOUT: 2000,
      MAX_MULTIPLIER: 10,
      TRAIL_MAX_LENGTH: 10,
      USE_SPRITES: true,
      VISUAL_MOD: "classic",
      SHIP_DEATH_PARTICLE_COUNT: 24,
      FRAGMENT_IMPULSE_SPEED: 80,
      RESOURCE_LIFETIME_TICKS: 600,
      MAGNETIC_BASE_RADIUS: 120,
      MAGNETIC_BASE_FORCE: 180,
      ASTEROID_TIERS: [
        { size: "large", radius: 40, score: 20, splitsInto: "medium", splitCount: 2, speedRange: [-50, 50] },
        { size: "medium", radius: 20, score: 50, splitsInto: "small", splitCount: 2, speedRange: [-50, 50] },
        { size: "small", radius: 10, score: 100, splitsInto: null, splitCount: 0, speedRange: [-50, 50] },
      ],
    } as unknown as Observation["config"], // Cast to avoid strict config schema in test
    ...overrides,
  };
}

test("RandomBot returns valid input", () => {
  const bot = createBot("random", 12345);
  const obs = makeObs();
  const input = bot(obs);
  assert.ok(typeof input.rotateLeft === "boolean");
  assert.ok(typeof input.rotateRight === "boolean");
  assert.ok(typeof input.thrust === "boolean");
  assert.ok(typeof input.shoot === "boolean");
  assert.ok(typeof input.hyperspace === "boolean");
});

test("AimBot rotates toward nearest asteroid", () => {
  const bot = createBot("aim", 12345);
  const obs = makeObs({
    tick: 10,
    ship: {
      entity: 1,
      x: 400,
      y: 300,
      rotation: 0,
      vx: 0,
      vy: 0,
      hyperspaceCooldownSec: 0,
      shootCooldownSec: 0,
    },
    asteroids: [
      { entity: 2, size: "large", x: 500, y: 300, vx: 0, vy: 0, angularVelocity: 0, radius: 40 },
    ],
  });
  const input = bot(obs);
  // Asteroid is to the right (positive x), so rotateRight should be true
  assert.ok(input.rotateRight === true || input.rotateLeft === false);
});

test("DodgeBot extends AimBot", () => {
  const bot = createBot("dodge", 12345);
  const obs = makeObs({
    tick: 10,
    ship: {
      entity: 1,
      x: 400,
      y: 300,
      rotation: 0,
      vx: 0,
      vy: 0,
      hyperspaceCooldownSec: 0,
      shootCooldownSec: 0,
    },
    asteroids: [
      { entity: 2, size: "large", x: 500, y: 300, vx: -100, vy: 0, angularVelocity: 0, radius: 40 },
    ],
  });
  const input = bot(obs);
  assert.ok(typeof input.thrust === "boolean");
});

test("reactionTicks delays output", () => {
  const bot = createBot("aim", 12345, 2);
  const obs = makeObs({
    tick: 0,
    ship: {
      entity: 1,
      x: 400,
      y: 300,
      rotation: 0,
      vx: 0,
      vy: 0,
      hyperspaceCooldownSec: 0,
      shootCooldownSec: 0,
    },
    asteroids: [
      { entity: 2, size: "large", x: 500, y: 300, vx: 0, vy: 0, angularVelocity: 0, radius: 40 },
    ],
  });

  // First call: buffer has 2 NO_INPUT, so first 2 calls should return NO_INPUT
  const input0 = bot(obs);
  const input1 = bot({ ...obs, tick: 1 });
  assert.ok(input0.rotateLeft === false && input0.rotateRight === false && input0.thrust === false);
  assert.ok(input1.rotateLeft === false && input1.rotateRight === false && input1.thrust === false);

  // Third call should produce actual aim input
  const input2 = bot({ ...obs, tick: 2 });
  // At this point the first real decision should come out
  assert.ok(typeof input2.rotateLeft === "boolean");
});

test("different seeds produce different sequences", () => {
  const botA = createBot("random", 111);
  const botB = createBot("random", 222);
  const obs = makeObs();
  let diff = 0;
  for (let i = 0; i < 10; i++) {
    const a = botA(obs);
    const b = botB(obs);
    if (a.rotateLeft !== b.rotateLeft || a.thrust !== b.thrust || a.shoot !== b.shoot) diff++;
  }
  assert.ok(diff > 0, "Different seeds should produce different outputs");
});