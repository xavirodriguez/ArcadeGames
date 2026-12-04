import { FROGGER_BACKGROUND_ROWS } from "../rendering/FroggerVisualTokens";

export type HudProfile = "compact" | "regular";

/**
 * Screen-space reservations shared by the HUD, touch controls and canvas fit.
 * Keeping them in one module lets the renderer reserve the same area that the
 * overlays occupy, so gameplay rows are never covered on landscape screens.
 */
export const FROGGER_LAYOUT_TOKENS = {
  hudTop: 52,
  hudReservedBottom: 130,
  controlsBottom: 30,
  dpadButtonSize: 58,
  dpadRowGap: 4
} as const;

export const FROGGER_CONTROLS_RESERVED_HEIGHT =
  FROGGER_LAYOUT_TOKENS.controlsBottom +
  FROGGER_LAYOUT_TOKENS.dpadButtonSize * 3 +
  FROGGER_LAYOUT_TOKENS.dpadRowGap * 2;

/** HUD reserved bottom height per profile (used by shell for fieldRect computation) */
export function getHudReservedBottom(profile: HudProfile): number {
  return profile === "compact" ? 52 : 130;
}

/** Controls reserved height (same for both profiles) */
export function getControlsReservedHeight(): number {
  return FROGGER_CONTROLS_RESERVED_HEIGHT;
}

/** Axis-aligned rectangle in CSS pixels, as returned by `getBoundingClientRect()`. */
export interface FroggerRect {
  top: number;
  left: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface FroggerLayoutConfig {
  viewportWidth: number;
  viewportHeight: number;
  gridSize: number;
  totalRows: number;
}

export interface FroggerRenderedLayout {
  scale: number;
  offsetX: number;
  offsetY: number;
  rowHeight: number;
  renderedRect: FroggerRect;
  playfieldBand: Pick<FroggerRect, "top" | "bottom">;
}

/**
 * Mirrors the fit-to-screen transform used by the Canvas/Skia renderers:
 * uniform scale = min(screenW / viewportW, screenH / viewportH), centred.
 * Gameplay rows occupy the rendered viewport, NOT the full canvas element,
 * so diagnostics must use this rect before testing HUD/controls overlap.
 */
export function resolveFroggerRenderedLayout(
  canvasRect: FroggerRect,
  config: FroggerLayoutConfig
): FroggerRenderedLayout | null {
  if (
    canvasRect.width <= 0 ||
    canvasRect.height <= 0 ||
    config.viewportWidth <= 0 ||
    config.viewportHeight <= 0 ||
    config.totalRows <= 0
  ) {
    return null;
  }

  const scale = Math.min(
    canvasRect.width / config.viewportWidth,
    canvasRect.height / config.viewportHeight
  );
  const renderedWidth = config.viewportWidth * scale;
  const renderedHeight = config.viewportHeight * scale;
  const offsetX = (canvasRect.width - renderedWidth) / 2;
  const offsetY = (canvasRect.height - renderedHeight) / 2;
  const rowHeight = renderedHeight / config.totalRows;

  const left = canvasRect.left + offsetX;
  const top = canvasRect.top + offsetY;
  const right = left + renderedWidth;
  const bottom = top + renderedHeight;

  return {
    scale,
    offsetX,
    offsetY,
    rowHeight,
    renderedRect: { top, left, right, bottom, width: renderedWidth, height: renderedHeight },
    playfieldBand: {
      top: top + FROGGER_BACKGROUND_ROWS.riverStart * rowHeight,
      bottom: top + FROGGER_BACKGROUND_ROWS.startBank * rowHeight
    }
  };
}
