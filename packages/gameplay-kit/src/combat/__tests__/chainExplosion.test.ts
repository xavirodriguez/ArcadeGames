import { computeChainDetonations } from "../chainExplosion";

interface Mine {
  entity: number;
  x: number;
  y: number;
  radius: number;
  blastRadius?: number;
}

describe("computeChainDetonations (promoted from campaign20, ADR-024)", () => {
  it("propagates BFS in candidate order without double-visiting targets", () => {
    const mines: Mine[] = [
      { entity: 1, x: 100, y: 0, radius: 10, blastRadius: 60 },
      { entity: 2, x: 40, y: 0, radius: 10, blastRadius: 70 },
      { entity: 3, x: 250, y: 0, radius: 10, blastRadius: 80 },
      { entity: 4, x: 45, y: 0, radius: 10 }, // no blastRadius: cannot propagate
    ];

    // Overlap is center-to-center (matching the original game BFS); mine 2 is
    // discovered by the initial blast and then reaches mine 1 with radius 70.
    const detonations = computeChainDetonations({ x: 0, y: 0, radius: 50 }, mines);
    expect(detonations).toEqual([
      { x: 0, y: 0, radius: 50 },
      { x: 40, y: 0, radius: 70 },
      { x: 100, y: 0, radius: 60 },
    ]);
  });

  it("excludes pre-destroyed targets and respects deterministic scan order", () => {
    const mines: Mine[] = [
      { entity: 1, x: 40, y: 0, radius: 10, blastRadius: 60 },
      { entity: 2, x: 60, y: 0, radius: 10, blastRadius: 60 },
      { entity: 3, x: 200, y: 0, radius: 10, blastRadius: 60 },
    ];
    const destroyed = new Set<number>([2]);

    const detonations = computeChainDetonations(
      { x: 0, y: 0, radius: 50 },
      mines,
      (mine) => destroyed.has(mine.entity),
    );
    expect(detonations).toEqual([
      { x: 0, y: 0, radius: 50 },
      { x: 40, y: 0, radius: 60 },
    ]);
  });

  it("returns only the initial blast when no candidate overlaps", () => {
    const mines: Mine[] = [{ entity: 1, x: 500, y: 500, radius: 10, blastRadius: 60 }];
    expect(computeChainDetonations({ x: 0, y: 0, radius: 50 }, mines)).toEqual([
      { x: 0, y: 0, radius: 50 },
    ]);
  });
});
