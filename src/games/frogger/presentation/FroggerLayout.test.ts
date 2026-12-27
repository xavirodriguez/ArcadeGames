import {
  FROGGER_CONTROLS_RESERVED_HEIGHT,
  FROGGER_LAYOUT_TOKENS,
  resolveFroggerRenderedLayout,
} from "./FroggerLayout";
import { resolveViewport } from "@arcadekernel/core";

const CONFIG = {
  viewportWidth: 800,
  viewportHeight: 600,
  gridSize: 40,
  totalRows: 15,
};

type CanvasRect = { top: number; left: number; right: number; bottom: number; width: number; height: number };

function canvasRect(width: number, height: number, top = 0, left = 0): CanvasRect {
  return { top, left, right: left + width, bottom: top + height, width, height };
}

function makeSnapshot(rect: CanvasRect) {
  const result = resolveViewport({
    revision: 1,
    screen: { x: rect.left, y: rect.top, width: rect.width, height: rect.height, safeArea: { top: 0, right: 0, bottom: 0, left: 0 } },
    surface: { pixelWidth: rect.width, pixelHeight: rect.height, pixelRatio: 1 },
    availableRegion: { x: rect.left, y: rect.top, width: rect.width, height: rect.height },
    gameConfig: { referenceWidth: CONFIG.viewportWidth, referenceHeight: CONFIG.viewportHeight, aspectRatioPolicy: "contain" },
  });
  if (result.status !== "success") return null;
  return result.snapshot;
}

describe("Frogger rendered layout diagnostics", () => {
  it.each([
    { width: 390, height: 844 },
    { width: 360, height: 800 },
  ])("fits the logical viewport inside a $width x $height canvas", ({ width, height }) => {
    const snapshot = makeSnapshot(canvasRect(width, height));
    const layout = resolveFroggerRenderedLayout(snapshot?.game, CONFIG.totalRows);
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
    const snapshot = makeSnapshot(canvasRect(390, 844));
    const layout = resolveFroggerRenderedLayout(snapshot?.game, CONFIG.totalRows);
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
      { width: 360, height: 800 },
    ]) {
      const snapshot = makeSnapshot(canvasRect(viewport.width, viewport.height));
      const layout = resolveFroggerRenderedLayout(snapshot?.game, CONFIG.totalRows);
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
    { width: 1280, height: 720 },
  ])("keeps the reserved HUD and D-pad bands clear at $width x $height", ({ width, height }) => {
    const canvasTop = FROGGER_LAYOUT_TOKENS.hudReservedBottom;
    const canvasHeight = height - canvasTop - FROGGER_CONTROLS_RESERVED_HEIGHT;
    const snapshot = makeSnapshot(canvasRect(width, canvasHeight, canvasTop, 0));
    const layout = resolveFroggerRenderedLayout(snapshot?.game, CONFIG.totalRows);

    expect(layout).not.toBeNull();
    if (!layout) return;

    expect(layout.playfieldBand.top).toBeGreaterThan(FROGGER_LAYOUT_TOKENS.hudReservedBottom);
    expect(layout.playfieldBand.bottom).toBeLessThan(height - FROGGER_CONTROLS_RESERVED_HEIGHT);
    expect(layout.renderedRect.width / layout.renderedRect.height).toBeCloseTo(4 / 3, 6);
  });

  it.each([
    { width: 390, height: 844, topSlotHeight: 44 },
    { width: 360, height: 800, topSlotHeight: 44 },
    { width: 1280, height: 720, topSlotHeight: 36 },
  ])(
    "keeps the Frogger D-pad strictly below canvasRect.bottom at $width x $height",
    ({ width, height, topSlotHeight }) => {
      expect(FROGGER_CONTROLS_RESERVED_HEIGHT).toBe(212);
      const canvasHeight = height - topSlotHeight - FROGGER_CONTROLS_RESERVED_HEIGHT;
      const canvasBottom = topSlotHeight + canvasHeight;
      const dpadHeight =
        FROGGER_LAYOUT_TOKENS.dpadButtonSize * 3 + FROGGER_LAYOUT_TOKENS.dpadRowGap * 2;
      const dpadBottom = height - FROGGER_LAYOUT_TOKENS.controlsBottom;
      const dpadTop = dpadBottom - dpadHeight;

      expect(dpadTop).toBeGreaterThanOrEqual(canvasBottom);
      expect(dpadBottom).toBeLessThanOrEqual(height);

      const snapshot = makeSnapshot(canvasRect(width, canvasHeight, topSlotHeight, 0));
      const layout = resolveFroggerRenderedLayout(snapshot?.game, CONFIG.totalRows);
      expect(layout).not.toBeNull();
      if (!layout) return;
      expect(dpadTop).toBeGreaterThanOrEqual(layout.playfieldBand.bottom);
    }
  );

  it("rejects invalid dimensions instead of producing misleading metrics", () => {
    const badSnapshot = makeSnapshot(canvasRect(0, 844));
    expect(resolveFroggerRenderedLayout(badSnapshot?.game, CONFIG.totalRows)).toBeNull();
    expect(resolveFroggerRenderedLayout(null, CONFIG.totalRows)).toBeNull();
    expect(resolveFroggerRenderedLayout(undefined, CONFIG.totalRows)).toBeNull();
    expect(resolveFroggerRenderedLayout(makeSnapshot(canvasRect(390, 844))!.game, 0)).toBeNull();
    expect(() =>
      resolveViewport({
        revision: 1,
        screen: { x: 0, y: 0, width: 390, height: 844, safeArea: { top: 0, right: 0, bottom: 0, left: 0 } },
        surface: { pixelWidth: 390, pixelHeight: 844, pixelRatio: 1 },
        availableRegion: { x: 0, y: 0, width: 390, height: 844 },
        gameConfig: { referenceWidth: 800, referenceHeight: 0, aspectRatioPolicy: "contain" },
      })
    ).toThrow();
  });
});