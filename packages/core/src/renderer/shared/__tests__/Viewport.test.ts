import { computeLogicalDimensions, computeViewportFit } from "../Viewport";

describe("computeViewportFit", () => {
  it("preserves aspect ratio and centers the logical viewport on the render surface", () => {
    expect(computeViewportFit({ width: 1000, height: 600 }, 800, 600)).toEqual({
      scale: 1,
      offsetX: 100,
      offsetY: 0
    });
    expect(computeViewportFit({ width: 400, height: 300 }, 800, 600)).toEqual({
      scale: 0.5,
      offsetX: 0,
      offsetY: 0
    });
  });

  it("returns an identity transform for missing, non-finite, or non-positive dimensions", () => {
    const identity = { scale: 1, offsetX: 0, offsetY: 0 };
    expect(computeViewportFit(undefined, 800, 600)).toEqual(identity);
    expect(computeViewportFit({ width: 0, height: 600 }, 800, 600)).toEqual(identity);
    expect(computeViewportFit({ width: 1000, height: Number.NaN }, 800, 600)).toEqual(identity);
    expect(computeViewportFit({ width: 1000, height: 600 }, Number.POSITIVE_INFINITY, 600)).toEqual(identity);
    expect(computeViewportFit({ width: 1000, height: 600 }, 800, 0)).toEqual(identity);
  });
});

describe("computeLogicalDimensions", () => {
  it("converts physical canvas dimensions with a positive finite DPR", () => {
    expect(computeLogicalDimensions(1600, 1200, 2)).toEqual({
      logicalWidth: 800,
      logicalHeight: 600
    });
  });

  it("returns zero dimensions for invalid canvas sizes or DPR", () => {
    expect(computeLogicalDimensions(800, 600, 0)).toEqual({
      logicalWidth: 0,
      logicalHeight: 0
    });
    expect(computeLogicalDimensions(800, Number.NaN, 2)).toEqual({
      logicalWidth: 0,
      logicalHeight: 0
    });
  });
});
