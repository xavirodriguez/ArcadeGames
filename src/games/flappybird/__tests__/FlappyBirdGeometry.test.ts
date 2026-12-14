import {
  calculateBirdTiltAngle,
  calculateScreenVignetteGeometry,
  calculateStarTrailLength
} from "../../shared/rendering/geometry";

describe("calculateBirdTiltAngle", () => {
  it("should clamp tilt angle to maxAngleDeg", () => {
    const up = calculateBirdTiltAngle(-1000, 25, 600);
    expect(up.angleDeg).toBe(-25);
    expect(up.angleRad).toBeCloseTo((-25 * Math.PI) / 180);

    const down = calculateBirdTiltAngle(1000, 25, 600);
    expect(down.angleDeg).toBe(25);
    expect(down.angleRad).toBeCloseTo((25 * Math.PI) / 180);
  });

  it("should scale linearly with vertical velocity", () => {
    const halfUp = calculateBirdTiltAngle(-300, 25, 600);
    expect(halfUp.angleDeg).toBe(-12.5);

    const zero = calculateBirdTiltAngle(0, 25, 600);
    expect(zero.angleDeg).toBe(0);
    expect(zero.angleRad).toBe(0);
  });
});


describe("shared background geometry", () => {
  it.each([
    { width: 800, height: 600 },
    { width: 1280, height: 720 },
    { width: 1920, height: 1080 },
    { width: 2560, height: 1080 },
    { width: 844, height: 390 }
  ])("resolves vignette geometry from the current surface size (%o)", ({ width, height }) => {
    const geometry = calculateScreenVignetteGeometry(width, height);
    const cornerRadius = Math.hypot(width, height) * 0.5;

    expect(geometry).toEqual({
      centerX: width / 2,
      centerY: height / 2,
      innerRadius: Math.max(width * 0.4, cornerRadius * 0.5),
      outerRadius: Math.max(width * 0.8, cornerRadius)
    });
  });

  it("uses the same bounded star-trail geometry below, at and above the warp threshold", () => {
    expect(calculateStarTrailLength(2, 1.19)).toBe(2);
    expect(calculateStarTrailLength(2, 1.2)).toBe(2);
    expect(calculateStarTrailLength(2, 2)).toBe(10);
    expect(calculateStarTrailLength(1.5, 2)).toBe(9);
    expect(calculateStarTrailLength(2.4, 3)).toBe(10);
  });
});
