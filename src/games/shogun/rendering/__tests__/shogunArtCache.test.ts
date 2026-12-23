import { createMockCanvasContext } from "../../../shared/testing/mockCanvasContext";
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
    const created: Array<{ width: number; height: number; getContext: () => CanvasRenderingContext2D }> = [];

    const mockDocument = {
      createElement: () => {
        const handle = createMockCanvasContext(BACKDROP_WIDTH, BACKDROP_HEIGHT);
        const origFill = handle.ctx.fill.bind(handle.ctx);
        const origStroke = handle.ctx.stroke.bind(handle.ctx);
        const origFillRect = handle.ctx.fillRect.bind(handle.ctx);
        const origSave = handle.ctx.save.bind(handle.ctx);
        const origRestore = handle.ctx.restore.bind(handle.ctx);
        handle.ctx.save = () => { ops.push("save"); origSave(); };
        handle.ctx.restore = () => { ops.push("restore"); origRestore(); };
        handle.ctx.fill = () => { ops.push("fill"); origFill(); };
        handle.ctx.stroke = () => { ops.push("stroke"); origStroke(); };
        handle.ctx.fillRect = (x, y, w, h) => { ops.push("fillRect"); origFillRect(x, y, w, h); };

        const c = { width: 0, height: 0, getContext: () => handle.ctx };
        created.push(c);
        return c;
      },
    };

    Object.defineProperty(globalThis, "document", {
      value: mockDocument,
      configurable: true,
      writable: true,
    });

    try {
      const c1 = getBiomeBackdropCanvas(SHOGUN_BIOMES[0]!);
      const opsAfterFirst = ops.length;
      const c2 = getBiomeBackdropCanvas(SHOGUN_BIOMES[0]!);

      expect(c1).not.toBeNull();
      expect(c1).toBe(c2);
      expect(ops.length).toBe(opsAfterFirst);
      expect(created[0]!.width).toBe(BACKDROP_WIDTH);
      expect(created[0]!.height).toBe(BACKDROP_HEIGHT);

      const washi1 = getWashiOverlayCanvas();
      const washi2 = getWashiOverlayCanvas();
      expect(washi1).not.toBeNull();
      expect(washi1).toBe(washi2);
    } finally {
      Reflect.deleteProperty(globalThis, "document");
    }
  });
});
