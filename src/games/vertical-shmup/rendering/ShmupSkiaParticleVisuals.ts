/**
 * Skia counterpart of ShmupParticleVisuals.
 *
 * Kept in its own module so the canvas renderer never has to load the Skia
 * runtime, matching the Canvas/Skia backend separation used by the rest of the
 * shmup visuals.
 */
import type { ShapeDrawer } from "@arcadekernel/core";
import { Skia, getPaint, type SkCanvas } from "../../shared/rendering/SkiaContext";
import type { ShmupComponentRegistry } from "../types/ShmupTypes";
import { SHMUP_COLOR_TOKENS } from "./ShmupColorTokens";

/**
 * Shape drawer adapter for the shmup ParticlePool. Reads the pooled entity's
 * `Render.size/color/opacity` (the fade system mutates them) and paints the
 * same three-layer soft particle as the canvas backend.
 */
export const SkiaShmupParticleDrawer: ShapeDrawer<SkCanvas, ShmupComponentRegistry> = {
  draw(canvas, world, entity) {
    if (!Skia) return;
    const render = world.getComponent(entity, "Render");
    if (!render) return;

    const size = Math.max(0.5, render.size ?? 3);
    const color = render.color || SHMUP_COLOR_TOKENS.player.core;
    const opacity = Math.max(0, Math.min(1, render.opacity ?? 1));
    if (opacity <= 0.02) return;

    const r = size * 0.5;
    const paint = getPaint();

    paint.reset();
    paint.setAntiAlias(true);
    paint.setStyle(Skia.PaintStyle.Fill);

    // Outer soft disk
    paint.setColor(Skia.Color(color));
    paint.setAlphaf(opacity * 0.35);
    canvas.drawCircle(0, 0, r * 2.0, paint);

    // Body
    paint.setColor(Skia.Color(color));
    paint.setAlphaf(opacity * 0.9);
    canvas.drawCircle(0, 0, r, paint);

    // Core
    paint.setColor(Skia.Color(SHMUP_COLOR_TOKENS.player.core));
    paint.setAlphaf(opacity);
    canvas.drawCircle(0, 0, Math.max(0.4, r * 0.4), paint);
  },
};
