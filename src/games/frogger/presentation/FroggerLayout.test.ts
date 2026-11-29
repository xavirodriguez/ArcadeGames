import {
  FROGGER_CONTROLS_RESERVED_HEIGHT,
  FROGGER_LAYOUT_TOKENS,
  resolveFroggerRenderedLayout,
  type FroggerRect
} from "./FroggerLayout";

const CONFIG = {
  viewportWidth: 800,
  viewportHeight: 600,
  gridSize: 40,
  totalRows: 15
};

function canvasRect(width: number, height: number): FroggerRect {
  return { top: 0, left: 0, right: width, bottom: height, width, height };
}

describe("Frogger rendered layout diagnostics", () => {
  it.each([
    { width: 390, height: 844 },
    { width: 360, height: 800 }
  ])("fits the logical viewport inside a $width x $height canvas", ({ width, height }) => {
    const layout = resolveFroggerRenderedLayout(canvasRect(width, height), CONFIG);
    expect(layout).not.toBeNull();
    if (!layout) return;

    expect(layout.scale).toBeCloseTo(width / CONFIG.viewportWidth, 6);
    expect(layout.renderedRect.width).toBeCloseTo(width, 6);
    expect(layout.renderedRect.height).toBeCloseTo(CONFIG.viewportHeight * (width / 800), 6);
    expect(layout.offsetX).toBeCloseTo(0, 6);
    expect(layout.offsetY).toBeGreaterThan(0);
    expect(layout.rowHeight).toBeCloseTo(CONFIG.gridSize * layout.scale, 6);
  });

  it("places the gameplay band inside the rendered viewport, not the full canvas", () => {
    const layout = resolveFroggerRenderedLayout(canvasRect(390, 844), CONFIG);
    expect(layout).not.toBeNull();
    if (!layout) return;

    expect(layout.playfieldBand.top).toBeGreaterThan(layout.renderedRect.top);
    expect(layout.playfieldBand.top).toBeCloseTo(layout.renderedRect.top + layout.rowHeight, 6);
    expect(layout.playfieldBand.bottom).toBeCloseTo(
      layout.renderedRect.top + 12 * layout.rowHeight,
      6
    );
    expect(layout.playfieldBand.bottom).toBeLessThan(layout.renderedRect.bottom);
  });

  it("keeps a top HUD and a bottom D-pad clear of the gameplay band", () => {
    const hud = { top: 52, bottom: 130 };
    const dpad = { top: 684, bottom: 814 };

    for (const viewport of [
      { width: 390, height: 844 },
      { width: 360, height: 800 }
    ]) {
      const layout = resolveFroggerRenderedLayout(
        canvasRect(viewport.width, viewport.height),
        CONFIG
      );
      expect(layout).not.toBeNull();
      if (!layout) return;

      const dpadTop = viewport.height - 30 - (dpad.bottom - dpad.top);
      expect(hud.bottom).toBeLessThan(layout.playfieldBand.top);
      expect(dpadTop).toBeGreaterThan(layout.playfieldBand.bottom);
    }
  });

  it.each([
    { width: 390, height: 844 },
    { width: 360, height: 800 },
    { width: 1280, height: 720 }
  ])("keeps the reserved HUD and D-pad bands clear at $width x $height", ({ width, height }) => {
    const canvasTop = FROGGER_LAYOUT_TOKENS.hudReservedBottom;
    const canvasHeight = height - canvasTop - FROGGER_CONTROLS_RESERVED_HEIGHT;
    const layout = resolveFroggerRenderedLayout(
      { top: canvasTop, left: 0, right: width, bottom: canvasTop + canvasHeight, width, height: canvasHeight },
      CONFIG
    );

    expect(layout).not.toBeNull();
    if (!layout) return;

    expect(layout.playfieldBand.top).toBeGreaterThan(FROGGER_LAYOUT_TOKENS.hudReservedBottom);
    expect(layout.playfieldBand.bottom).toBeLessThan(height - FROGGER_CONTROLS_RESERVED_HEIGHT);
    expect(layout.renderedRect.width / layout.renderedRect.height).toBeCloseTo(4 / 3, 6);
  });

  it("rejects invalid dimensions instead of producing misleading metrics", () => {
    expect(resolveFroggerRenderedLayout(canvasRect(0, 844), CONFIG)).toBeNull();
    expect(
      resolveFroggerRenderedLayout(canvasRect(390, 844), { ...CONFIG, viewportHeight: 0 })
    ).toBeNull();
  });
});
