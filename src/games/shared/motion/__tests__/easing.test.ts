import { smoothstep01 } from "../easing";

describe("smoothstep01", () => {
  it("maps normalized endpoints and midpoint", () => {
    expect(smoothstep01(0)).toBe(0);
    expect(smoothstep01(0.5)).toBeCloseTo(0.5, 8);
    expect(smoothstep01(1)).toBe(1);
  });

  it("clamps progress outside the normalized interval", () => {
    expect(smoothstep01(-2)).toBe(0);
    expect(smoothstep01(2)).toBe(1);
  });

  it("preserves NaN propagation", () => {
    expect(smoothstep01(Number.NaN)).toBeNaN();
  });
});
