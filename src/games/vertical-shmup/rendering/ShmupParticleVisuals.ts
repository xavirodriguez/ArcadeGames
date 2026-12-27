/**
 * Soft particle sprites for SharedParticlePool debris (spawnLayeredExplosion).
 * Presentation only — no simulation side effects.
 */
import type { ShapeDrawer } from "@arcadekernel/core";
import type { ShmupComponentRegistry } from "../types/ShmupTypes";
import { SHMUP_COLOR_TOKENS, colorWithAlpha } from "./ShmupColorTokens";

export interface ParticleDrawEntity {
  size?: number;
  color?: string;
  opacity?: number;
}

export function drawCanvasParticle(ctx: CanvasRenderingContext2D, particle: ParticleDrawEntity): void {
  const size = Math.max(0.5, particle.size ?? 3);
  const color = particle.color || SHMUP_COLOR_TOKENS.player.core;
  const opacity = particle.opacity ?? 1;
  if (opacity <= 0.02) return;

  const r = size * 0.5;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, opacity));

  // Soft outer glow
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 2.2);
  glow.addColorStop(0, color);
  glow.addColorStop(0.35, color);
  glow.addColorStop(1, colorWithAlpha(color, 0));
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Bright core
  ctx.fillStyle = SHMUP_COLOR_TOKENS.player.core;
  ctx.globalAlpha = Math.max(0, Math.min(1, opacity * 0.95));
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0.4, r * 0.45), 0, Math.PI * 2);
  ctx.fill();

  // Mid body
  ctx.fillStyle = color;
  ctx.globalAlpha = Math.max(0, Math.min(1, opacity * 0.85));
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Shape drawer adapter for the shmup ParticlePool.
 *
 * The renderer passes the entity id, not the particle's visual data, so read
 * `Render.size/color/opacity` (mutated by ShmupParticleFadeSystem) before
 * delegating to the pure canvas painter.
 */
export const CanvasShmupParticleDrawer: ShapeDrawer<CanvasRenderingContext2D, ShmupComponentRegistry> = {
  draw(ctx, world, entity) {
    const render = world.getComponent(entity, "Render");
    if (!render) return;
    drawCanvasParticle(ctx, {
      size: render.size,
      color: render.color,
      opacity: render.opacity,
    });
  },
};
