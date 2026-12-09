import type { DrawBlendMode, IDrawAdapter } from "../DrawAdapter";
import type { PixelFxPalette } from "../VFXPrimitives";
import { rand, strokeW } from "./PixelFxContext";

/**
 * Draws a subtle inward-contracting anticipation pre-ring during the opening
 * `[0, 0.08)` beat so impacts and bursts telegraph before peak expansion.
 */
export function drawAnticipationPreRing(
  draw: IDrawAdapter,
  p: number,
  alpha: number,
  size: number,
  palette: PixelFxPalette
): void {
  if (p >= 0.08) return;
  const t = p / 0.08;
  const radius = size * (0.46 - t * 0.28);
  const ringAlpha = alpha * (0.28 + t * 0.45);
  draw.strokeCircle(0, 0, radius, palette.accent, strokeW(size, 0.028, 0.8), ringAlpha);
}

/**
 * Draws a two-layer hot core: an outer highlight bloom and an inner incandescent
 * core rendered under `hotBlendMode` (`"lighter"` on dark neon, `"source-over"` on sumi-e).
 */
export function drawHotCore(
  draw: IDrawAdapter,
  x: number,
  y: number,
  radius: number,
  palette: PixelFxPalette,
  hotBlendMode: DrawBlendMode,
  coreAlpha: number,
  haloAlpha: number = coreAlpha * 0.55
): void {
  if (coreAlpha <= 0.01 && haloAlpha <= 0.01) return;
  if (haloAlpha > 0.01) {
    draw.fillCircle(x, y, radius * 1.45, palette.highlight, haloAlpha);
  }
  if (hotBlendMode !== "source-over") {
    draw.setBlendMode(hotBlendMode);
  }
  draw.fillCircle(x, y, radius, palette.core, coreAlpha);
  if (hotBlendMode !== "source-over") {
    draw.setBlendMode("source-over");
  }
}

/**
 * Draws deterministic drifting embers during the late follow-through/residual beat.
 * Derived purely from `entity` and `streamBase` with zero allocations.
 */
export function drawResidualEmbers(
  draw: IDrawAdapter,
  entity: number,
  p: number,
  alpha: number,
  size: number,
  palette: PixelFxPalette,
  hotBlendMode: DrawBlendMode,
  count: number,
  streamBase: number
): void {
  if (p < 0.72) return;
  const resT = (p - 0.72) / 0.28;
  const emberAlpha = alpha * (1 - resT) * 0.82;
  if (emberAlpha <= 0.01) return;

  if (hotBlendMode !== "source-over") {
    draw.setBlendMode(hotBlendMode);
  }
  for (let i = 0; i < count; i++) {
    const angle = rand(entity, streamBase + i) * Math.PI * 2;
    const dist = size * (0.55 + resT * (0.45 + rand(entity, streamBase + 16 + i) * 0.4));
    const r = Math.max(0.8, size * (0.03 + (i % 2) * 0.012) * (1 - resT * 0.6));
    draw.fillCircle(
      Math.cos(angle) * dist,
      Math.sin(angle) * dist - resT * size * 0.14,
      r,
      i % 2 === 0 ? palette.highlight : palette.accent,
      emberAlpha
    );
  }
  if (hotBlendMode !== "source-over") {
    draw.setBlendMode("source-over");
  }
}

/**
 * Draws an accented hot stroke arc, layering the outer body arc with an inner core highlight.
 */
export function drawLayeredArc(
  draw: IDrawAdapter,
  x: number,
  y: number,
  radius: number,
  startAngle: number,
  sweep: number,
  palette: PixelFxPalette,
  hotBlendMode: DrawBlendMode,
  width: number,
  alpha: number
): void {
  draw.drawArc(x, y, radius, startAngle, sweep, palette.body, width, alpha);
  if (hotBlendMode !== "source-over") {
    draw.setBlendMode(hotBlendMode);
  }
  draw.drawArc(x, y, radius, startAngle + sweep * 0.12, sweep * 0.76, palette.core, Math.max(0.8, width * 0.42), alpha * 0.78);
  if (hotBlendMode !== "source-over") {
    draw.setBlendMode("source-over");
  }
}
