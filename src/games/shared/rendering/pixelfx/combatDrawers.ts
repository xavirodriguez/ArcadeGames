import type { CoreComponentRegistry, World } from "@arcadekernel/core";
import type { IDrawAdapter } from "../DrawAdapter";
import { ballistic } from "../vfx-geometry";
import { createVFXTimelineSampler } from "../vfx-timeline";
import { sampleVFXRecoil } from "../vfx-motion";
import {
  drawRotatedLine,
  PIXEL_FX_RANDOM_STREAMS,
  rand,
  strokeW,
  withEffect,
  type PixelFxFrame,
} from "./PixelFxContext";
import {
  drawAnticipationPreRing,
  drawHotCore,
  drawLayeredArc,
  drawResidualEmbers
} from "./PixelFxHelpers";

const GUARD_BREAK_SHIELD_POINTS = [
  [-0.52, -0.28], [0, -0.48], [0.52, -0.28],
  [0.44, 0.2], [0, 0.55], [-0.44, 0.2]
] as const;

const EXPLOSION_RING_SCALE = createVFXTimelineSampler([
  { start: 0, end: 0.16, from: 0.22, to: 1, easing: "ease-out" },
  { start: 0.16, end: 1, from: 1, to: 0.76, easing: "ease-out" }
]);
const EXPLOSION_RING_ALPHA = createVFXTimelineSampler([
  { start: 0, end: 0.2, from: 1, to: 0.72, easing: "ease-out" },
  { start: 0.2, end: 1, from: 0.72, to: 0, easing: "ease-in" }
]);
const EXPLOSION_SHARD_ALPHA = createVFXTimelineSampler([
  { start: 0, end: 0.72, from: 1, to: 0.62, easing: "linear" },
  { start: 0.72, end: 1, from: 0.62, to: 0, easing: "ease-in" }
]);

/** Expanding impact ring, radial rays and eight deterministic polygon shards. */
export function drawPixelFxImpact(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxImpactBody, "combat");
}

function drawPixelFxImpactBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const expansion = 1 - Math.pow(1 - f.p, 2);
  const recoil = sampleVFXRecoil(f.p, f.entity);
  const radius = f.size * (0.16 + expansion * 1.22 + recoil * 0.12);
  const contactFlash = f.alpha * Math.max(0, 1 - f.p / 0.34);
  const ringFade = f.alpha * (1 - f.p) * 0.9;

  drawAnticipationPreRing(draw, f.p, f.alpha, f.size, f.palette);
  drawHotCore(draw, 0, 0, f.size * (0.12 * (1 - f.p * 0.72)), f.palette, f.hotBlendMode, contactFlash, contactFlash * 0.55);

  draw.strokeCircle(0, 0, radius, f.color, strokeW(f.size, 0.075 * (1 - f.p * 0.55), 1), ringFade);
  draw.strokeCircle(0, 0, radius * 0.58, f.palette.accent, strokeW(f.size, 0.022, 0.75), ringFade * 0.48);
  draw.drawArc(0, 0, radius * 0.82, f.rotation + 0.18, Math.PI * 0.72, f.palette.highlight, strokeW(f.size, 0.035, 1), ringFade * 0.72);
  draw.drawArc(0, 0, radius * 0.82, f.rotation + Math.PI + 0.42, Math.PI * 0.38, f.palette.accent, Math.max(1, f.size * 0.025), ringFade * 0.48);

  for (let i = 0; i < 8; i++) {
    const angle = f.rotation + (i * Math.PI) / 4 + (i % 2) * 0.055;
    const inner = radius * (0.68 + (i % 2) * 0.08);
    const outer = radius * (1.02 + (i % 3) * 0.13);
    const aX = Math.cos(angle) * inner;
    const aY = Math.sin(angle) * inner;
    const bX = Math.cos(angle + 0.075) * outer;
    const bY = Math.sin(angle + 0.075) * outer;
    const cX = Math.cos(angle - 0.065) * outer * 0.76;
    const cY = Math.sin(angle - 0.065) * outer * 0.76;
    draw.drawLine(aX, aY, bX, bY, f.color, Math.max(1, f.size * 0.052), ringFade);
    draw.drawLine(bX, bY, cX, cY, f.palette.highlight, Math.max(1, f.size * 0.032), ringFade * 0.78);
    draw.drawLine(cX, cY, aX, aY, f.palette.accent, Math.max(1, f.size * 0.03), ringFade * 0.72);
  }
  drawResidualEmbers(draw, f.entity, f.p, f.alpha, f.size, f.palette, f.hotBlendMode, 3, PIXEL_FX_RANDOM_STREAMS.impact.embers);
}

/** Directional curved slash: a tapered arc with hot edge highlight and trailing strokes. */
export function drawPixelFxSlash(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxSlashBody, "combat");
}

function drawPixelFxSlashBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const jitter = (rand(f.entity, PIXEL_FX_RANDOM_STREAMS.slash.sparks) - 0.5) * 0.14;
  const sweep = Math.PI * (0.42 + 0.28 * (1 - f.p));
  const start = f.rotation + jitter - sweep * 0.5 + f.p * 0.2;
  const radius = f.size * (0.9 + f.p * 0.35);

  drawLayeredArc(draw, 0, 0, radius, start, sweep, f.palette, f.hotBlendMode, Math.max(1.2, f.size * 0.12 * (1 - f.p * 0.55)), f.alpha);
  draw.drawArc(0, 0, radius * 0.78, start + 0.12, sweep * 0.82, f.palette.accent, strokeW(f.size, 0.035, 0.8), f.alpha * 0.58);
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    const angle = start + sweep * t;
    const r0 = radius * (0.84 + (i % 2) * 0.08);
    const r1 = radius * (1.08 + (i % 3) * 0.07);
    draw.drawLine(
      Math.cos(angle) * r0,
      Math.sin(angle) * r0,
      Math.cos(angle + 0.045) * r1,
      Math.sin(angle + 0.045) * r1,
      i % 2 === 0 ? f.color : f.palette.highlight,
      Math.max(0.7, f.size * 0.025),
      f.alpha * (1 - t * 0.35)
    );
  }
}

/** Radial breakup: anticipation pre-ring, hot core, seeded ballistic shards, and residual embers. */
export function drawPixelFxExplosion(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxExplosionBody, "combat");
}

function drawPixelFxExplosionBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const ringScale = EXPLOSION_RING_SCALE(f.p);
  const ringAlpha = f.alpha * EXPLOSION_RING_ALPHA(f.p);
  const gravity = ballistic(0, 0, f.size * 0.84, f.p);
  const coreFlash = f.alpha * Math.max(0, 1 - f.p / 0.28);

  drawAnticipationPreRing(draw, f.p, f.alpha, f.size, f.palette);
  drawHotCore(draw, 0, 0, f.size * (0.22 * (1 - f.p * 0.65)), f.palette, f.hotBlendMode, coreFlash, coreFlash * 0.65);

  draw.strokeCircle(0, 0, f.size * ringScale, f.color, Math.max(0.8, f.size * 0.04 * (1 - f.p)), ringAlpha);
  for (let i = 0; i < 10; i++) {
    const angleJitter = rand(f.entity, PIXEL_FX_RANDOM_STREAMS.explosion.angle + i);
    const speedJitter = rand(f.entity, PIXEL_FX_RANDOM_STREAMS.explosion.speed + i);
    const angle = f.rotation + (i * Math.PI * 2) / 10 + (angleJitter - 0.5) * 0.2;
    const speed = 0.72 + speedJitter * 0.55;
    const travel = ballistic(0, f.size * (0.35 + speed * 0.65), 0, f.p);
    const x = Math.cos(angle) * travel;
    const y = Math.sin(angle) * travel + gravity;
    const tangent = f.size * (0.07 + (i % 3) * 0.025) * (1 - f.p * 0.35);
    const px = -Math.sin(angle) * tangent;
    const py = Math.cos(angle) * tangent;
    const tailRotation = f.p * (i % 2 === 0 ? 0.8 : -0.8);
    const tailCos = Math.cos(tailRotation);
    const tailSin = Math.sin(tailRotation);
    const tailX = px * tailCos - py * tailSin;
    const tailY = px * tailSin + py * tailCos;
    const shardAlpha = f.alpha * EXPLOSION_SHARD_ALPHA(f.p);
    draw.drawLine(x - tailX, y - tailY, x + tailX, y + tailY, i % 2 === 0 ? f.color : f.palette.highlight, Math.max(1, f.size * 0.045), shardAlpha);
    draw.drawLine(
      x + tailX,
      y + tailY,
      x + Math.cos(angle) * f.size * 0.09,
      y + Math.sin(angle) * f.size * 0.09 + gravity * 0.3,
      f.palette.accent,
      Math.max(0.7, f.size * 0.025),
      shardAlpha * (1 - f.p * 0.35)
    );
  }
  drawResidualEmbers(draw, f.entity, f.p, f.alpha, f.size, f.palette, f.hotBlendMode, 3, PIXEL_FX_RANDOM_STREAMS.explosion.embers);
}

/** Muzzle flash: forward-facing flare, hot additive core and short recoil rays. */
export function drawPixelFxMuzzle(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxMuzzleBody, "combat");
}

function drawPixelFxMuzzleBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const length = f.size * (0.55 + (1 - f.p) * 0.75);
  const width = f.size * (0.22 + (1 - f.p) * 0.13);
  const fade = f.alpha * (1 - f.p * 0.45);

  drawHotCore(draw, length * 0.12, 0, width * 0.45, f.palette, f.hotBlendMode, fade, fade * 0.5);
  draw.drawLine(-f.size * 0.12, -width * 0.5, length, 0, f.color, Math.max(1, f.size * 0.08), fade);
  draw.drawLine(length, 0, -f.size * 0.12, width * 0.5, f.color, Math.max(1, f.size * 0.08), fade);
  for (let i = 0; i < 5; i++) {
    const jitter = (rand(f.entity, PIXEL_FX_RANDOM_STREAMS.muzzle.sparks + i) - 0.5) * 0.1;
    const offset = (i - 2) * 0.24 + jitter;
    const endX = length * (0.72 + (i % 2) * 0.12);
    const endY = offset * width * (0.75 + f.p * 0.3);
    draw.drawLine(0, offset * width * 0.25, endX, endY, f.palette.highlight, Math.max(0.7, f.size * 0.025), fade * (1 - Math.abs(offset) * 0.12));
  }
  draw.drawArc(0, 0, f.size * (0.25 + f.p * 0.08), -Math.PI * 0.45, Math.PI * 0.9, f.palette.accent, Math.max(0.8, f.size * 0.035), fade * 0.55);
}

/** Shield crack: segmented energy shell with deterministic radial fractures. */
export function drawPixelFxShieldCrack(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxShieldCrackBody, "combat");
}

function drawPixelFxShieldCrackBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const radius = f.size * (0.55 + f.p * 0.45);
  const fade = f.alpha * (1 - f.p * 0.25);

  draw.drawArc(0, 0, radius, -Math.PI * 0.82, Math.PI * 0.54, f.color, Math.max(1, f.size * 0.055 * (1 - f.p * 0.4)), fade);
  draw.drawArc(0, 0, radius, Math.PI * 0.08, Math.PI * 0.48, f.color, Math.max(1, f.size * 0.055 * (1 - f.p * 0.4)), fade * 0.85);
  draw.drawArc(0, 0, radius * 0.72, Math.PI * 0.72, Math.PI * 0.38, f.palette.highlight, strokeW(f.size, 0.025, 0.8), fade * 0.55);
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI * 2) / 6 + 0.17;
    const inner = radius * (0.28 + (i % 2) * 0.12);
    const outer = radius * (0.72 + (i % 3) * 0.08);
    const kink = angle + (i % 2 === 0 ? 0.12 : -0.12);
    draw.drawLine(Math.cos(angle) * inner, Math.sin(angle) * inner, Math.cos(kink) * outer, Math.sin(kink) * outer, f.palette.core, Math.max(0.8, f.size * 0.035), fade);
    draw.drawLine(Math.cos(kink) * outer, Math.sin(kink) * outer, Math.cos(angle + 0.08) * radius, Math.sin(angle + 0.08) * radius, f.palette.accent, Math.max(0.7, f.size * 0.022), fade * 0.75);
  }
}

/** Sumi-e death burst: ink drops, broken brush arcs and tapered radial strokes. */
export function drawPixelFxInkBurst(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxInkBurstBody, "combat");
}

function drawPixelFxInkBurstBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const spread = f.size * (0.28 + f.p * 1.25);
  const fade = f.alpha * (1 - f.p * 0.25);

  draw.drawArc(0, 0, spread * 0.58, -Math.PI * 0.78, Math.PI * 0.48, f.color, Math.max(1.2, f.size * 0.09 * (1 - f.p * 0.45)), fade);
  draw.drawArc(0, 0, spread * 0.78, Math.PI * 0.12, Math.PI * 0.42, f.palette.accent, Math.max(0.8, f.size * 0.04), fade * 0.65);
  for (let i = 0; i < 9; i++) {
    const angle = (i * Math.PI * 2) / 9 + (i % 2) * 0.13;
    const distance = spread * (0.48 + (i % 3) * 0.2);
    const x = Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance;
    const drop = f.size * (0.035 + (i % 4) * 0.018) * (1 - f.p * 0.3);
    draw.fillCircle(x, y, drop, i % 3 === 0 ? f.palette.highlight : f.color, fade * (0.9 - (i % 3) * 0.16));
    draw.drawLine(x, y, x + Math.cos(angle) * drop * 2.4, y + Math.sin(angle) * drop * 2.4, f.palette.accent, Math.max(0.8, drop * 0.45), fade * 0.8);
  }
}

/** Paddle contact: compressed impact crescent and directional rebound chevrons. */
export function drawPixelFxPaddleImpact(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxPaddleImpactBody, "combat");
}

function drawPixelFxPaddleImpactBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const radius = f.size * (0.35 + f.p * 1.05);
  const fade = f.alpha * (1 - f.p * 0.35);
  const cos = Math.cos(f.rotation);
  const sin = Math.sin(f.rotation);

  drawLayeredArc(draw, 0, 0, radius, f.rotation - Math.PI * 0.42, Math.PI * 0.84, f.palette, f.hotBlendMode, Math.max(1, f.size * 0.07 * (1 - f.p * 0.55)), fade);
  draw.drawArc(0, 0, radius * 0.62, f.rotation - Math.PI * 0.3, Math.PI * 0.6, f.palette.accent, Math.max(0.8, f.size * 0.03), fade * 0.55);
  for (let i = 0; i < 4; i++) {
    const lane = (i - 1.5) * 0.22;
    const y = lane * f.size;
    drawRotatedLine(draw, -f.size * 0.18, y, f.size * (0.55 + f.p * 0.7), y + lane * f.size * 0.28, i === 1 || i === 2 ? f.palette.highlight : f.color, Math.max(0.8, f.size * 0.035), fade * (1 - Math.abs(lane) * 0.5), cos, sin);
  }
}

/** Brick destruction: angular masonry fragments with short outward trajectories. */
export function drawPixelFxBrickShatter(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxBrickShatterBody, "combat");
}

function drawPixelFxBrickShatterBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const spread = f.size * (0.25 + f.p * 1.25);
  const fade = f.alpha * (1 - f.p * 0.3);
  const halfW = f.size * 0.34;
  const halfH = f.size * 0.2;
  const cos = Math.cos(f.rotation);
  const sin = Math.sin(f.rotation);

  drawRotatedLine(draw, -halfW, -halfH, halfW, -halfH, f.palette.highlight, Math.max(0.8, f.size * 0.035 * (1 - f.p)), fade * (1 - f.p), cos, sin);
  drawRotatedLine(draw, halfW, -halfH, halfW, halfH, f.palette.highlight, Math.max(0.8, f.size * 0.035 * (1 - f.p)), fade * (1 - f.p), cos, sin);
  drawRotatedLine(draw, halfW, halfH, -halfW, halfH, f.palette.highlight, Math.max(0.8, f.size * 0.035 * (1 - f.p)), fade * (1 - f.p), cos, sin);
  drawRotatedLine(draw, -halfW, halfH, -halfW, -halfH, f.palette.highlight, Math.max(0.8, f.size * 0.035 * (1 - f.p)), fade * (1 - f.p), cos, sin);
  for (let i = 0; i < 8; i++) {
    const angle = f.rotation + (i * Math.PI * 2) / 8 + 0.12;
    const distance = spread * (0.55 + (i % 3) * 0.16);
    const cx = Math.cos(angle) * distance;
    const cy = Math.sin(angle) * distance;
    const tangent = f.size * (0.07 + (i % 3) * 0.025) * (1 - f.p * 0.25);
    const tx = -Math.sin(angle) * tangent;
    const ty = Math.cos(angle) * tangent;
    const bx = cx - Math.cos(angle) * f.size * 0.08;
    const by = cy - Math.sin(angle) * f.size * 0.08;
    draw.drawLine(bx, by, cx + tx, cy + ty, f.color, Math.max(1, f.size * 0.045), fade);
    draw.drawLine(cx + tx, cy + ty, cx - tx, cy - ty, f.palette.highlight, Math.max(0.8, f.size * 0.035), fade * 0.85);
    draw.drawLine(cx - tx, cy - ty, bx, by, f.palette.accent, Math.max(0.8, f.size * 0.035), fade * 0.75);
  }
}

/** Directional ricochet: a sharp contact flash followed by a reflected trajectory. */
export function drawPixelFxRicochet(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxRicochetBody, "combat");
}

function drawPixelFxRicochetBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const fade = f.alpha * (1 - f.p * 0.72);
  const contactFade = f.alpha * Math.max(0, 1 - f.p / 0.42);
  const travel = f.size * (0.36 + f.p * 1.08);
  const incomingAngle = f.rotation - 0.62;
  const outgoingAngle = f.rotation + 0.48;
  const inX = Math.cos(incomingAngle);
  const inY = Math.sin(incomingAngle);
  const outX = Math.cos(outgoingAngle);
  const outY = Math.sin(outgoingAngle);
  const tangent = outgoingAngle + Math.PI / 2;

  draw.drawLine(-inX * travel, -inY * travel, -inX * f.size * 0.12, -inY * f.size * 0.12, f.palette.accent, Math.max(1, f.size * 0.055), fade * 0.72);
  draw.drawLine(outX * f.size * 0.08, outY * f.size * 0.08, outX * travel, outY * travel, f.color, Math.max(1, f.size * 0.07), fade);
  draw.drawLine(
    outX * f.size * 0.12 + Math.cos(tangent) * f.size * 0.045,
    outY * f.size * 0.12 + Math.sin(tangent) * f.size * 0.045,
    outX * travel * 0.78 + Math.cos(tangent) * f.size * 0.045,
    outY * travel * 0.78 + Math.sin(tangent) * f.size * 0.045,
    f.palette.highlight,
    Math.max(0.8, f.size * 0.025),
    fade * 0.58
  );
  draw.drawArc(0, 0, f.size * (0.2 + f.p * 0.08), incomingAngle - 0.2, 0.86, f.palette.highlight, Math.max(1, f.size * 0.035), contactFade * 0.72);

  for (let i = 0; i < 5; i++) {
    const side = i - 2;
    const offset = side * f.size * 0.055;
    const startX = Math.cos(tangent) * offset;
    const startY = Math.sin(tangent) * offset;
    const sparkAngle = outgoingAngle + side * 0.16;
    const length = f.size * (0.16 + (i % 2) * 0.07) * (1 - f.p * 0.25);
    draw.drawLine(startX, startY, startX + Math.cos(sparkAngle) * length, startY + Math.sin(sparkAngle) * length, f.palette.highlight, Math.max(0.8, f.size * 0.026), contactFade * (0.9 - Math.abs(side) * 0.14));
  }
  drawHotCore(draw, 0, 0, f.size * (0.045 + contactFade * 0.055), f.palette, f.hotBlendMode, contactFade, contactFade * 0.4);
}

const CHARGE_CORE_RADIUS = createVFXTimelineSampler([
  { start: 0, end: 0.62, from: 0.105, to: 0.19, easing: "ease-in-out" },
  { start: 0.62, end: 1, from: 0.19, to: 0.31, easing: "ease-out" }
]);
const CHARGE_CORE_ALPHA = createVFXTimelineSampler([
  { start: 0, end: 0.18, from: 0.5, to: 1, easing: "ease-out" },
  { start: 0.18, end: 0.78, from: 1, to: 0.88, easing: "linear" },
  { start: 0.78, end: 1, from: 0.88, to: 0, easing: "ease-in" }
]);

/** Forward charge cue: a compressed core builds energy before a timed release. */
export function drawPixelFxCharge(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxChargeBody, "combat");
}

function drawPixelFxChargeBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const length = f.size * (0.7 + f.p * 1.15);
  const fade = f.alpha * (1 - f.p * 0.3);
  const coreAlpha = fade * CHARGE_CORE_ALPHA(f.p);
  const coreRadius = f.size * CHARGE_CORE_RADIUS(f.p);
  const cos = Math.cos(f.rotation);
  const sin = Math.sin(f.rotation);

  drawHotCore(draw, f.size * 0.12, 0, coreRadius, f.palette, f.hotBlendMode, coreAlpha, coreAlpha * 0.5);
  draw.drawArc(0, 0, f.size * (0.28 + f.p * 0.08), -Math.PI * 0.42, Math.PI * 0.84, f.palette.highlight, Math.max(1, f.size * 0.055), coreAlpha * 0.8);
  for (let i = 0; i < 5; i++) {
    const lane = (i - 2) * 0.19;
    const startX = -length * (0.12 + (i % 2) * 0.08);
    const endX = -length * (0.62 + (i % 3) * 0.12);
    drawRotatedLine(draw, startX, lane * f.size, endX, lane * f.size * (0.72 + f.p * 0.12), i === 2 ? f.palette.highlight : f.color, Math.max(0.8, f.size * (i === 2 ? 0.05 : 0.028)), fade * (0.9 - Math.abs(lane) * 0.5), cos, sin);
  }
  drawRotatedLine(draw, f.size * 0.2, -f.size * 0.2, f.size * (0.72 + f.p * 0.25), 0, f.palette.accent, Math.max(1, f.size * 0.06), fade, cos, sin);
  drawRotatedLine(draw, f.size * 0.2, f.size * 0.2, f.size * (0.72 + f.p * 0.25), 0, f.palette.accent, Math.max(1, f.size * 0.06), fade, cos, sin);
}

const SHIELD_PULSE_RADIUS = createVFXTimelineSampler([
  { start: 0, end: 0.14, from: 0.22, to: 0.38, easing: "ease-out" },
  { start: 0.14, end: 0.72, from: 0.38, to: 1.32, easing: "ease-out" },
  { start: 0.72, end: 1, from: 1.32, to: 1.52, easing: "ease-out" }
]);
const SHIELD_PULSE_ALPHA = createVFXTimelineSampler([
  { start: 0, end: 0.12, from: 0.55, to: 1, easing: "ease-out" },
  { start: 0.12, end: 0.72, from: 1, to: 0.72, easing: "linear" },
  { start: 0.72, end: 1, from: 0.72, to: 0, easing: "ease-in" }
]);
const SHIELD_ECHO_RADIUS = createVFXTimelineSampler([
  { start: 0, end: 0.32, from: 0.18, to: 0.18, easing: "linear" },
  { start: 0.32, end: 0.88, from: 0.18, to: 1.28, easing: "ease-out" }
]);
const SHIELD_ECHO_ALPHA = createVFXTimelineSampler([
  { start: 0, end: 0.32, from: 0, to: 0, easing: "linear" },
  { start: 0.32, end: 0.88, from: 0.62, to: 0, easing: "ease-in" }
]);

/** Defensive pulse: a staged expanding shell, delayed echo and separated shield arcs. */
export function drawPixelFxShieldPulse(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxShieldPulseBody, "combat");
}

function drawPixelFxShieldPulseBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const radius = f.size * SHIELD_PULSE_RADIUS(f.p);
  const fade = f.alpha * SHIELD_PULSE_ALPHA(f.p);
  const echoRadius = f.size * SHIELD_ECHO_RADIUS(f.p);
  const echoAlpha = f.alpha * SHIELD_ECHO_ALPHA(f.p);

  draw.strokeCircle(0, 0, radius, f.color, Math.max(1, f.size * 0.055 * (1 - f.p * 0.35)), fade);
  draw.strokeCircle(0, 0, radius * 0.72, f.palette.accent, Math.max(0.8, f.size * 0.025), fade * 0.52);
  if (echoAlpha > 0.01) {
    draw.strokeCircle(0, 0, echoRadius, f.palette.highlight, Math.max(0.8, f.size * 0.022), echoAlpha);
  }
  for (let i = 0; i < 4; i++) {
    const start = f.rotation + (i * Math.PI) / 2 + 0.18;
    draw.drawArc(0, 0, radius * 1.12, start, Math.PI * 0.28, f.palette.highlight, Math.max(1, f.size * 0.045), fade * 0.85);
    const x = Math.cos(start + Math.PI * 0.14) * radius;
    const y = Math.sin(start + Math.PI * 0.14) * radius;
    draw.drawLine(x * 0.82, y * 0.82, x * 1.08, y * 1.08, f.color, Math.max(0.8, f.size * 0.035), fade);
  }
}

const PARRY_CLASH_RADIUS = createVFXTimelineSampler([
  { start: 0, end: 0.2, from: 0.16, to: 0.48, easing: "ease-out" },
  { start: 0.2, end: 0.68, from: 0.48, to: 0.3, easing: "ease-in-out" },
  { start: 0.68, end: 1, from: 0.3, to: 0.76, easing: "ease-out" }
]);
const PARRY_FLASH_ALPHA = createVFXTimelineSampler([
  { start: 0, end: 0.12, from: 0.25, to: 1, easing: "ease-out" },
  { start: 0.12, end: 0.38, from: 1, to: 0.12, easing: "ease-in" },
  { start: 0.38, end: 0.58, from: 0.12, to: 0.72, easing: "ease-out" },
  { start: 0.58, end: 1, from: 0.72, to: 0, easing: "ease-in" }
]);
const PARRY_BURST_REACH = createVFXTimelineSampler([
  { start: 0, end: 0.18, from: 0.22, to: 0.22, easing: "linear" },
  { start: 0.18, end: 0.76, from: 0.22, to: 1.12, easing: "ease-out" },
  { start: 0.76, end: 1, from: 1.12, to: 0.72, easing: "ease-in" }
]);

/** Parry clash: opposing guard arcs snap together, flash, then release a directional counter-burst. */
export function drawPixelFxParry(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxParryBody, "combat");
}

function drawPixelFxParryBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const clashRadius = f.size * PARRY_CLASH_RADIUS(f.p);
  const flashAlpha = f.alpha * PARRY_FLASH_ALPHA(f.p);
  const burstReach = f.size * PARRY_BURST_REACH(f.p);
  const cos = Math.cos(f.rotation);
  const sin = Math.sin(f.rotation);
  const fade = f.alpha * (1 - f.p * 0.24);

  draw.drawArc(0, 0, clashRadius, f.rotation - Math.PI * 0.88, Math.PI * 0.58, f.color, strokeW(f.size, 0.075, 1), fade);
  draw.drawArc(0, 0, clashRadius, f.rotation + Math.PI * 0.3, Math.PI * 0.58, f.palette.highlight, Math.max(1, f.size * 0.075), fade * 0.82);
  draw.strokeCircle(0, 0, clashRadius * 0.52, f.palette.accent, Math.max(0.8, f.size * 0.025), flashAlpha * 0.72);
  drawHotCore(draw, 0, 0, f.size * (0.075 + PARRY_FLASH_ALPHA(f.p) * 0.09), f.palette, f.hotBlendMode, flashAlpha, flashAlpha * 0.45);
  for (let i = 0; i < 8; i++) {
    const jitter = (rand(f.entity, PIXEL_FX_RANDOM_STREAMS.parry.counterBurst + i) - 0.5) * 0.08;
    const angle = (i * Math.PI) / 4 + jitter;
    const inner = f.size * (0.12 + (i % 2) * 0.035);
    const outer = burstReach * (0.72 + (i % 3) * 0.12);
    drawRotatedLine(
      draw,
      Math.cos(angle) * inner,
      Math.sin(angle) * inner,
      Math.cos(angle) * outer,
      Math.sin(angle) * outer,
      i % 2 === 0 ? f.palette.highlight : f.color,
      strokeW(f.size, i % 2 === 0 ? 0.045 : 0.025, 0.8),
      fade * (0.82 - (i % 3) * 0.12),
      cos,
      sin
    );
  }
}

const PERFECT_BLOCK_RING = createVFXTimelineSampler([
  { start: 0, end: 0.16, from: 0.82, to: 0.34, easing: "ease-in" },
  { start: 0.16, end: 0.62, from: 0.34, to: 1.18, easing: "ease-out" },
  { start: 0.62, end: 1, from: 1.18, to: 1.42, easing: "ease-out" }
]);
const PERFECT_BLOCK_FLASH = createVFXTimelineSampler([
  { start: 0, end: 0.08, from: 0.12, to: 1, easing: "ease-out" },
  { start: 0.08, end: 0.34, from: 1, to: 0.08, easing: "ease-in" },
  { start: 0.34, end: 0.5, from: 0.08, to: 0.62, easing: "ease-out" },
  { start: 0.5, end: 1, from: 0.62, to: 0, easing: "ease-in" }
]);

/** Perfect Block: compressed guard shell, confirmation flash and expanding segmented pulse. */
export function drawPixelFxPerfectBlock(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxPerfectBlockBody, "combat");
}

function drawPixelFxPerfectBlockBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const radius = f.size * PERFECT_BLOCK_RING(f.p);
  const flash = f.alpha * PERFECT_BLOCK_FLASH(f.p);
  const fade = f.alpha * (1 - f.p * 0.38);
  const cos = Math.cos(f.rotation);
  const sin = Math.sin(f.rotation);

  draw.strokeCircle(0, 0, radius, f.palette.highlight, Math.max(1, f.size * (0.075 - f.p * 0.035)), flash);
  draw.drawArc(0, 0, radius * 0.78, f.rotation - Math.PI * 0.72, Math.PI * 0.52, f.color, Math.max(1, f.size * 0.055), fade);
  draw.drawArc(0, 0, radius * 0.78, f.rotation + Math.PI * 0.2, Math.PI * 0.52, f.color, Math.max(1, f.size * 0.055), fade * 0.82);
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3;
    const inner = radius * 0.38;
    const outer = radius * (1.02 + (i % 2) * 0.14);
    drawRotatedLine(draw, Math.cos(angle) * inner, Math.sin(angle) * inner, Math.cos(angle) * outer, Math.sin(angle) * outer, f.palette.accent, Math.max(0.8, f.size * 0.035), fade * (0.9 - (i % 3) * 0.12), cos, sin);
  }
  drawHotCore(draw, 0, 0, f.size * (0.06 + flash * 0.12), f.palette, f.hotBlendMode, flash, flash * 0.5);
}

const CRITICAL_CORE_RADIUS = createVFXTimelineSampler([
  { start: 0, end: 0.12, from: 0.08, to: 0.28, easing: "ease-in" },
  { start: 0.12, end: 0.3, from: 0.28, to: 0.12, easing: "ease-in" },
  { start: 0.3, end: 0.72, from: 0.12, to: 0.72, easing: "ease-out" },
  { start: 0.72, end: 1, from: 0.72, to: 1, easing: "ease-out" }
]);
const CRITICAL_FLASH = createVFXTimelineSampler([
  { start: 0, end: 0.1, from: 0.2, to: 1, easing: "ease-out" },
  { start: 0.1, end: 0.24, from: 1, to: 0.16, easing: "ease-in" },
  { start: 0.24, end: 0.38, from: 0.16, to: 0.78, easing: "ease-out" },
  { start: 0.38, end: 1, from: 0.78, to: 0, easing: "ease-in" }
]);
const CRITICAL_FRAGMENT_REACH = createVFXTimelineSampler([
  { start: 0, end: 0.28, from: 0.18, to: 0.3, easing: "ease-in" },
  { start: 0.28, end: 0.82, from: 0.3, to: 1.18, easing: "ease-out" },
  { start: 0.82, end: 1, from: 1.18, to: 1.28, easing: "ease-out" }
]);

/** Critical Hit: anticipation pre-ring, double-beat hot core, staggered fragments and embers. */
export function drawPixelFxCriticalHit(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxCriticalHitBody, "combat");
}

function drawPixelFxCriticalHitBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const core = f.size * CRITICAL_CORE_RADIUS(f.p);
  const flash = f.alpha * CRITICAL_FLASH(f.p);
  const fade = f.alpha * (1 - f.p * 0.3);

  drawAnticipationPreRing(draw, f.p, f.alpha, f.size, f.palette);
  drawHotCore(draw, 0, 0, core, f.palette, f.hotBlendMode, flash, flash * 0.55);
  draw.strokeCircle(0, 0, core * 1.32, f.palette.highlight, Math.max(0.8, f.size * 0.035), flash * 0.72);
  for (let i = 0; i < 10; i++) {
    const jitter = (rand(f.entity, PIXEL_FX_RANDOM_STREAMS.criticalHit.fragments + i) - 0.5) * 0.1;
    const angle = f.rotation + (i * Math.PI * 2) / 10 + jitter;
    const delay = (i % 4) * 0.045;
    const localProgress = Math.max(0, Math.min(1, (f.p - delay) / (1 - delay)));
    const fragmentReach = f.size * (0.18 + CRITICAL_FRAGMENT_REACH(localProgress) * (0.72 + (i % 3) * 0.12));
    const inner = core * (0.72 + (i % 2) * 0.18);
    const outer = Math.max(inner, fragmentReach);
    drawRotatedLine(
      draw,
      Math.cos(angle) * inner,
      Math.sin(angle) * inner,
      Math.cos(angle) * outer,
      Math.sin(angle) * outer,
      i % 3 === 0 ? f.palette.highlight : f.color,
      Math.max(0.8, f.size * (i % 3 === 0 ? 0.06 : 0.035)),
      fade * (0.92 - (i % 3) * 0.12),
      Math.cos(f.rotation),
      Math.sin(f.rotation)
    );
  }
  drawResidualEmbers(draw, f.entity, f.p, f.alpha, f.size, f.palette, f.hotBlendMode, 3, PIXEL_FX_RANDOM_STREAMS.criticalHit.embers);
}

const DEFLECTION_CURVE_REACH = createVFXTimelineSampler([
  { start: 0, end: 0.18, from: 0.28, to: 0.36, easing: "ease-out" },
  { start: 0.18, end: 0.7, from: 0.36, to: 1.12, easing: "ease-out" },
  { start: 0.7, end: 1, from: 1.12, to: 1.28, easing: "ease-out" }
]);
const DEFLECTION_CLASH_FLASH = createVFXTimelineSampler([
  { start: 0, end: 0.12, from: 0.9, to: 1, easing: "ease-out" },
  { start: 0.12, end: 0.36, from: 1, to: 0.08, easing: "ease-in" },
  { start: 0.36, end: 0.52, from: 0.08, to: 0.58, easing: "ease-out" },
  { start: 0.52, end: 1, from: 0.58, to: 0, easing: "ease-in" }
]);

/** Projectile Deflection: incoming bolt curves through a clash point and exits on a reflected arc. */
export function drawPixelFxProjectileDeflection(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxProjectileDeflectionBody, "combat");
}

function drawPixelFxProjectileDeflectionBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const reach = f.size * DEFLECTION_CURVE_REACH(f.p);
  const flash = f.alpha * DEFLECTION_CLASH_FLASH(f.p);
  const cos = Math.cos(f.rotation);
  const sin = Math.sin(f.rotation);
  const fade = f.alpha * (1 - f.p * 0.26);
  const pointX = -reach * 0.08;
  const pointY = -reach * 0.04;
  const startX = -reach * 0.92;
  const startY = reach * 0.34;
  const endX = reach * 0.86;
  const endY = -reach * 0.62;
  const controlX = reach * 0.62;
  const controlY = reach * 0.48;
  let previousX = startX;
  let previousY = startY;

  for (let i = 1; i <= 8; i++) {
    const t = i / 8;
    const inverse = 1 - t;
    const x = inverse * inverse * startX + 2 * inverse * t * controlX + t * t * endX;
    const y = inverse * inverse * startY + 2 * inverse * t * controlY + t * t * endY;
    drawRotatedLine(draw, previousX, previousY, x, y, t > 0.5 ? f.palette.highlight : f.color, Math.max(1, f.size * (0.055 - t * 0.003)), fade * (1 - t * 0.42), cos, sin);
    previousX = x;
    previousY = y;
  }
  drawHotCore(draw, pointX, pointY, f.size * (0.055 + flash * 0.075), f.palette, f.hotBlendMode, flash, flash * 0.45);
  draw.strokeCircle(pointX, pointY, f.size * (0.12 + f.p * 0.18), f.palette.accent, Math.max(0.8, f.size * 0.025), flash * 0.72);
  for (let i = 0; i < 5; i++) {
    const angle = f.rotation + (i * Math.PI * 2) / 5;
    const inner = f.size * 0.1;
    const outer = f.size * (0.22 + f.p * 0.42 + (i % 2) * 0.1);
    drawRotatedLine(draw, Math.cos(angle) * inner, Math.sin(angle) * inner, Math.cos(angle) * outer, Math.sin(angle) * outer, f.palette.highlight, Math.max(0.8, f.size * 0.03), fade * 0.72, 1, 0);
  }
}

/** Guard Break: a collapsing guard sigil fractures into six staggered radial cracks. */
export function drawPixelFxGuardBreak(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxGuardBreakBody, "combat");
}

function drawPixelFxGuardBreakBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const breakProgress = Math.max(0, Math.min(1, (f.p - 0.06) / 0.82));
  const radius = f.size * (0.34 + breakProgress * 0.52);
  const flash = f.alpha * Math.max(0, 1 - f.p / 0.3);
  const fade = f.alpha * (1 - f.p * 0.46);
  const cos = Math.cos(f.rotation);
  const sin = Math.sin(f.rotation);

  for (let i = 0; i < GUARD_BREAK_SHIELD_POINTS.length; i++) {
    const next = (i + 1) % GUARD_BREAK_SHIELD_POINTS.length;
    if (i === 2 || i === 5) continue;
    drawRotatedLine(
      draw,
      GUARD_BREAK_SHIELD_POINTS[i][0] * f.size, GUARD_BREAK_SHIELD_POINTS[i][1] * f.size,
      GUARD_BREAK_SHIELD_POINTS[next][0] * f.size, GUARD_BREAK_SHIELD_POINTS[next][1] * f.size,
      f.color, Math.max(1, f.size * 0.052), fade * (1 - breakProgress * 0.38), cos, sin
    );
  }
  draw.drawArc(0, 0, radius * 0.78, f.rotation - Math.PI * 0.82, Math.PI * 0.58, f.palette.accent, Math.max(1, f.size * 0.04), fade * 0.62);

  for (let i = 0; i < 6; i++) {
    const delay = i * 0.045;
    const local = Math.max(0, Math.min(1, (breakProgress - delay) / (1 - delay)));
    const angle = f.rotation + (i * Math.PI) / 3 - Math.PI / 2;
    const inner = radius * 0.08;
    const reach = radius * (0.28 + local * (0.72 + (i % 2) * 0.12));
    const kink = angle + (i % 2 === 0 ? 0.19 : -0.17);
    const x1 = Math.cos(angle) * inner;
    const y1 = Math.sin(angle) * inner;
    const x2 = Math.cos(kink) * reach * 0.62;
    const y2 = Math.sin(kink) * reach * 0.62;
    const x3 = Math.cos(angle) * reach;
    const y3 = Math.sin(angle) * reach;
    if (local > 0.01) {
      drawRotatedLine(draw, x1, y1, x2, y2, f.palette.highlight, Math.max(0.9, f.size * 0.038), fade * local, cos, sin);
      drawRotatedLine(draw, x2, y2, x3, y3, f.palette.core, Math.max(0.8, f.size * 0.026), fade * local * 0.82, cos, sin);
    }
  }
  drawHotCore(draw, 0, 0, f.size * (0.045 + flash * 0.085), f.palette, f.hotBlendMode, flash, flash * 0.45);
}

const ARMOR_BREAK_REACH = createVFXTimelineSampler([
  { start: 0, end: 0.18, from: 0.12, to: 0.34, easing: "ease-in" },
  { start: 0.18, end: 0.78, from: 0.34, to: 1.18, easing: "ease-out" },
  { start: 0.78, end: 1, from: 1.18, to: 1.28, easing: "ease-out" }
]);
const ARMOR_BREAK_FLASH = createVFXTimelineSampler([
  { start: 0, end: 0.08, from: 0.1, to: 1, easing: "ease-out" },
  { start: 0.08, end: 0.3, from: 1, to: 0.08, easing: "ease-in" },
  { start: 0.3, end: 1, from: 0.08, to: 0, easing: "ease-in" }
]);

/** Armor Break: six angular plates peel away from a fractured central shell. */
export function drawPixelFxArmorBreak(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxArmorBreakBody, "combat");
}

function drawPixelFxArmorBreakBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const reach = f.size * ARMOR_BREAK_REACH(f.p);
  const flash = f.alpha * ARMOR_BREAK_FLASH(f.p);
  const fade = f.alpha * (1 - f.p * 0.48);
  const cos = Math.cos(f.rotation);
  const sin = Math.sin(f.rotation);
  const shellRadius = f.size * (0.22 + (1 - f.p) * 0.08);

  draw.strokeCircle(0, 0, shellRadius, f.palette.highlight, Math.max(0.8, f.size * 0.035), flash * 0.72);
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI * 2) / 6;
    const delay = (i % 3) * 0.045;
    const fragmentProgress = Math.max(0, Math.min(1, (f.p - delay) / (1 - delay)));
    const distance = reach * (0.22 + fragmentProgress * (0.62 + (i % 2) * 0.1));
    const half = f.size * (0.07 + (i % 3) * 0.016) * (1 - fragmentProgress * 0.14);
    const cx = Math.cos(angle) * distance;
    const cy = Math.sin(angle) * distance;
    const tx = -Math.sin(angle) * half;
    const ty = Math.cos(angle) * half;
    const tipX = cx + Math.cos(angle) * half * 1.65;
    const tipY = cy + Math.sin(angle) * half * 1.65;
    const backX = cx - Math.cos(angle) * half * 0.72;
    const backY = cy - Math.sin(angle) * half * 0.72;
    drawRotatedLine(draw, backX - tx, backY - ty, tipX, tipY, f.color, Math.max(1, f.size * 0.045), fade * fragmentProgress, cos, sin);
    drawRotatedLine(draw, tipX, tipY, backX + tx, backY + ty, f.palette.highlight, Math.max(1, f.size * 0.04), fade * fragmentProgress, cos, sin);
    drawRotatedLine(draw, backX + tx, backY + ty, backX - tx, backY - ty, f.palette.accent, Math.max(0.8, f.size * 0.03), fade * fragmentProgress * 0.78, cos, sin);
    drawRotatedLine(draw, backX - tx, backY - ty, cx, cy, f.color, Math.max(0.8, f.size * 0.022), fade * fragmentProgress * 0.62, cos, sin);
    draw.fillCircle(cx * cos - cy * sin, cx * sin + cy * cos, f.size * 0.018, f.palette.core, fade * fragmentProgress);
  }
  draw.drawArc(0, 0, f.size * (0.16 + f.p * 0.24), f.rotation + Math.PI * 0.12, Math.PI * 0.76, f.palette.highlight, Math.max(1, f.size * 0.045), flash);
}

const FINISHER_CORE = createVFXTimelineSampler([
  { start: 0, end: 0.22, from: 0.08, to: 0.28, easing: "ease-in" },
  { start: 0.22, end: 0.38, from: 0.28, to: 0.1, easing: "ease-in" },
  { start: 0.38, end: 0.68, from: 0.1, to: 0.82, easing: "ease-out" },
  { start: 0.68, end: 1, from: 0.82, to: 1.12, easing: "ease-out" }
]);
const FINISHER_ARC = createVFXTimelineSampler([
  { start: 0, end: 0.34, from: 0.12, to: 0.32, easing: "ease-in" },
  { start: 0.34, end: 0.62, from: 0.32, to: 1, easing: "ease-out" },
  { start: 0.62, end: 1, from: 1, to: 1.22, easing: "ease-out" }
]);
const FINISHER_FLASH = createVFXTimelineSampler([
  { start: 0, end: 0.34, from: 0, to: 0.12, easing: "linear" },
  { start: 0.34, end: 0.46, from: 0.12, to: 1, easing: "ease-out" },
  { start: 0.46, end: 0.72, from: 1, to: 0.22, easing: "ease-in" },
  { start: 0.72, end: 1, from: 0.22, to: 0, easing: "ease-in" }
]);

/** Combo Finisher: compact anticipation, decisive slash and an expanding terminal shock ring. */
export function drawPixelFxComboFinisher(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxComboFinisherBody, "combat");
}

function drawPixelFxComboFinisherBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const core = f.size * FINISHER_CORE(f.p);
  const reach = f.size * FINISHER_ARC(f.p);
  const flash = f.alpha * FINISHER_FLASH(f.p);
  const fade = f.alpha * (1 - f.p * 0.38);
  const cos = Math.cos(f.rotation);
  const sin = Math.sin(f.rotation);

  draw.strokeCircle(0, 0, f.size * (0.18 + f.p * 0.92), f.palette.accent, Math.max(1, f.size * (0.055 - f.p * 0.02)), flash * 0.62);
  drawHotCore(draw, 0, 0, core * 0.22, f.palette, f.hotBlendMode, flash, flash * 0.55);
  drawLayeredArc(draw, 0, 0, reach, f.rotation - Math.PI * 0.62, Math.PI * 1.24, f.palette, f.hotBlendMode, Math.max(1.2, f.size * 0.095 * (1 - f.p * 0.32)), fade);
  draw.drawArc(0, 0, reach * 0.78, f.rotation - Math.PI * 0.48, Math.PI * 0.96, f.palette.accent, Math.max(0.8, f.size * 0.032), fade * 0.58);
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI * 2) / 8;
    const inner = core * (0.48 + (i % 2) * 0.12);
    const outer = reach * (0.92 + (i % 3) * 0.09);
    drawRotatedLine(draw, Math.cos(angle) * inner, Math.sin(angle) * inner, Math.cos(angle) * outer, Math.sin(angle) * outer, i % 2 === 0 ? f.palette.highlight : f.color, Math.max(0.8, f.size * (i % 2 === 0 ? 0.045 : 0.026)), fade * (0.88 - (i % 3) * 0.12), cos, sin);
  }
}

/** Target warning: pulsing lock-on brackets and a central sight line. */
export function drawPixelFxTargetWarning(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxTargetWarningBody, "combat");
}

function drawPixelFxTargetWarningBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const radius = f.size * (0.48 + f.p * 0.2);
  const bracket = f.size * (0.2 + f.p * 0.04);
  const fade = f.alpha * (0.72 + 0.28 * Math.sin(f.p * Math.PI * 4));
  const cos = Math.cos(f.rotation);
  const sin = Math.sin(f.rotation);

  draw.strokeCircle(0, 0, radius, f.palette.accent, Math.max(0.8, f.size * 0.025), fade * 0.45);
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const cx = Math.cos(angle) * radius;
    const cy = Math.sin(angle) * radius;
    const tx = -Math.sin(angle);
    const ty = Math.cos(angle);
    drawRotatedLine(draw, cx - tx * bracket, cy - ty * bracket, cx + tx * bracket, cy + ty * bracket, f.color, Math.max(1, f.size * 0.045), fade, cos, sin);
    drawRotatedLine(draw, cx + tx * bracket, cy + ty * bracket, cx + tx * bracket * 0.45, cy + ty * bracket * 0.45, f.palette.highlight, Math.max(1, f.size * 0.045), fade, cos, sin);
  }
  draw.drawLine(-f.size * 0.18, 0, f.size * 0.18, 0, f.palette.highlight, Math.max(0.8, f.size * 0.03), fade * 0.8);
  draw.drawLine(0, -f.size * 0.18, 0, f.size * 0.18, f.palette.highlight, Math.max(0.8, f.size * 0.03), fade * 0.8);
}

/** Hitstun: a tight impact core with short, jitter-like radial ticks. */
export function drawPixelFxHitstun(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxHitstunBody, "combat");
}

function drawPixelFxHitstunBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const pulse = 0.72 + 0.28 * Math.sin(f.p * Math.PI * 5);
  const orbitRadius = f.size * (0.3 + f.p * 0.12);
  const orbitFade = f.alpha * (1 - f.p * 0.62);
  const cueFade = f.alpha * Math.max(0, 1 - f.p * 0.48);

  drawHotCore(draw, 0, 0, f.size * 0.07 * pulse, f.palette, f.hotBlendMode, cueFade, cueFade * 0.45);
  for (let i = 0; i < 3; i++) {
    const angle = f.rotation + i * ((Math.PI * 2) / 3) - f.p * 0.16;
    draw.drawArc(
      Math.cos(angle) * orbitRadius * 0.24,
      Math.sin(angle) * orbitRadius * 0.24,
      orbitRadius,
      angle + 0.16,
      Math.PI * (0.22 + (i % 2) * 0.05),
      f.color,
      Math.max(1, f.size * 0.045),
      orbitFade * (0.9 - i * 0.12)
    );
    const inner = orbitRadius * 1.05;
    const outer = orbitRadius * (1.28 + (i % 2) * 0.12);
    draw.drawLine(
      Math.cos(angle) * inner, Math.sin(angle) * inner,
      Math.cos(angle + 0.035) * outer, Math.sin(angle + 0.035) * outer,
      f.palette.highlight, Math.max(1, f.size * 0.035), cueFade * (0.82 - i * 0.12)
    );
  }
  draw.strokeCircle(0, 0, f.size * (0.12 + f.p * 0.045), f.palette.accent, Math.max(0.8, f.size * 0.018), orbitFade * 0.42);
}

/** Stagger: a broken stability ring whose separated plates shear outward over time. */
export function drawPixelFxStagger(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxStaggerBody, "combat");
}

function drawPixelFxStaggerBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const shear = f.size * (0.1 + f.p * 0.34);
  const radius = f.size * (0.42 + f.p * 0.22);
  const fade = f.alpha * (1 - f.p * 0.58);
  const wobble = Math.sin(f.p * Math.PI * 3) * f.size * 0.055;

  draw.drawArc(0, 0, radius, f.rotation - 0.16, Math.PI * 0.34, f.color, Math.max(1, f.size * 0.06), fade);
  draw.drawArc(0, 0, radius * 0.94, f.rotation + Math.PI * 0.68, Math.PI * 0.27, f.palette.highlight, Math.max(1, f.size * 0.052), fade * 0.78);
  draw.drawArc(0, 0, radius * 0.86, f.rotation + Math.PI * 1.55, Math.PI * 0.22, f.palette.accent, Math.max(1, f.size * 0.045), fade * 0.62);

  draw.drawLine(-f.size * 0.28, f.size * 0.12, f.size * 0.24 + wobble, -f.size * 0.16, f.color, Math.max(1, f.size * 0.055), fade);
  draw.drawLine(f.size * 0.24 + wobble, -f.size * 0.16, f.size * 0.24 + wobble + shear * 0.42, -f.size * 0.16 - shear * 0.22, f.palette.highlight, Math.max(1, f.size * 0.035), fade * 0.9);
  draw.drawLine(-f.size * 0.12, f.size * 0.24, -f.size * 0.12 - shear * 0.48, f.size * 0.24 + shear * 0.16, f.palette.accent, Math.max(1, f.size * 0.03), fade * 0.72);
  draw.strokeCircle(wobble * 0.7, -f.size * 0.045, f.size * (0.12 + f.p * 0.045), f.palette.highlight, Math.max(0.8, f.size * 0.022), fade * 0.42);
}
