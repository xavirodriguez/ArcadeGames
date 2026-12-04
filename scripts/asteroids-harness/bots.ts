import type { BotPolicy, BotInput, Observation, AsteroidObservation } from "./types";
import { BotPRNG, createBotPRNG } from "./prng";
import { toroidalDelta, normalizeAngle } from "./observation";

/** Empty input (no action). */
const NO_INPUT: BotInput = { rotateLeft: false, rotateRight: false, thrust: false, shoot: false, hyperspace: false };

/**
 * Base bot with reaction delay support.
 * reactionTicks = 0 => immediate reaction.
 * reactionTicks > 0 => output is delayed by N ticks via ring buffer.
 */
export abstract class BaseBot {
  protected readonly rng: BotPRNG;
  protected readonly reactionTicks: number;
  private readonly outputBuffer: BotInput[] = [];

  constructor(seed: number, label: string, reactionTicks = 0) {
    this.rng = createBotPRNG(seed, label);
    this.reactionTicks = Math.max(0, Math.floor(reactionTicks));
    // Pre-fill buffer with NO_INPUT
    for (let i = 0; i < this.reactionTicks; i++) {
      this.outputBuffer.push({ ...NO_INPUT });
    }
  }

  /** Pure decision logic based on current observation. */
  protected abstract decide(obs: Observation): BotInput;

  /** Public policy entry point. Handles reaction delay. */
  policy(obs: Observation): BotInput {
    const fresh = this.decide(obs);
    this.outputBuffer.push(fresh);
    return this.outputBuffer.shift() ?? NO_INPUT;
  }

  /** Reset internal state (for reuse across runs with same seed). */
  reset(): void {
    this.outputBuffer.length = 0;
    for (let i = 0; i < this.reactionTicks; i++) {
      this.outputBuffer.push({ ...NO_INPUT });
    }
  }
}

/**
 * RandomBot: chooses actions uniformly at random each tick.
 * Floor baseline.
 */
export class RandomBot extends BaseBot {
  constructor(seed: number, reactionTicks = 0) {
    super(seed, "RandomBot", reactionTicks);
  }

  protected decide(_obs: Observation): BotInput {
    const r = this.rng;
    return {
      rotateLeft: r.nextBool(0.25),
      rotateRight: r.nextBool(0.25),
      thrust: r.nextBool(0.4),
      shoot: r.nextBool(0.35),
      hyperspace: r.nextBool(0.005),
    };
  }
}

/**
 * AimBot: targets nearest asteroid (toroidal distance), rotates to face it,
 * shoots when angle within tolerance. No dodging, no thrust.
 */
export class AimBot extends BaseBot {
  private readonly angleTol: number;
  private readonly shootRange: number;

  constructor(seed: number, reactionTicks = 0, angleTolRad = 0.15, shootRange = 420) {
    super(seed, "AimBot", reactionTicks);
    this.angleTol = angleTolRad;
    this.shootRange = shootRange;
  }

  protected decide(obs: Observation): BotInput {
    if (!obs.ship || obs.asteroids.length === 0) return NO_INPUT;

    const { ship, asteroids, config } = obs;
    const worldWidth = config.worldWidth ?? 800;
    const worldHeight = config.worldHeight ?? 600;

    // Find nearest asteroid by toroidal distance
    let bestDist = Infinity;
    let target: AsteroidObservation | null = null;
    for (const a of asteroids) {
      const { dist } = toroidalDelta(ship.x, ship.y, a.x, a.y, worldWidth, worldHeight);
      if (dist < bestDist) {
        bestDist = dist;
        target = a;
      }
    }

    if (!target) return NO_INPUT;

    // Desired angle to target
    const { dx, dy } = toroidalDelta(ship.x, ship.y, target.x, target.y, worldWidth, worldHeight);
    const desired = Math.atan2(dy, dx);
    const error = normalizeAngle(desired - ship.rotation);

    // Shoot if aligned and in range
    const shoot = Math.abs(error) < this.angleTol && bestDist < this.shootRange;

    return {
      rotateLeft: error < -this.angleTol,
      rotateRight: error > this.angleTol,
      thrust: false,
      shoot,
      hyperspace: false,
    };
  }
}

/**
 * DodgeBot: AimBot + ~1s extrapolation with wrap to avoid predicted collision.
 * If a collision is predicted within horizon, rotates away and thrusts.
 */
export class DodgeBot extends BaseBot {
  private readonly angleTol: number;
  private readonly shootRange: number;
  private readonly horizonSec: number;
  private readonly shipRadius: number;

  constructor(
    seed: number,
    reactionTicks = 0,
    angleTolRad = 0.15,
    shootRange = 420,
    horizonSec = 1.0,
    shipRadius = 15
  ) {
    super(seed, "DodgeBot", reactionTicks);
    this.angleTol = angleTolRad;
    this.shootRange = shootRange;
    this.horizonSec = horizonSec;
    this.shipRadius = shipRadius;
  }

  protected decide(obs: Observation): BotInput {
    if (!obs.ship) return NO_INPUT;

    const { ship, asteroids, config } = obs;
    const worldWidth = config.worldWidth ?? 800;
    const worldHeight = config.worldHeight ?? 600;

    // Default to AimBot behavior
    let aimInput = NO_INPUT;
    let bestDist = Infinity;
    let target: AsteroidObservation | null = null;

    for (const a of asteroids) {
      const { dist } = toroidalDelta(ship.x, ship.y, a.x, a.y, worldWidth, worldHeight);
      if (dist < bestDist) {
        bestDist = dist;
        target = a;
      }
    }

    if (target) {
      const { dx, dy } = toroidalDelta(ship.x, ship.y, target.x, target.y, worldWidth, worldHeight);
      const desired = Math.atan2(dy, dx);
      const error = normalizeAngle(desired - ship.rotation);
      const shoot = Math.abs(error) < this.angleTol && bestDist < this.shootRange;
      aimInput = {
        rotateLeft: error < -this.angleTol,
        rotateRight: error > this.angleTol,
        thrust: false,
        shoot,
        hyperspace: false,
      };
    }

    // Threat prediction: for each asteroid, check if predicted distance < combined radius
    // within horizonSec. Use current velocity (no acceleration prediction).
    let threatAngle: number | null = null;
    for (const a of asteroids) {
      // Relative position at t=0
      const { dx, dy, dist } = toroidalDelta(ship.x, ship.y, a.x, a.y, worldWidth, worldHeight);
      // Relative velocity
      const rvx = a.vx - ship.vx;
      const rvy = a.vy - ship.vy;
      const relSpeed = Math.hypot(rvx, rvy);
      if (relSpeed < 1) continue; // practically stationary relative

      // Time of closest approach
      const tca = -(dx * rvx + dy * rvy) / (relSpeed * relSpeed);
      if (tca < 0 || tca > this.horizonSec) continue;

      // Distance at TCA
      const dAtTca = Math.hypot(
        dx + rvx * tca,
        dy + rvy * tca
      );
      const combinedRadius = this.shipRadius + a.radius;
      if (dAtTca < combinedRadius) {
        // Threat detected: angle away from predicted impact direction
        const awayX = dx + rvx * tca;
        const awayY = dy + rvy * tca;
        threatAngle = Math.atan2(-awayY, -awayX); // opposite of approach
        break;
      }
    }

    if (threatAngle !== null) {
      const error = normalizeAngle(threatAngle - ship.rotation);
      return {
        rotateLeft: error < -this.angleTol,
        rotateRight: error > this.angleTol,
        thrust: true, // burn away
        shoot: false,
        hyperspace: Math.abs(error) > Math.PI / 2 && this.rng.nextBool(0.05), // panic jump if facing wrong way
      };
    }

    return aimInput;
  }
}

/** Factory to create bot policy by name. Returns a stateful policy function. */
export function createBot(
  name: "random" | "aim" | "dodge",
  seed: number,
  reactionTicks = 0
): BotPolicy {
  let instance: BaseBot;
  switch (name) {
    case "random":
      instance = new RandomBot(seed, reactionTicks);
      break;
    case "aim":
      instance = new AimBot(seed, reactionTicks);
      break;
    case "dodge":
      instance = new DodgeBot(seed, reactionTicks);
      break;
    default:
      throw new Error(`Unknown bot: ${name}`);
  }
  return instance.policy.bind(instance);
}