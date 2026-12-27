/**
 * Skia canvas renderer for procedural vector primitives.
 */
import type { ScenePrimitive, ProceduralScene } from "../types/ProceduralTypes";
import type { SkCanvas, SkPaint } from "@shopify/react-native-skia";
import { Skia } from "@shopify/react-native-skia";
import { TRANSPARENT_FILL_COLOR } from "@arcadekernel/core";

function buildPointPath(points: { x: number; y: number }[], close: boolean) {
  const path = Skia.Path.Make();
  path.moveTo(points[0].x, points[0].y);
  for (let j = 1; j < points.length; j++) {
    path.lineTo(points[j].x, points[j].y);
  }
  if (close) path.close();
  return path;
}

function fillOrStrokePath(
  skCanvas: SkCanvas,
  paint: SkPaint,
  path: ReturnType<typeof Skia.Path.Make>,
  fill: string | undefined,
  stroke: string | undefined,
  strokeWidth: number | undefined
): void {
  if (fill && fill !== "none" && fill !== TRANSPARENT_FILL_COLOR) {
    paint.setStyle(0); // Fill
    paint.setColor(Skia.Color(fill));
    skCanvas.drawPath(path, paint);
  }
  if (stroke && strokeWidth && strokeWidth > 0) {
    paint.setStyle(1); // Stroke
    paint.setStrokeWidth(strokeWidth);
    paint.setColor(Skia.Color(stroke));
    skCanvas.drawPath(path, paint);
  }
}

export function drawProceduralPrimitivesSkia(
  skCanvas: SkCanvas,
  paint: SkPaint,
  primitives: readonly ScenePrimitive[]
): void {
  const baseAlpha = paint.getAlphaf();
  for (let i = 0; i < primitives.length; i++) {
    const prim = primitives[i];
    const alpha = prim.alpha ?? 1;

    skCanvas.save();
    // Paint alpha is mutable and is not restored by canvas.save()/restore().
    // Apply each primitive's opacity against the caller's base opacity, not
    // against the previous primitive's opacity.
    paint.setAlphaf(baseAlpha * alpha);

    switch (prim.type) {
      case "polygon": {
        if (prim.points.length > 0) {
          const path = buildPointPath(prim.points, true);
          fillOrStrokePath(skCanvas, paint, path, prim.fill, prim.stroke, prim.strokeWidth);
        }
        break;
      }
      case "polyline": {
        if (prim.points.length > 0) {
          const path = buildPointPath(prim.points, false);
          fillOrStrokePath(skCanvas, paint, path, undefined, prim.stroke, prim.strokeWidth);
        }
        break;
      }
      case "ellipse": {
        if (prim.fill && prim.fill !== "none") {
          paint.setStyle(0);
          paint.setColor(Skia.Color(prim.fill));
          skCanvas.drawOval(
            Skia.XYWHRect(prim.cx - prim.rx, prim.cy - prim.ry, prim.rx * 2, prim.ry * 2),
            paint
          );
        }
        if (prim.stroke && prim.strokeWidth && prim.strokeWidth > 0) {
          paint.setStyle(1);
          paint.setStrokeWidth(prim.strokeWidth);
          paint.setColor(Skia.Color(prim.stroke));
          skCanvas.drawOval(
            Skia.XYWHRect(prim.cx - prim.rx, prim.cy - prim.ry, prim.rx * 2, prim.ry * 2),
            paint
          );
        }
        break;
      }
      case "line": {
        paint.setStyle(1);
        paint.setStrokeWidth(prim.strokeWidth ?? 1);
        paint.setColor(Skia.Color(prim.stroke));
        skCanvas.drawLine(prim.x1, prim.y1, prim.x2, prim.y2, paint);
        break;
      }
      case "path": {
        const path = Skia.Path.MakeFromSVGString(prim.d);
        if (path) {
          if (prim.fill && prim.fill !== "none") {
            paint.setStyle(0);
            paint.setColor(Skia.Color(prim.fill));
            skCanvas.drawPath(path, paint);
          }
          if (prim.stroke && prim.strokeWidth && prim.strokeWidth > 0) {
            paint.setStyle(1);
            paint.setStrokeWidth(prim.strokeWidth);
            paint.setColor(Skia.Color(prim.stroke));
            skCanvas.drawPath(path, paint);
          }
        }
        break;
      }
    }
    skCanvas.restore();
    paint.setAlphaf(baseAlpha);
  }
  paint.setAlphaf(baseAlpha);
}

export function drawProceduralSceneSkia(
  skCanvas: SkCanvas,
  paint: SkPaint,
  scene: ProceduralScene
): void {
  drawProceduralPrimitivesSkia(skCanvas, paint, scene.primitives);
}
