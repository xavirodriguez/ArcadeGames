import {
  computeGravityForce,
  computeMagnetForce,
  computeCurrentForce,
  reflectVelocity,
  computeLeadAngle,
  computeDtScaleAt,
  isPointShelteredFromSolar,
  computeScenarioStars,
} from "../fieldMath";

describe("fieldMath (promoted from campaign20/scenarioMath, ADR-024)", () => {
  it("computes softened gravity, magnet polarity, and ring currents accurately", () => {
    const g = computeGravityForce(100, 0, 200, 240);
    expect(g.x).toBeGreaterThan(0);
    expect(g.y).toBe(0);
    expect(computeGravityForce(250, 0, 200, 240)).toEqual({ x: 0, y: 0 });
    expect(computeGravityForce(0, 0, 200, 240)).toEqual({ x: 0, y: 0 });

    const attract = computeMagnetForce(80, 0, 160, 200, 1);
    const repel = computeMagnetForce(80, 0, 160, 200, -1);
    expect(attract.x).toBeGreaterThan(0);
    expect(repel.x).toBeLessThan(0);
    expect(repel.x).toBeCloseTo(-attract.x, 6);
    expect(computeMagnetForce(200, 0, 160, 200, 1)).toEqual({ x: 0, y: 0 });

    const cur = computeCurrentForce(50, 150, 1, 0, 180);
    expect(cur.x).toBeGreaterThan(0);
    expect(cur.y).toBe(0);
    expect(computeCurrentForce(200, 150, 1, 0, 180)).toEqual({ x: 0, y: 0 });
    expect(computeCurrentForce(50, 150, 0, 0, 180)).toEqual({ x: 0, y: 0 });
  });

  it("reflects velocities elastically and leads moving targets", () => {
    const reflected = reflectVelocity(10, -5, 1, 0);
    expect(reflected.x).toBeCloseTo(-10, 6);
    expect(reflected.y).toBeCloseTo(-5, 6);
    expect(reflectVelocity(10, -5, 0, 0)).toEqual({ x: 10, y: -5 });

    const direct = computeLeadAngle(0, 0, 200, 0, 0, 0, 300);
    const led = computeLeadAngle(0, 0, 200, 0, 0, 120, 300);
    expect(direct).toBeCloseTo(0, 6);
    expect(led).toBeGreaterThan(0);
    expect(computeLeadAngle(0, 0, 200, 0, 0, 120, 0)).toBeCloseTo(0, 6);
  });

  it("computes local time scale from time zones without mutating global delta", () => {
    const zones = [
      { x: 100, y: 100, field: { kind: "gravity", radius: 80, dtScale: 0.5 } },
      { x: 400, y: 270, field: { kind: "time_zone", radius: 100, dtScale: 0.4 } },
    ];
    expect(computeDtScaleAt(400, 270, zones)).toBeCloseTo(0.4, 6);
    expect(computeDtScaleAt(100, 100, zones)).toBe(1);
    expect(computeDtScaleAt(600, 600, zones)).toBe(1);
  });

  it("checks solar storm shelter and computes 1..3 star ratings", () => {
    const structures = [{ x: 400, y: 270, comp: { radius: 30 } }];
    expect(isPointShelteredFromSolar(400, 270, 400, 92, structures)).toBe(true);
    expect(isPointShelteredFromSolar(400, 80, 400, 92, structures)).toBe(false);
    expect(isPointShelteredFromSolar(100, 80, 400, 92, structures)).toBe(true);

    expect(computeScenarioStars(0, 5)).toBe(3);
    expect(computeScenarioStars(0, 3)).toBe(2);
    expect(computeScenarioStars(1, 2)).toBe(2);
    expect(computeScenarioStars(2, 6)).toBe(1);
  });
});
