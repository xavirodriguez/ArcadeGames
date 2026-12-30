import { Component } from "../../ecs/Component";

/**
 * Configuration options for vehicle traction, acceleration, and steering dynamics.
 * @public
 */
export interface VehicleSteeringOptions {
  /** Maximum forward acceleration force magnitude in units/s². */
  acceleration: number;
  /** Top forward speed limit in units/s. */
  maxSpeed: number;
  /** Angular steering rotation speed in radians/s. */
  steeringRate: number;
  /** Grip/traction coefficient between 0.0 (frictionless ice) and 1.0 (perfect grip). */
  traction: number;
  /** Drift factor between 0.0 (no drift) and 1.0 (full lateral slide persistence). */
  driftFactor: number;
}

/**
 * Component modeling vehicle steering, acceleration, traction, and lateral drift physics.
 *
 * @example
 * ```ts
 * const vehicle: VehicleSteeringComponent = {
 *   type: "VehicleSteering",
 *   acceleration: 300,
 *   maxSpeed: 400,
 *   steeringRate: Math.PI,
 *   traction: 0.8,
 *   driftFactor: 0.3,
 *   throttle: 1.0,
 *   steering: 0.5,
 * };
 * world.addComponent(entity, vehicle);
 * ```
 *
 * @public
 */
export interface VehicleSteeringComponent extends Component {
  /** Component discriminator type. */
  type: "VehicleSteering";
  /** Forward acceleration in units/s². */
  acceleration: number;
  /** Maximum forward/reverse speed limit. */
  maxSpeed: number;
  /** Steering rotation rate in radians/s. */
  steeringRate: number;
  /** Lateral traction grip coefficient [0..1]. */
  traction: number;
  /** Drift retention coefficient [0..1]. */
  driftFactor: number;
  /** Normalized throttle input (-1.0 reverse, 0.0 neutral, 1.0 forward). */
  throttle: number;
  /** Normalized steering input (-1.0 left, 0.0 straight, 1.0 right). */
  steering: number;
  /** Optional override controlling whether steering pivots when stationary (defaults to `true`). */
  allowPivotAtRest?: boolean;
  /** Optional passive longitudinal drag rate (1/s). */
  longitudinalDrag?: number;
  /** Optional active braking deceleration (units/s²). */
  brakeDeceleration?: number;
  /** Optional separate reverse top speed limit. */
  maxReverseSpeed?: number;
  /** Optional speed threshold at which full steering authority is reached when `allowPivotAtRest` is `false`. */
  fullSteerSpeed?: number;
  /** Optional slip angle threshold (radians) above which `isDrifting` is reported `true`. */
  driftSlipThreshold?: number;
  /** Optional turbo boost multiplier applied when turbo is active (defaults to `1.4`). */
  turboBoostMultiplier?: number;
  /** Optional minimum turbo fuel (`0..1`) required to ignite turbo. */
  minTurboThreshold?: number;
  /** Optional turbo fuel drained per second while turbo is active. */
  turboDrainPerSec?: number;
  /** Optional passive turbo fuel regenerated per second when turbo is inactive. */
  turboRegenPerSec?: number;
  /** Optional additional turbo fuel gained per second while drifting. */
  driftTurboGain?: number;
  /** Optional handbrake/drift input flag. */
  drift?: boolean;
  /** Optional brake input flag. */
  brake?: boolean;
  /** Optional turbo boost input flag. */
  turbo?: boolean;
  /** Current turbo fuel in `[0, 1]` when turbo tuning is enabled. */
  turboFuel?: number;
  /** Computed slip angle in radians updated by `VehicleSteeringSystem`. */
  slipAngle?: number;
  /** Computed drift flag updated by `VehicleSteeringSystem`. */
  isDrifting?: boolean;
  /** Computed active turbo flag updated by `VehicleSteeringSystem`. */
  isTurboActive?: boolean;
}

/**
 * Creates a new {@link VehicleSteeringComponent} with default or custom configuration.
 *
 * @param config - Vehicle steering configuration parameters.
 * @returns Initialized VehicleSteeringComponent instance.
 * @public
 */
export function createVehicleSteering(
  config: VehicleSteeringOptions
): VehicleSteeringComponent {
  return {
    type: "VehicleSteering",
    acceleration: config.acceleration,
    maxSpeed: config.maxSpeed,
    steeringRate: config.steeringRate,
    traction: config.traction,
    driftFactor: config.driftFactor,
    throttle: 0,
    steering: 0,
  };
}
