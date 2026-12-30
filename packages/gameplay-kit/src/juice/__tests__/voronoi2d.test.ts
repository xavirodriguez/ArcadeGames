import { SeededRandom } from "@arcadekernel/core";
import {
  appendVoronoiCrater,
  appendVoronoiShards,
  computeVoronoiCells,
  createVoronoiCrater,
  createVoronoiShards,
  type VoronoiShard,
} from "../voronoi2d";

describe("voronoi2d deterministic fracture and budget caps", () => {
  it("produces bit-identical craters and shards for identical SeededRandom seeds", () => {
    const rngA = new SeededRandom(999);
    const rngB = new SeededRandom(999);

    const craterA = createVoronoiCrater(100, 100, 40, rngA, 8);
    const craterB = createVoronoiCrater(100, 100, 40, rngB, 8);
    expect(craterA).toEqual(craterB);

    const shardsA = createVoronoiShards(100, 100, 40, 6, 150, rngA);
    const shardsB = createVoronoiShards(100, 100, 40, 6, 150, rngB);
    expect(shardsA).toEqual(shardsB);
    expect(shardsA.length).toBeGreaterThanOrEqual(2);

    const cells = computeVoronoiCells(
      [{ x: -10, y: 0 }, { x: 10, y: 0 }],
      [{ x: -20, y: -20 }, { x: 20, y: -20 }, { x: 20, y: 20 }, { x: -20, y: 20 }]
    );
    expect(cells).toHaveLength(2);
  });

  it("enforces bounded crater and shard budgets", () => {
    const rng = new SeededRandom(42);
    const craters: Array<Array<{ x: number; y: number }>> = [];
    for (let i = 0; i < 5; i++) {
      appendVoronoiCrater(craters, createVoronoiCrater(i * 10, 0, 10, rng, 6), 3);
    }
    expect(craters).toHaveLength(3);

    const shards: VoronoiShard[] = [];
    for (let i = 0; i < 4; i++) {
      appendVoronoiShards(shards, createVoronoiShards(0, 0, 20, 4, 50, rng), 5);
    }
    expect(shards.length).toBeLessThanOrEqual(5);
  });
});
