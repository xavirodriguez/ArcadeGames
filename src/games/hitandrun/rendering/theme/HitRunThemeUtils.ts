/**
 * Shared canvas theme helpers for Hit & Run themes.
 */
import type { SkCanvas } from "@shopify/react-native-skia";
import { Skia, getPaint } from "../../../shared/rendering/SkiaContext";
import type { BeltWalkableDepth } from "../../belt/BeltWalkableDepth";

/** Per-theme colors/alphas for the shared walkable-floor painters. */
export interface WalkableFloorStyle {
  fillColor: string;
  fillAlpha: number;
  edgeColor: string;
  edgeAlpha: number;
  edgeWidth: number;
}

/**
 * World-space walkable floor band (Canvas). Invoked from the renderer's
 * world-effect pass: the camera transform is already applied, so all
 * coordinates here are world coordinates.
 */
export function paintWalkableFloorCanvas(
  ctx: CanvasRenderingContext2D,
  worldLeft: number,
  worldRight: number,
  depth: BeltWalkableDepth,
  style: WalkableFloorStyle
): void {
  ctx.save();
  ctx.globalAlpha = style.fillAlpha;
  ctx.fillStyle = style.fillColor;
  ctx.fillRect(worldLeft, depth.min, worldRight - worldLeft, depth.max - depth.min);
  ctx.globalAlpha = style.edgeAlpha;
  ctx.strokeStyle = style.edgeColor;
  ctx.lineWidth = style.edgeWidth;
  ctx.beginPath();
  ctx.moveTo(worldLeft, depth.min);
  ctx.lineTo(worldRight, depth.min);
  ctx.moveTo(worldLeft, depth.max);
  ctx.lineTo(worldRight, depth.max);
  ctx.stroke();
  ctx.restore();
}

/** Native Skia counterpart of {@link paintWalkableFloorCanvas}; same world-space contract. */
export function paintWalkableFloorSkia(
  canvas: SkCanvas,
  worldLeft: number,
  worldRight: number,
  depth: BeltWalkableDepth,
  style: WalkableFloorStyle
): void {
  if (!Skia || !canvas) return;
  const paint = getPaint();
  if (!paint) return;

  canvas.save();
  paint.setStyle(Skia.PaintStyle.Fill);
  paint.setColor(Skia.Color(style.fillColor));
  paint.setAlphaf(style.fillAlpha);
  canvas.drawRect(
    Skia.XYWHRect(worldLeft, depth.min, worldRight - worldLeft, depth.max - depth.min),
    paint
  );
  paint.setStyle(Skia.PaintStyle.Stroke);
  paint.setColor(Skia.Color(style.edgeColor));
  paint.setAlphaf(style.edgeAlpha);
  paint.setStrokeWidth(style.edgeWidth);
  const edges = Skia.Path.Make();
  edges.moveTo(worldLeft, depth.min);
  edges.lineTo(worldRight, depth.min);
  edges.moveTo(worldLeft, depth.max);
  edges.lineTo(worldRight, depth.max);
  canvas.drawPath(edges, paint);
  paint.setAlphaf(1);
  paint.setStyle(Skia.PaintStyle.Fill);
  canvas.restore();
}

export function drawGroundShadowEllipse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  elevation: number,
  shadowColor: string,
  baseAlpha = 0.35,
  rxRatio = 0.45,
  ryRatio = 0.15
): void {
  const shadowScale = Math.min(1, Math.max(0.4, 1 - elevation / 120));
  const shadowAlpha = baseAlpha * shadowScale;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = shadowColor.replace("__ALPHA__", shadowAlpha.toFixed(3));
  ctx.beginPath();
  ctx.ellipse(0, 0, size * rxRatio * shadowScale, size * ryRatio * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Local-space contract: the renderer backend already translated to the
 * entity's world position (minus camera) and applied the entity `scaleX`
 * (orientation). Themes must neither translate by absolute snapshot
 * coordinates (doubles the position) nor re-apply `facing` (cancels the
 * backend mirror). See docs/agents/hitrun-enemy-visibility-ledger.md.
 */
export function drawThemeEntityContext(
  ctx: CanvasRenderingContext2D,
  snapshot: { x: number; y: number; elevation: number; facing: number },
  renderShadow: () => void,
  renderBody: () => void
): void {
  ctx.save();
  ctx.translate(0, 0);
  renderShadow();
  ctx.save();
  ctx.translate(0, -snapshot.elevation);
  renderBody();
  ctx.restore();
  ctx.restore();
}

/**
 * Standard entity rendering wrapper that handles translation, ground shadow,
 * hit-flash white silhouette presentation, and facing flip before delegating to the body drawer.
 */
export function drawThemedEntityWithHitFlash(
  ctx: CanvasRenderingContext2D,
  snapshot: { x: number; y: number; elevation: number; facing: number; hitFlash: number; size: number },
  renderShadow: () => void,
  renderBody: (size: number) => void
): void {
  drawThemeEntityContext(ctx, snapshot, renderShadow, () => {
    if (snapshot.hitFlash > 0) {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0, -snapshot.size * 0.5, snapshot.size * 0.55, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    renderBody(snapshot.size);
  });
}
