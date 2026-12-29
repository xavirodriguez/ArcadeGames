import { SeededRandom, World, type ComponentRegistry } from "@arcadekernel/core";
import {
  NEGATIVE_MUTATORS,
  computeBallisticHeight,
  computeVoronoiCells,
  createVoronoiCrater,
  createVoronoiShards,
  getGameAccentColors,
  hasLineOfSight,
  isVFXVisualProfileRegistered,
  isWithinDirectionalArc,
  pointToSegmentDist,
  raycastObstacles,
  registerGameAccents,
  registerHitStopSystem,
  registerVFXVisualProfile,
  requestHitStopWithOutcome,
  resolveCircleRect,
} from "../index";

describe("Blocks 1 & 3 (gameplay-kit): geometry2d, voronoi2d, mutators, extensible registries, HitStop", () => {
  it("computes Liang-Barsky raycasts, LOS, point-segment dist, circle-rect, arc, and ballistic height", () => {
    const wall = { x: 40, y: -10, width: 20, height: 20 };
    const hit = raycastObstacles(0, 0, 100, 0, [wall]);
    expect(hit).not.toBeNull();
    expect(hit?.x).toBeCloseTo(40, 5);
    expect(hasLineOfSight(0, 0, 100, 0, [wall])).toBe(false);
    expect(hasLineOfSight(0, 50, 100, 50, [wall])).toBe(true);
    expect(pointToSegmentDist(5, 3, 0, 0, 10, 0)).toBeCloseTo(3, 5);

    const res = resolveCircleRect({ x: 35, y: 0, radius: 10 }, 50, 0, wall, 0.5);
    expect(res.collided).toBe(true);
    expect(res.x).toBeCloseTo(30, 5);
    expect(res.vx).toBeCloseTo(-25, 5);

    expect(isWithinDirectionalArc(0, { x: 10, y: 0 }, { x: 0, y: 0 }, Math.PI / 4)).toBe(true);
    expect(isWithinDirectionalArc(0, { x: -10, y: 0 }, { x: 0, y: 0 }, Math.PI / 4)).toBe(false);
    expect(computeBallisticHeight(0.5, 20)).toBeCloseTo(20, 5);
  });

  it("generates deterministic Voronoi craters and shards from a seeded RNG", () => {
    const rngA = new SeededRandom(101);
    const rngB = new SeededRandom(101);
    const bounds = createVoronoiCrater(0, 0, 30, rngA, 8);
    expect(bounds).toHaveLength(8);
    const cells = computeVoronoiCells([{ x: -5, y: 0 }, { x: 5, y: 0 }], bounds);
    expect(cells).toHaveLength(2);

    const shardsA = createVoronoiShards(0, 0, 25, 6, 100, new SeededRandom(101));
    const shardsB = createVoronoiShards(0, 0, 25, 6, 100, rngB);
    expect(shardsA).toEqual(shardsB);
  });

  it("exposes structured polarity and xpMultiplierDelta on NEGATIVE_MUTATORS", () => {
    expect(NEGATIVE_MUTATORS.faster_enemies.polarity).toBe("risk");
    expect(NEGATIVE_MUTATORS.faster_enemies.xpMultiplierDelta).toBe(0.25);
    expect(NEGATIVE_MUTATORS.fewer_lives.polarity).toBe("risk");
    expect(NEGATIVE_MUTATORS.slower_bullets.polarity).toBe("risk");
  });

  it("registers HitStopSystem on generic World<ComponentRegistry> and supports custom profiles/accents", () => {
    const world = new World<ComponentRegistry>();
    registerHitStopSystem(world);
    expect(requestHitStopWithOutcome(world, 40)).toBe("accepted");

    registerVFXVisualProfile("fracture-rust");
    expect(isVFXVisualProfileRegistered("fracture-rust")).toBe(true);

    registerGameAccents("fracture", { primary: "orange", secondary: "cyan", accent: "red" });
    expect(getGameAccentColors("fracture").primary).toBeDefined();
    expect(getGameAccentColors("flappybird")).toEqual(getGameAccentColors("flappy-bird"));
  });
});
