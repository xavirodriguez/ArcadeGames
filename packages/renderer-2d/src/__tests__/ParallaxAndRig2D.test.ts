import {
  MockRenderSurface2D,
  ParallaxLayerManager,
  RenderLayerToggleRegistry,
  computeParallaxTileSpan,
  drawRig2D,
  drawSurfaceBeltShadow,
  drawSurfaceGroundShockwave,
  drawSurfaceGroundTelegraph,
  drawSurfaceSilhouetteAfterimage,
  drawSurfaceSwingArc,
  generateProceduralTexturePixels,
  periodicFbm2D,
  type Rig2DNodeSpec,
} from "../index";

describe("Phase P2 renderer-2d primitives", () => {
  it("computes seamless horizontal parallax tile spans and renders enabled layers in order", () => {
    const span = computeParallaxTileSpan(250, 0.5, 100, 320);
    // 250 * 0.5 = 125 -> mod 100 = 25 -> startOffsetX = -25
    expect(span.startOffsetX).toBe(-25);
    expect(span.firstTileIndex).toBe(1);
    expect(span.tileCount).toBe(5);

    const surface = new MockRenderSurface2D();
    const manager = new ParallaxLayerManager();
    const drawnOrder: string[] = [];

    manager.registerLayer({
      id: "near",
      parallaxX: 1.0,
      tileWidth: 200,
      order: 20,
      drawTile: () => drawnOrder.push("near"),
    });
    manager.registerLayer({
      id: "far",
      parallaxX: 0.25,
      tileWidth: 200,
      order: 10,
      fogBand: { y: 100, height: 80, stops: [[0, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.4)"]] },
      drawTile: () => drawnOrder.push("far"),
    });

    manager.render(surface, 100, 0, 400, 300);
    expect(drawnOrder[0]).toBe("far");
    expect(drawnOrder[drawnOrder.length - 1]).toBe("near");
    expect(surface.countByKind("setLinearGradient")).toBe(1);
  });

  it("sheds high-cost layers when p95 exceeds budget and restores when recovered", () => {
    const registry = new RenderLayerToggleRegistry();
    registry.register("bloom", { costTier: "high", autoDisableOnSlowFrame: true });
    registry.register("vignette", { costTier: "low", autoDisableOnSlowFrame: false });

    expect(registry.isEnabled("bloom")).toBe(true);
    registry.evaluateAdaptiveBudget({ p95: 22.0, count: 60 }, 16.6, 12.5);
    expect(registry.isEnabled("bloom")).toBe(false);
    expect(registry.isEnabled("vignette")).toBe(true);

    registry.evaluateAdaptiveBudget({ p95: 10.0, count: 60 }, 16.6, 12.5);
    expect(registry.isEnabled("bloom")).toBe(true);
  });

  it("renders 2.5D belt shadow, shockwave, telegraph, swing arc, silhouette afterimages, and Rig2D hit flash", () => {
    const surface = new MockRenderSurface2D();

    drawSurfaceBeltShadow(surface, 100, 300, 24, 10, 40, { sunDirX: 0.5, sunDirY: 0.2 });
    drawSurfaceGroundShockwave(surface, 100, 300, 60, "#ffcc00");
    drawSurfaceGroundTelegraph(surface, 150, 310, 40, 0.75, "#ff3b30");
    drawSurfaceSwingArc(surface, 100, 270, 45, -1, 1, "#ffffff");
    drawSurfaceSilhouetteAfterimage(
      surface,
      [{ x: 80, y: 300, facing: 1, alpha: 0.4 }],
      (s) => s.fillCircle(0, 0, 12)
    );

    const rig: Rig2DNodeSpec = {
      id: "torso",
      shape: "rect",
      width: 16,
      height: 24,
      color: "#2244aa",
      children: [{ id: "head", shape: "circle", offsetY: -8, radius: 7, color: "#f2c6a0" }],
    };
    drawRig2D(surface, rig, { facing: -1, hitFlashActive: true, hitFlashColor: "#ffffff" });

    const fills = surface.commands.filter((c) => c.kind === "setFill");
    expect(fills.slice(-2).every((c) => c.kind === "setFill" && c.color === "#ffffff")).toBe(true);
    expect(surface.countByKind("strokeArc")).toBeGreaterThanOrEqual(2);
  });

  it("produces tileable periodic FBM noise and procedural texture RGBA buffers", () => {
    const a = periodicFbm2D(0, 0.25, 8, 3, 99);
    const b = periodicFbm2D(1, 0.25, 8, 3, 99);
    expect(a).toBeCloseTo(b, 8);

    const pixels = generateProceduralTexturePixels(16, 16, {
      baseRgb: [180, 150, 110],
      pattern: "brick",
    });
    expect(pixels.length).toBe(16 * 16 * 4);
    expect(pixels[3]).toBe(255);
  });
});
