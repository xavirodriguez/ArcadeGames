import { createTrailComponent, pushTrailPoint, SeededRandom } from "@arcadekernel/core";
import {
  drawSurfaceDirectionalShadow,
  drawSurfaceHazardStripes,
  drawSurfaceRivet,
  drawSurfaceTrailRibbon,
  MockRenderSurface2D,
  VisualFXController,
} from "../index";

describe("@arcadekernel/renderer-2d headless surface & VisualFXController", () => {
  it("steps and renders particles, craters, shards, and deflect waves deterministically", () => {
    const surface = new MockRenderSurface2D();
    const rng = new SeededRandom(777);
    const fx = new VisualFXController({
      maxParticles: 4,
      maxCraters: 2,
      maxShards: 3,
      maxWaves: 2,
      craterFillColor: "brown",
      craterRimColor: "orange",
    });

    fx.emitParticleBurst(10, 20, 6, rng, {
      minSpeed: 20,
      maxSpeed: 50,
      minLife: 0.4,
      maxLife: 0.8,
      minSize: 2,
      maxSize: 5,
      color: "yellow",
    });
    for (let i = 0; i < 3; i++) {
      fx.emitCrater([
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 5, y: 10 },
      ]);
    }
    fx.emitShards([
      { polygon: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 2, y: 4 }], x: 5, y: 5, rotation: 0, vx: 10, vy: 0, spin: 2, life: 0.5, maxLife: 0.5, color: "gray" },
      { polygon: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 2, y: 4 }], x: 6, y: 6, rotation: 0, vx: -10, vy: 0, spin: -2, life: 0.5, maxLife: 0.5, color: "gray" },
      { polygon: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 2, y: 4 }], x: 7, y: 7, rotation: 0, vx: 0, vy: 10, spin: 1, life: 0.5, maxLife: 0.5, color: "gray" },
      { polygon: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 2, y: 4 }], x: 8, y: 8, rotation: 0, vx: 0, vy: -10, spin: -1, life: 0.5, maxLife: 0.5, color: "gray" },
    ]);
    fx.emitDeflectWave({
      x: 50,
      y: 50,
      angle: 0,
      radius: 20,
      arcHalfSpan: 0.5,
      life: 0.3,
      maxLife: 0.3,
      color: "cyan",
    });

    expect(fx.getCounts()).toEqual({ particles: 4, craters: 2, shards: 3, waves: 1 });

    fx.step(0.1);
    fx.render(surface);

    expect(surface.countByKind("fillPolygon")).toBe(5); // 2 craters + 3 shards
    expect(surface.countByKind("strokePolygon")).toBe(2); // 2 crater rims
    expect(surface.countByKind("fillCirclesBatch")).toBe(1);
    expect(surface.countByKind("strokeArc")).toBe(1);

    // Rewinding simulation tick resets ephemeral FX automatically
    expect(fx.syncSimulationBoundary(10, "SEED-1")).toBe(true);
    expect(fx.syncSimulationBoundary(11, "SEED-1")).toBe(false);
    expect(fx.syncSimulationBoundary(5, "SEED-1")).toBe(true);
    expect(fx.getCounts()).toEqual({ particles: 0, craters: 0, shards: 0, waves: 0 });
  });

  it("renders trails, rivets, hazard stripes, directional shadows, and cached layers", () => {
    const surface = new MockRenderSurface2D();
    const trail = createTrailComponent({ maxLength: 6, hotBlend: true, color: "cyan" });
    pushTrailPoint(trail, 0, 0);
    pushTrailPoint(trail, 10, 0);
    pushTrailPoint(trail, 20, 0);

    drawSurfaceTrailRibbon(surface, trail, { opacity: 1 });
    expect(surface.countByKind("drawLine")).toBe(4); // 2 outer + 2 core
    expect(surface.countByKind("setBlendMode")).toBe(1);

    drawSurfaceRivet(surface, 5, 5, 3, "gray", "white");
    drawSurfaceHazardStripes(surface, 0, 0, 40, 20, 5, "black", "yellow");
    drawSurfaceDirectionalShadow(surface, 10, 10, 8, 1, 1, 4, "black", 0.4);
    expect(surface.countByKind("clipRect")).toBe(1);

    surface.drawCachedLayer("arena:1", 100, 100, (layer) => {
      layer.fillRect(0, 0, 100, 100);
    });
    surface.drawCachedLayer("arena:1", 100, 100, (layer) => {
      layer.fillRect(0, 0, 100, 100);
    });

    const cachedCalls = surface.commands.filter((c) => c.kind === "drawCachedLayer");
    expect(cachedCalls).toEqual([
      { kind: "drawCachedLayer", key: "arena:1", cacheHit: false },
      { kind: "drawCachedLayer", key: "arena:1", cacheHit: true },
    ]);
  });
});
