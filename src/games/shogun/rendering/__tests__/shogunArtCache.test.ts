import { SHOGUN_BIOMES } from "../../shogunRules";
import {
  BACKDROP_HEIGHT,
  BACKDROP_WIDTH,
  getBiomeBackdropCanvas,
  getWashiOverlayCanvas,
} from "../shogunArtCache";

describe("shogunArtCache (ST-035 AC-02)", () => {
  it("returns null gracefully when document is unavailable (Node/headless)", () => {
    expect(getBiomeBackdropCanvas(SHOGUN_BIOMES[0]!)).toBeNull();
    expect(getWashiOverlayCanvas()).toBeNull();
  });

  it("caches deterministic backdrop and washi canvases when document is present", () => {
    const ops: string[] = [];
    const makeMockCtx = () =>
      ({
        save: () => ops.push("save"),
        restore: () => ops.push("restore"),
        translate: () => {},
        scale: () => {},
        beginPath: () => {},
        closePath: () => {},
        moveTo: () => {},
        lineTo: () => {},
        quadraticCurveTo: () => {},
        bezierCurveTo: () => {},
        arc: () => {},
        ellipse: () => {},
        rect: () => {},
        clip: () => {},
        fill: () => ops.push("fill"),
        stroke: () => ops.push("stroke"),
        fillRect: () => ops.push("fillRect"),
        strokeRect: () => {},
        clearRect: () => {},
        fillText: () => {},
        createLinearGradient: () => ({ addColorStop: () => {} }),
        createRadialGradient: () => ({ addColorStop: () => {} }),
        set fillStyle(_v: unknown) {},
        set strokeStyle(_v: unknown) {},
        set lineWidth(_v: number) {},
        set lineCap(_v: string) {},
        set lineJoin(_v: string) {},
        set globalAlpha(_v: number) {},
      }) as unknown as CanvasRenderingContext2D;

    const created: Array<{ width: number; height: number; getContext: () => CanvasRenderingContext2D }> = [];
    (globalThis as unknown as { document?: unknown }).document = {
      createElement: () => {
        const c = { width: 0, height: 0, getContext: () => makeMockCtx() };
        created.push(c);
        return c;
      },
    };

    try {
      const c1 = getBiomeBackdropCanvas(SHOGUN_BIOMES[0]!);
      const opsAfterFirst = ops.length;
      const c2 = getBiomeBackdropCanvas(SHOGUN_BIOMES[0]!);

      expect(c1).not.toBeNull();
      expect(c1).toBe(c2); // Cached reference
      expect(ops.length).toBe(opsAfterFirst); // No redraw on cache hit
      expect(created[0]!.width).toBe(BACKDROP_WIDTH);
      expect(created[0]!.height).toBe(BACKDROP_HEIGHT);

      const washi1 = getWashiOverlayCanvas();
      const washi2 = getWashiOverlayCanvas();
      expect(washi1).not.toBeNull();
      expect(washi1).toBe(washi2);
    } finally {
      delete (globalThis as unknown as { document?: unknown }).document;
    }
  });
});
