import { SeededRandom } from "@arcadekernel/core";
import { VisualFXController } from "@arcadekernel/renderer-2d";
import { Canvas2DSurface, type Canvas2DLikeContext } from "../Canvas2DSurface";

function createMockCanvas2D(): {
  ctx: Canvas2DLikeContext;
  counts: { arc: number; fill: number; stroke: number; drawImage: number; save: number; restore: number };
} {
  const counts = { arc: 0, fill: 0, stroke: 0, drawImage: 0, save: 0, restore: 0 };
  const ctx: Canvas2DLikeContext = {
    globalAlpha: 1,
    globalCompositeOperation: "source-over",
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    font: "",
    textAlign: "left",
    textBaseline: "alphabetic",
    save: jest.fn(() => { counts.save++; }),
    restore: jest.fn(() => { counts.restore++; }),
    translate: jest.fn(),
    rotate: jest.fn(),
    scale: jest.fn(),
    beginPath: jest.fn(),
    closePath: jest.fn(),
    rect: jest.fn(),
    clip: jest.fn(),
    moveTo: jest.fn(),
    lineTo: jest.fn(),
    arc: jest.fn(() => { counts.arc++; }),
    fill: jest.fn(() => { counts.fill++; }),
    stroke: jest.fn(() => { counts.stroke++; }),
    fillRect: jest.fn(),
    strokeRect: jest.fn(),
    fillText: jest.fn(),
    setLineDash: jest.fn(),
    drawImage: jest.fn(() => { counts.drawImage++; }),
    createLinearGradient: jest.fn(() => ({ addColorStop: jest.fn() })) as Canvas2DLikeContext["createLinearGradient"],
    createRadialGradient: jest.fn(() => ({ addColorStop: jest.fn() })) as Canvas2DLikeContext["createRadialGradient"],
  };
  return { ctx, counts };
}

describe("Canvas2DSurface", () => {
  it("renders VisualFXController batches and caches static layers via layerFactory", () => {
    const main = createMockCanvas2D();
    const layer = createMockCanvas2D();
    let layerCreated = 0;

    const surface = new Canvas2DSurface(main.ctx, {
      maxCachedLayers: 4,
      layerFactory: () => {
        layerCreated++;
        return {
          source: {} as CanvasImageSource,
          ctx: layer.ctx,
        };
      },
    });

    const fx = new VisualFXController({ craterFillColor: "brown", craterRimColor: "orange" });
    const rng = new SeededRandom(123);
    fx.emitParticleBurst(10, 10, 5, rng, {
      minSpeed: 10,
      maxSpeed: 30,
      minLife: 0.5,
      maxLife: 1.0,
      minSize: 2,
      maxSize: 4,
      color: "yellow",
    });
    fx.emitCrater([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 5, y: 10 }]);
    fx.step(0.1);
    fx.render(surface);

    expect(main.counts.arc).toBe(5);
    expect(main.counts.fill).toBe(2); // 1 crater + 1 batched particles fill

    surface.drawCachedLayer("bg:1", 200, 100, (s) => {
      s.setFill("gray");
      s.fillRect(0, 0, 200, 100);
    });
    surface.drawCachedLayer("bg:1", 200, 100, (s) => {
      s.setFill("gray");
      s.fillRect(0, 0, 200, 100);
    });

    expect(layerCreated).toBe(1);
    expect(main.counts.drawImage).toBe(2);
    expect(main.counts.save).toBe(main.counts.restore);
    surface.dispose();
  });
});
