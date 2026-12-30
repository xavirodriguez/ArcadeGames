import {
  computeBallisticHeight,
  hasLineOfSight,
  intersectSegmentRectT,
  isWithinDirectionalArc,
  pointToSegmentDist,
  pointToSegmentDistSq,
  raycastObstacles,
  resolveCircleRect,
  rotateVector2D,
} from "../geometry2d";

describe("geometry2d pure kernels", () => {
  it("intersects segments with AABBs and checks line of sight", () => {
    const wall = { x: 10, y: 0, width: 10, height: 20 };
    expect(intersectSegmentRectT(0, 10, 30, 10, wall)).toBeCloseTo(1 / 3, 5);
    expect(hasLineOfSight(0, 10, 30, 10, [wall])).toBe(false);
    expect(hasLineOfSight(0, 30, 30, 30, [wall])).toBe(true);

    const hit = raycastObstacles(0, 10, 30, 10, [
      { x: 25, y: 0, width: 10, height: 20 },
      wall,
    ]);
    expect(hit?.obstacleIndex).toBe(1);
    expect(hit?.x).toBeCloseTo(10, 5);
  });

  it("computes segment distance, circle-rect bounce, arc checks, ballistic height, and vector rotation", () => {
    expect(pointToSegmentDistSq(5, 3, 0, 0, 10, 0)).toBeCloseTo(9, 6);
    expect(pointToSegmentDist(5, 3, 0, 0, 10, 0)).toBeCloseTo(3, 6);

    const res = resolveCircleRect(
      { x: 9, y: 5, radius: 3 },
      10,
      0,
      { x: 10, y: 0, width: 10, height: 10 },
      0.5
    );
    expect(res.collided).toBe(true);
    expect(res.nx).toBeCloseTo(-1, 5);
    expect(res.vx).toBeCloseTo(-5, 5);

    expect(isWithinDirectionalArc(0, { x: 10, y: 1 }, { x: 0, y: 0 }, Math.PI / 4)).toBe(true);
    expect(isWithinDirectionalArc(0, { x: -10, y: 0 }, { x: 0, y: 0 }, Math.PI / 4)).toBe(false);

    expect(computeBallisticHeight(0.5, 40)).toBeCloseTo(40, 6);
    expect(computeBallisticHeight(1, 40)).toBe(0);

    const scratch = { x: 0, y: 0 };
    const rotated = rotateVector2D(1, 0, Math.PI / 2, scratch);
    expect(rotated).toBe(scratch);
    expect(rotated.x).toBeCloseTo(0, 6);
    expect(rotated.y).toBeCloseTo(1, 6);
  });
});
