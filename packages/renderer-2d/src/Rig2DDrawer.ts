import { RENDERER_COLOR_TOKENS } from "@arcadekernel/core";
import type { IRenderSurface2D, SurfacePoint2D } from "./IRenderSurface2D";

/**
 * Declarative node in a hierarchical 2D procedural rig rendered onto {@link IRenderSurface2D}.
 * @public
 */
export interface Rig2DNodeSpec {
  readonly id: string;
  readonly shape: "rect" | "circle" | "polygon";
  readonly offsetX?: number;
  readonly offsetY?: number;
  readonly rotation?: number;
  readonly width?: number;
  readonly height?: number;
  readonly radius?: number;
  readonly points?: readonly SurfacePoint2D[];
  readonly color: string;
  readonly strokeColor?: string;
  readonly strokeWidth?: number;
  readonly children?: readonly Rig2DNodeSpec[];
}

/**
 * Dynamic per-frame pose overrides keyed by node `id`.
 * @public
 */
export interface Rig2DPoseOverride {
  readonly offsetX?: number;
  readonly offsetY?: number;
  readonly rotation?: number;
  readonly color?: string;
}

/**
 * Options controlling {@link drawRig2D}.
 * @public
 */
export interface Rig2DDrawOptions {
  readonly facing?: -1 | 1;
  readonly scale?: number;
  readonly pose?: Readonly<Record<string, Rig2DPoseOverride>>;
  /** When true, overrides every node fill with `hitFlashColor` automatically. */
  readonly hitFlashActive?: boolean;
  readonly hitFlashColor?: string;
  readonly alpha?: number;
}

function drawRigNode(
  surface: IRenderSurface2D,
  node: Rig2DNodeSpec,
  pose: Readonly<Record<string, Rig2DPoseOverride>> | undefined,
  flashColor: string | null
): void {
  const override = pose?.[node.id];
  const ox = (node.offsetX ?? 0) + (override?.offsetX ?? 0);
  const oy = (node.offsetY ?? 0) + (override?.offsetY ?? 0);
  const rot = (node.rotation ?? 0) + (override?.rotation ?? 0);
  const fill = flashColor ?? override?.color ?? node.color;

  surface.save();
  try {
    if (ox !== 0 || oy !== 0) surface.translate(ox, oy);
    if (rot !== 0) surface.rotate(rot);

    surface.setFill(fill);
    if (node.shape === "rect") {
      const w = node.width ?? 12;
      const h = node.height ?? 16;
      surface.fillRect(-w / 2, 0, w, h);
      if (node.strokeColor && !flashColor) {
        surface.setStroke(node.strokeColor, node.strokeWidth ?? 1);
        surface.strokeRect(-w / 2, 0, w, h);
      }
    } else if (node.shape === "circle") {
      const r = node.radius ?? 8;
      surface.fillCircle(0, 0, r);
      if (node.strokeColor && !flashColor) {
        surface.setStroke(node.strokeColor, node.strokeWidth ?? 1);
        surface.strokeCircle(0, 0, r);
      }
    } else if (node.shape === "polygon" && node.points && node.points.length >= 3) {
      surface.fillPolygon(node.points);
      if (node.strokeColor && !flashColor) {
        surface.setStroke(node.strokeColor, node.strokeWidth ?? 1);
        surface.strokePolygon(node.points, true);
      }
    }

    if (node.children) {
      for (let i = 0; i < node.children.length; i++) {
        drawRigNode(surface, node.children[i], pose, flashColor);
      }
    }
  } finally {
    surface.restore();
  }
}

/**
 * Renders an articulated 2D rig onto {@link IRenderSurface2D} with horizontal facing flip,
 * hierarchical joint transforms, and automatic hit-flash silhouette tinting.
 * @public
 */
export function drawRig2D(
  surface: IRenderSurface2D,
  root: Rig2DNodeSpec,
  options: Rig2DDrawOptions = {}
): void {
  const facing = options.facing ?? 1;
  const scale = options.scale ?? 1;
  const flashColor = options.hitFlashActive
    ? (options.hitFlashColor ?? RENDERER_COLOR_TOKENS.white)
    : null;

  surface.save();
  try {
    if (options.alpha !== undefined) {
      surface.setAlpha(options.alpha);
    }
    if (facing !== 1 || scale !== 1) {
      surface.scale(facing * scale, scale);
    }
    drawRigNode(surface, root, options.pose, flashColor);
  } finally {
    surface.restore();
  }
}
