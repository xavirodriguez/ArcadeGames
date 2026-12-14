import { createFlappyStarfieldCache } from "../FlappyStarfieldCache";

describe("Flappy Bird starfield cache", () => {
  it("reuses the current distribution until either surface dimension changes", () => {
    const getStars = createFlappyStarfieldCache();
    const initial = getStars(1280, 720);

    expect(getStars(1280, 720)).toBe(initial);
    expect(getStars(1920, 720)).not.toBe(initial);

    const heightResized = getStars(1920, 1080);
    expect(heightResized).not.toBe(initial);
    expect(getStars(1920, 1080)).toBe(heightResized);
  });

  it("retains only the latest size while reproducing deterministic distributions after resize", () => {
    const getStars = createFlappyStarfieldCache();
    const initial = getStars(1280, 720);
    const initialSnapshot = initial.map(star => ({ ...star }));

    getStars(1920, 1080);
    getStars(2560, 1080);
    const restored = getStars(1280, 720);

    expect(restored).not.toBe(initial);
    expect(restored).toEqual(initialSnapshot);
    expect(restored).toHaveLength(150);
    expect(restored.every(star => star.x >= 0 && star.x < 1280 && star.y >= 0 && star.y < 720)).toBe(true);
  });

  it.each([
    { width: 800, height: 600 },
    { width: 1920, height: 1080 },
    { width: 2560, height: 1080 },
    { width: 844, height: 390 }
  ])("keeps every generated star inside the current surface (%o)", ({ width, height }) => {
    const stars = createFlappyStarfieldCache()(width, height);

    expect(stars).toHaveLength(150);
    expect(stars.every(star => star.x >= 0 && star.x < width && star.y >= 0 && star.y < height)).toBe(true);
  });
});
