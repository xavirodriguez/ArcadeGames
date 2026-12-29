/**
 * Pure deterministic arcade vehicle physics kernel decoupled from ECS `World`.
 * @packageDocumentation
 */

/** Mutable/input kinematics snapshot for {@link stepArcadeVehicle}. */
export interface ArcadeVehicleState {
  readonly rotation: number;
  readonly vx: number;
  readonly vy: number;
  readonly turboFuel?: number;
}

/** Normalized driver input frame for {@link stepArcadeVehicle}. */
export interface ArcadeVehicleInput {
  /** Forward/reverse throttle in `[-1, 1]`. */
  readonly throttle: number;
  /** Left/right steering in `[-1, 1]`. */
  readonly steering: number;
  /** Optional explicit brake flag (applies `brakeDeceleration` against longitudinal motion). */
  readonly brake?: boolean;
  /** Optional explicit drift/handbrake flag (reduces lateral grip). */
  readonly drift?: boolean;
  /** Optional turbo boost request flag. */
  readonly turbo?: boolean;
}

/** Tuning parameters for {@link stepArcadeVehicle}. */
export interface ArcadeVehicleParams {
  readonly acceleration: number;
  readonly maxSpeed: number;
  readonly steeringRate: number;
  readonly traction: number;
  readonly driftFactor: number;
  /**
   * When `false`, steering rotation scales with forward speed and stops at rest.
   * Defaults to `true` for backward compatibility with legacy `VehicleSteeringSystem` tests.
   */
  readonly allowPivotAtRest?: boolean;
  /** Speed threshold at which full steering authority is reached when `allowPivotAtRest` is `false`. */
  readonly fullSteerSpeed?: number;
  /** Passive exponential longitudinal drag rate (1/s). Defaults to `0` (legacy compatible). */
  readonly longitudinalDrag?: number;
  /** Active braking deceleration (units/s²) when `brake` is held. */
  readonly brakeDeceleration?: number;
  /** Separate top speed limit when reversing (defaults to `maxSpeed`). */
  readonly maxReverseSpeed?: number;
  /** Lateral speed / slip-angle threshold (radians) above which `isDrifting` is reported `true`. */
  readonly driftSlipThreshold?: number;
  /** Multiplier applied to acceleration/maxSpeed while turbo is active (defaults to `1.4`). */
  readonly turboBoostMultiplier?: number;
  /** Minimum fuel (`0..1`) required to ignite turbo. */
  readonly minTurboThreshold?: number;
  /** Fuel drained per second while turbo is active. */
  readonly turboDrainPerSec?: number;
  /** Passive fuel regenerated per second when turbo is inactive. */
  readonly turboRegenPerSec?: number;
  /** Additional fuel gained per second while drifting. */
  readonly driftTurboGain?: number;
}

/** Output state and telemetry returned by {@link stepArcadeVehicle}. */
export interface ArcadeVehicleStepResult {
  readonly rotation: number;
  readonly vx: number;
  readonly vy: number;
  readonly vLong: number;
  readonly vLat: number;
  readonly speed: number;
  readonly slipAngle: number;
  readonly isDrifting: boolean;
  readonly turboFuel: number;
  readonly isTurboActive: boolean;
}

/**
 * Advances arcade vehicle steering, longitudinal drag/braking, reverse steering inversion,
 * lateral grip/drift, and optional turbo energy in a single pure deterministic step.
 * @public
 */
export function stepArcadeVehicle(
  state: ArcadeVehicleState,
  input: ArcadeVehicleInput,
  params: ArcadeVehicleParams,
  deltaTime: number
): ArcadeVehicleStepResult {
  if (deltaTime <= 0) {
    const fwdX = Math.cos(state.rotation);
    const fwdY = Math.sin(state.rotation);
    const vLong = state.vx * fwdX + state.vy * fwdY;
    const vLat = state.vx * -fwdY + state.vy * fwdX;
    const speed = Math.sqrt(state.vx * state.vx + state.vy * state.vy);
    const slipAngle = speed > 1e-4 ? Math.atan2(vLat, Math.abs(vLong) + 1e-4) : 0;
    return {
      rotation: state.rotation,
      vx: state.vx,
      vy: state.vy,
      vLong,
      vLat,
      speed,
      slipAngle,
      isDrifting: false,
      turboFuel: state.turboFuel ?? 0,
      isTurboActive: false,
    };
  }

  const allowPivotAtRest = params.allowPivotAtRest ?? true;
  const fullSteerSpeed = Math.max(1, params.fullSteerSpeed ?? Math.max(40, params.maxSpeed * 0.25));
  const preFwdX = Math.cos(state.rotation);
  const preFwdY = Math.sin(state.rotation);
  const preVLong = state.vx * preFwdX + state.vy * preFwdY;
  const preSpeed = Math.sqrt(state.vx * state.vx + state.vy * state.vy);

  // 1. Steering rotation (optionally gated by speed + reversed when backing up).
  let nextRotation = state.rotation;
  if (input.steering !== 0 && params.steeringRate > 0) {
    let steerScale = 1;
    if (!allowPivotAtRest) {
      steerScale = Math.min(1, preSpeed / fullSteerSpeed);
      if (preVLong < -1) steerScale = -steerScale;
    }
    nextRotation += input.steering * params.steeringRate * steerScale * deltaTime;
  }

  const forwardX = Math.cos(nextRotation);
  const forwardY = Math.sin(nextRotation);
  const rightX = -forwardY;
  const rightY = forwardX;

  // 2. Turbo arbitration.
  let turboFuel = state.turboFuel ?? 0;
  const minThreshold = params.minTurboThreshold ?? 0.1;
  const canTurbo = Boolean(input.turbo) && params.turboDrainPerSec !== undefined && turboFuel >= (turboFuel > 0 ? Math.min(minThreshold, turboFuel) : minThreshold);
  const isTurboActive = Boolean(input.turbo) && params.turboDrainPerSec !== undefined && turboFuel > 0 && (canTurbo || state.turboFuel === undefined);
  const boostMult = isTurboActive ? (params.turboBoostMultiplier ?? 1.4) : 1;

  if (params.turboDrainPerSec !== undefined && isTurboActive) {
    turboFuel = Math.max(0, turboFuel - params.turboDrainPerSec * deltaTime);
  } else if (params.turboRegenPerSec !== undefined) {
    turboFuel = Math.min(1, turboFuel + params.turboRegenPerSec * deltaTime);
  }

  // 3. Throttle acceleration.
  let vx = state.vx;
  let vy = state.vy;
  if (input.throttle !== 0 && params.acceleration > 0) {
    const accel = input.throttle * params.acceleration * boostMult * deltaTime;
    vx += forwardX * accel;
    vy += forwardY * accel;
  }

  // 4. Decompose into longitudinal and lateral velocities.
  let vLong = vx * forwardX + vy * forwardY;
  const vLat = vx * rightX + vy * rightY;

  // 5. Active braking & passive longitudinal drag.
  if (input.brake && params.brakeDeceleration && params.brakeDeceleration > 0) {
    const drop = params.brakeDeceleration * deltaTime;
    if (Math.abs(vLong) <= drop) {
      vLong = 0;
    } else {
      vLong -= Math.sign(vLong) * drop;
    }
  } else if (params.longitudinalDrag && params.longitudinalDrag > 0 && input.throttle === 0) {
    vLong *= Math.exp(-params.longitudinalDrag * deltaTime);
  }

  // 6. Lateral traction / drift damping.
  const effectiveDrift = input.drift ? Math.max(params.driftFactor, 0.85) : params.driftFactor;
  const gripDamping = Math.exp(-params.traction * (1.0 - effectiveDrift) * 10.0 * deltaTime);
  const vLatNew = vLat * gripDamping;

  // 7. Asymmetric forward/reverse speed clamps.
  const maxForward = params.maxSpeed * boostMult;
  const maxReverse = (params.maxReverseSpeed ?? params.maxSpeed) * (isTurboActive ? 1 : 1);
  if (params.maxSpeed > 0) {
    if (vLong > maxForward) vLong = maxForward;
    if (vLong < -maxReverse) vLong = -maxReverse;
  }

  let newVx = vLong * forwardX + vLatNew * rightX;
  let newVy = vLong * forwardY + vLatNew * rightY;

  // Overall speed cap (matches legacy contract).
  const speedSq = newVx * newVx + newVy * newVy;
  if (params.maxSpeed > 0 && speedSq > maxForward * maxForward) {
    const speed = Math.sqrt(speedSq);
    const scale = maxForward / speed;
    newVx *= scale;
    newVy *= scale;
  }

  const finalVLong = newVx * forwardX + newVy * forwardY;
  const finalVLat = newVx * rightX + newVy * rightY;
  const finalSpeed = Math.sqrt(newVx * newVx + newVy * newVy);
  const slipAngle = finalSpeed > 1 ? Math.atan2(finalVLat, Math.abs(finalVLong) + 1e-4) : 0;
  const driftThreshold = params.driftSlipThreshold ?? 0.22;
  const isDrifting = finalSpeed > 15 && Math.abs(slipAngle) >= driftThreshold;

  if (isDrifting && params.driftTurboGain && params.driftTurboGain > 0 && !isTurboActive) {
    turboFuel = Math.min(1, turboFuel + params.driftTurboGain * deltaTime);
  }

  return {
    rotation: nextRotation,
    vx: newVx,
    vy: newVy,
    vLong: finalVLong,
    vLat: finalVLat,
    speed: finalSpeed,
    slipAngle,
    isDrifting,
    turboFuel,
    isTurboActive,
  };
}
