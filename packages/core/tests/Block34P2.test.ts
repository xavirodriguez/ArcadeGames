import {
  buildTrailRibbonGeometry,
  clampStickVector,
  createTrailComponent,
  decayTrailPoints,
  pushTrailPoint,
  resolveTwinStickInput,
  stepArcadeVehicle,
  type TrailRibbonSegment,
} from "../src";

describe("Block 3 & 4 (P2) twinStick, trail helpers/geometry, arcadeVehicle", () => {
  it("clamps and fuses twin-stick inputs with independent deadzones and auto-fire", () => {
    const clamped = clampStickVector(3, 4, 1);
    expect(Math.hypot(clamped.x, clamped.y)).toBeCloseTo(1, 6);

    const idle = resolveTwinStickInput(
      [{ moveX: 0.05, moveY: 0.05, aimX: 0.1, aimY: 0 }],
      { moveDeadzone: 0.15, aimDeadzone: 0.18, autoFireThreshold: 0.22 }
    );
    expect(idle.moveX).toBe(0);
    expect(idle.aimX).toBe(0);
    expect(idle.fire).toBe(false);

    const active = resolveTwinStickInput(
      [
        { moveX: 0, moveY: 0, buttonsMask: 1 },
        { moveX: 0.8, moveY: 0, aimX: 0.6, aimY: 0, buttonsMask: 2 },
      ],
      { quantize: true }
    );
    expect(active.moveX).toBeGreaterThan(0);
    expect(active.aimX).toBeGreaterThan(0);
    expect(active.fire).toBe(true);
    expect(active.buttonsMask).toBe(3);
  });

  it("pushes, decays, and builds reusable ribbon geometry without reallocations", () => {
    const trail = createTrailComponent({ maxLength: 5, minDistanceSq: 4, hotBlend: true, width: 4 });
    expect(pushTrailPoint(trail, 0, 0)).toBe(true);
    expect(pushTrailPoint(trail, 1, 0)).toBe(false); // below minDistanceSq
    expect(pushTrailPoint(trail, 10, 0)).toBe(true);
    expect(pushTrailPoint(trail, 20, 0)).toBe(true);
    expect(trail.count).toBe(3);

    const buffer: TrailRibbonSegment[] = [];
    const count1 = buildTrailRibbonGeometry(trail, { opacity: 1 }, buffer);
    expect(count1).toBe(4); // 2 outer + 2 core
    const firstRef = buffer[0];
    const count2 = buildTrailRibbonGeometry(trail, { opacity: 1 }, buffer);
    expect(count2).toBe(4);
    expect(buffer[0]).toBe(firstRef); // reused object

    decayTrailPoints(trail, 2);
    expect(trail.count).toBe(1);
    decayTrailPoints(trail, 5);
    expect(trail.count).toBe(0);
    expect(trail.currentIndex).toBe(-1);
  });

  it("models arcade vehicle no-pivot-at-rest, longitudinal drag, reverse steering, turbo, and drift", () => {
    const params = {
      acceleration: 300,
      maxSpeed: 200,
      maxReverseSpeed: 80,
      steeringRate: 3,
      traction: 0.8,
      driftFactor: 0.2,
      allowPivotAtRest: false,
      longitudinalDrag: 2.0,
      brakeDeceleration: 400,
      driftSlipThreshold: 0.2,
      turboDrainPerSec: 0.5,
      turboRegenPerSec: 0.2,
      driftTurboGain: 0.3,
    };

    // Stationary vehicle must NOT rotate when allowPivotAtRest is false.
    const rest = stepArcadeVehicle({ rotation: 0, vx: 0, vy: 0, turboFuel: 1 }, { throttle: 0, steering: 1 }, params, 1 / 60);
    expect(rest.rotation).toBe(0);

    // Passive drag damps longitudinal speed when coasting.
    const coast = stepArcadeVehicle({ rotation: 0, vx: 100, vy: 0 }, { throttle: 0, steering: 0 }, params, 0.25);
    expect(coast.vLong).toBeLessThan(100);

    // Reverse steering inverts rotation sign.
    const reverse = stepArcadeVehicle({ rotation: 0, vx: -60, vy: 0 }, { throttle: -1, steering: 1 }, params, 0.1);
    expect(reverse.rotation).toBeLessThan(0);

    // Lateral velocity yields isDrifting = true and non-zero slipAngle.
    const drifting = stepArcadeVehicle({ rotation: 0, vx: 100, vy: 90, turboFuel: 0.4 }, { throttle: 1, steering: 0.5, drift: true }, params, 1 / 60);
    expect(drifting.isDrifting).toBe(true);
    expect(Math.abs(drifting.slipAngle)).toBeGreaterThan(0.2);
    expect(drifting.turboFuel).toBeGreaterThan(0.4);

    // Turbo drains fuel and boosts speed cap.
    const turbo = stepArcadeVehicle({ rotation: 0, vx: 180, vy: 0, turboFuel: 0.8 }, { throttle: 1, steering: 0, turbo: true }, params, 0.2);
    expect(turbo.isTurboActive).toBe(true);
    expect(turbo.turboFuel).toBeCloseTo(0.7, 5);
  });
});
