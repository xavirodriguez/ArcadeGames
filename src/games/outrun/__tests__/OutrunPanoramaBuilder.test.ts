import { OUTRUN_LANDSCAPE_IDS } from "../landscape/OutrunLandscapeRegistry";
import { DEFAULT_OUTRUN_CONFIG } from "../types/OutrunConfigSchema";
import {
  buildOutrunPanoramaScene,
  computePanoramaWrapSlices,
} from "../rendering/panorama/OutrunPanoramaBuilder";

describe("OutRun panorama builder (LANDSCAPE-03 & 04)", () => {
  it("builds deterministic, non-empty scenes for all 10 landscape IDs", () => {
    const tokens = DEFAULT_OUTRUN_CONFIG.visual.palette.afternoon;
    const shared = DEFAULT_OUTRUN_CONFIG.visual.palette.shared;

    for (const landscapeId of OUTRUN_LANDSCAPE_IDS) {
      const sceneA = buildOutrunPanoramaScene({
        landscapeId,
        hour: "afternoon",
        quality: "high",
        paletteMode: "default",
        tokens,
        shared,
      });
      const sceneB = buildOutrunPanoramaScene({
        landscapeId,
        hour: "afternoon",
        quality: "high",
        paletteMode: "default",
        tokens,
        shared,
      });

      expect(sceneA).toEqual(sceneB);
      expect(sceneA.width).toBe(1024);
      expect(sceneA.height).toBe(220);
      expect(sceneA.primitives.length).toBeGreaterThan(0);
    }
  });

  it("scales down panorama dimensions in low quality", () => {
    const scene = buildOutrunPanoramaScene({
      landscapeId: "coast.default",
      hour: "noon",
      quality: "low",
      paletteMode: "colorblind",
      tokens: DEFAULT_OUTRUN_CONFIG.visual.paletteColorblind.noon,
      shared: DEFAULT_OUTRUN_CONFIG.visual.palette.shared,
    });
    expect(scene.width).toBe(512);
    expect(scene.height).toBe(128);
    expect(scene.cacheKey).toContain("low|colorblind|512x128");
  });

  it("computes seamless horizontal wrap slices for Canvas and Skia parity", () => {
    const noWrap = computePanoramaWrapSlices(100, 1024, 800);
    expect(noWrap).toEqual([{ srcX: 100, srcW: 800, destX: 0, destW: 800 }]);

    const wrapped = computePanoramaWrapSlices(800, 1024, 800);
    expect(wrapped).toEqual([
      { srcX: 800, srcW: 224, destX: 0, destW: 224 },
      { srcX: 0, srcW: 576, destX: 224, destW: 576 },
    ]);
    const totalDest = wrapped.reduce((sum, s) => sum + s.destW, 0);
    expect(totalDest).toBe(800);
  });
});
