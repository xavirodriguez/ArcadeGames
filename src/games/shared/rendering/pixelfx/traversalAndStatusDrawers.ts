import type { CoreComponentRegistry, World } from "@arcadekernel/core";
import type { IDrawAdapter } from "../DrawAdapter";
import { drawRotatedLine, withEffect, type PixelFxFrame } from "./PixelFxContext";
import { drawHotCore, drawLayeredArc } from "./PixelFxHelpers";

const ELECTRIC_BOLT_POINTS = [
  [-0.42, -0.34], [-0.08, -0.08], [-0.22, 0.12], [0.16, 0.06], [0.04, 0.38]
] as const;

/** Ground-contact dust: low, expanding puffs and short horizontal streaks. */
export function drawPixelFxDust(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxDustBody, "traversal");
}

function drawPixelFxDustBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const spread = f.size * (0.3 + f.p * 1.15);
  const fade = f.alpha * (1 - f.p * 0.35);

  draw.drawArc(0, f.size * 0.08, spread * 0.58, Math.PI * 1.05, Math.PI * 0.9, f.palette.accent, Math.max(1, f.size * 0.045 * (1 - f.p)), fade * 0.65);
  for (let i = 0; i < 7; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const lane = Math.floor(i / 2);
    const x = side * spread * (0.28 + lane * 0.17);
    const y = f.size * (0.08 + (i % 3) * 0.035) - f.p * f.size * (0.12 + (i % 2) * 0.06);
    const radius = f.size * (0.055 + (i % 3) * 0.018) * (1 - f.p * 0.55);
    draw.fillCircle(x, y, radius, i % 2 === 0 ? f.color : f.palette.highlight, fade * (0.8 - (i % 3) * 0.12));
    draw.drawLine(x - radius * 1.8, y + radius * 0.35, x + radius * 1.2, y + radius * 0.35, f.palette.accent, Math.max(0.7, radius * 0.35), fade * 0.45);
  }
}

/** Pickup sparkle: compact halo, diamond facets and four-point glints. */
export function drawPixelFxPickup(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxPickupBody, "interaction");
}

function drawPixelFxPickupBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const radius = f.size * (0.22 + f.p * 0.95);
  const diamond = f.size * (0.18 + (1 - f.p) * 0.22);
  const fade = f.alpha * (1 - f.p * 0.2);

  drawHotCore(draw, 0, 0, diamond * 0.35, f.palette, f.hotBlendMode, fade * 0.9, fade * 0.45);
  draw.strokeCircle(0, 0, radius, f.palette.accent, Math.max(0.8, f.size * 0.035 * (1 - f.p * 0.6)), fade * 0.65);
  draw.drawLine(0, -diamond, diamond * 0.62, 0, f.color, Math.max(1, f.size * 0.055), fade);
  draw.drawLine(diamond * 0.62, 0, 0, diamond, f.palette.highlight, Math.max(1, f.size * 0.055), fade);
  draw.drawLine(0, diamond, -diamond * 0.62, 0, f.color, Math.max(1, f.size * 0.055), fade);
  draw.drawLine(-diamond * 0.62, 0, 0, -diamond, f.palette.highlight, Math.max(1, f.size * 0.055), fade);
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const inner = radius * 0.82;
    const outer = radius * (1.08 + (i % 2) * 0.18);
    draw.drawLine(Math.cos(angle) * inner, Math.sin(angle) * inner, Math.cos(angle) * outer, Math.sin(angle) * outer, f.palette.highlight, Math.max(0.8, f.size * 0.035), fade * 0.8);
  }
}

/** Flap gust: layered air crescents and feather-like slipstream strokes. */
export function drawPixelFxFlapGust(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxFlapGustBody, "traversal");
}

function drawPixelFxFlapGustBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const reach = f.size * (0.35 + f.p * 0.9);
  const fade = f.alpha * (1 - f.p * 0.4);
  const cos = Math.cos(f.rotation);
  const sin = Math.sin(f.rotation);
  const arc1X = -f.size * 0.12 * cos;
  const arc1Y = -f.size * 0.12 * sin;
  const arc2X = -f.size * 0.2 * cos - f.size * 0.12 * sin;
  const arc2Y = -f.size * 0.2 * sin + f.size * 0.12 * cos;

  draw.drawArc(arc1X, arc1Y, reach * 0.7, f.rotation + Math.PI * 0.72, Math.PI * 0.78, f.color, Math.max(1, f.size * 0.055 * (1 - f.p * 0.4)), fade);
  draw.drawArc(arc2X, arc2Y, reach * 0.48, f.rotation + Math.PI * 0.82, Math.PI * 0.55, f.palette.highlight, Math.max(0.8, f.size * 0.03), fade * 0.55);
  for (let i = 0; i < 4; i++) {
    const y = (i - 1.5) * f.size * 0.13;
    drawRotatedLine(draw, -f.size * (0.18 + (i % 2) * 0.08), y, -reach * (0.75 + (i % 3) * 0.12), y + f.size * (0.08 + f.p * 0.05), i % 2 === 0 ? f.palette.highlight : f.palette.accent, Math.max(0.8, f.size * 0.028), fade * (0.9 - i * 0.12), cos, sin);
  }
}

/** Frog hop: compact take-off crescent and separated ground-contact streaks. */
export function drawPixelFxHop(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxHopBody, "traversal");
}

function drawPixelFxHopBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const spread = f.size * (0.25 + f.p * 0.8);
  const fade = f.alpha * (1 - f.p * 0.35);
  const cos = Math.cos(f.rotation);
  const sin = Math.sin(f.rotation);
  const arcX = -f.size * 0.12 * sin;
  const arcY = f.size * 0.12 * cos;

  draw.drawArc(arcX, arcY, spread, f.rotation + Math.PI * 1.08, Math.PI * 0.84, f.color, Math.max(1, f.size * 0.06 * (1 - f.p * 0.5)), fade);
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * f.size * 0.16;
    const y = f.size * (0.16 + (i % 2) * 0.08) + f.p * f.size * 0.12;
    drawRotatedLine(draw, x, y, x + (i - 2) * f.size * 0.08, y + f.size * (0.04 + f.p * 0.08), i === 2 ? f.palette.highlight : f.palette.accent, Math.max(0.8, f.size * 0.03), fade * (1 - Math.abs(i - 2) * 0.12), cos, sin);
  }
}

/** Phase dash: offset afterimages and long directional speed lines. */
export function drawPixelFxPhaseDash(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxPhaseDashBody, "traversal");
}

function drawPixelFxPhaseDashBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const length = f.size * (0.65 + f.p * 1.35);
  const fade = f.alpha * (1 - f.p * 0.55);
  const cos = Math.cos(f.rotation);
  const sin = Math.sin(f.rotation);

  for (let i = 0; i < 3; i++) {
    const offset = (i + 1) * f.size * (0.12 + f.p * 0.035);
    const x = -length * (0.22 + i * 0.18);
    const y = (i - 1) * f.size * 0.1;
    const halfW = f.size * 0.12;
    const halfH = f.size * 0.2;
    const boxColor = i === 0 ? f.palette.highlight : f.palette.accent;
    drawRotatedLine(draw, x - halfW, y - halfH, x + halfW, y - halfH, boxColor, Math.max(0.8, f.size * 0.025), fade * (0.72 - i * 0.16), cos, sin);
    drawRotatedLine(draw, x + halfW, y - halfH, x + halfW, y + halfH, boxColor, Math.max(0.8, f.size * 0.025), fade * (0.72 - i * 0.16), cos, sin);
    drawRotatedLine(draw, x + halfW, y + halfH, x - halfW, y + halfH, boxColor, Math.max(0.8, f.size * 0.025), fade * (0.72 - i * 0.16), cos, sin);
    drawRotatedLine(draw, x - halfW, y + halfH, x - halfW, y - halfH, boxColor, Math.max(0.8, f.size * 0.025), fade * (0.72 - i * 0.16), cos, sin);
    drawRotatedLine(draw, x, y - f.size * 0.28, x - offset - length * 0.35, y - f.size * 0.28, f.color, Math.max(0.8, f.size * 0.035), fade * (0.85 - i * 0.18), cos, sin);
    drawRotatedLine(draw, x, y + f.size * 0.28, x - offset - length * 0.35, y + f.size * 0.28, f.color, Math.max(0.8, f.size * 0.035), fade * (0.85 - i * 0.18), cos, sin);
  }
  drawLayeredArc(draw, -length * 0.2 * cos, -length * 0.2 * sin, f.size * (0.28 + f.p * 0.08), f.rotation - Math.PI * 0.42, Math.PI * 0.84, f.palette, f.hotBlendMode, Math.max(0.8, f.size * 0.03), fade * 0.65);
}

/** Teleport transition: a collapsing origin ring and an expanding destination gate. */
export function drawPixelFxTeleport(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxTeleportBody, "traversal");
}

function drawPixelFxTeleportBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const envelope = Math.sin(Math.PI * f.p);
  const originRadius = f.size * (0.72 * (1 - f.p) + 0.08);
  const destinationRadius = f.size * (0.08 + 0.72 * f.p);
  const cos = Math.cos(f.rotation);
  const sin = Math.sin(f.rotation);

  draw.strokeCircle(0, 0, originRadius, f.palette.accent, Math.max(1, f.size * 0.055), f.alpha * (1 - f.p));
  draw.strokeCircle(0, 0, destinationRadius, f.palette.highlight, Math.max(1, f.size * 0.045), f.alpha * f.p);
  drawLayeredArc(draw, 0, 0, f.size * (0.42 + envelope * 0.16), f.rotation - Math.PI * 0.72, Math.PI * 1.44, f.palette, f.hotBlendMode, Math.max(1, f.size * 0.035), f.alpha * envelope);
  for (let i = 0; i < 8; i++) {
    const angle = f.rotation + (i * Math.PI) / 4;
    const inner = f.size * (0.18 + f.p * 0.2);
    const outer = f.size * (0.48 + (1 - f.p) * 0.35);
    drawRotatedLine(draw, Math.cos(angle) * inner, Math.sin(angle) * inner, Math.cos(angle) * outer, Math.sin(angle) * outer, i % 2 === 0 ? f.color : f.palette.highlight, Math.max(0.8, f.size * 0.025), f.alpha * envelope, cos, sin);
  }
}

/** Surface skid: low ground-contact scrape, lateral dust and deterministic speed streaks. */
export function drawPixelFxSurfaceSkid(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxSurfaceSkidBody, "traversal");
}

function drawPixelFxSurfaceSkidBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const spread = f.size * (0.38 + f.p * 0.92);
  const fade = f.alpha * (1 - f.p * 0.42);
  const cos = Math.cos(f.rotation);
  const sin = Math.sin(f.rotation);

  draw.drawArc(0, f.size * 0.18, spread * 0.7, Math.PI * 1.08, Math.PI * 0.84, f.palette.accent, Math.max(1, f.size * 0.055 * (1 - f.p * 0.4)), fade);
  for (let i = 0; i < 7; i++) {
    const lane = i - 3;
    const x = lane * spread * 0.22;
    const y = f.size * (0.16 + (i % 3) * 0.045) - f.p * f.size * (0.08 + (i % 2) * 0.05);
    const radius = f.size * (0.045 + (i % 3) * 0.018) * (1 - f.p * 0.45);
    draw.fillCircle(x, y, radius, i % 2 === 0 ? f.color : f.palette.highlight, fade * (0.72 - (i % 3) * 0.12));
    drawRotatedLine(draw, x - radius * 2.4, y, x + radius * 1.5, y, f.palette.accent, Math.max(0.7, f.size * 0.022), fade * 0.55, cos, sin);
  }
  for (let i = 0; i < 4; i++) {
    const y = f.size * (0.04 + i * 0.075);
    drawRotatedLine(draw, -spread * (0.45 + i * 0.08), y, spread * (0.2 + i * 0.05), y, f.palette.highlight, Math.max(0.8, f.size * 0.03), fade * (0.5 - i * 0.07), cos, sin);
  }
}

/** Mechanical motion: deterministic gear housing, teeth, spokes and a rotating inner hub. */
export function drawPixelFxMechanicalMotion(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxMechanicalMotionBody, "traversal");
}

function drawPixelFxMechanicalMotionBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const spin = f.rotation + f.p * Math.PI * 0.55;
  const outer = f.size * (0.56 + f.p * 0.08);
  const inner = outer * 0.68;
  const fade = f.alpha * (0.82 + 0.18 * Math.sin(f.p * Math.PI * 2));

  draw.strokeCircle(0, 0, outer, f.color, Math.max(1, f.size * 0.055), fade);
  draw.strokeCircle(0, 0, inner, f.palette.accent, Math.max(1, f.size * 0.035), fade * 0.78);
  for (let i = 0; i < 8; i++) {
    const angle = spin + (i * Math.PI) / 4;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    draw.drawLine(cos * inner * 0.42, sin * inner * 0.42, cos * outer * 0.9, sin * outer * 0.9, f.palette.highlight, Math.max(1, f.size * 0.045), fade);
    const toothStart = outer * 0.86;
    const toothEnd = outer * 1.08;
    draw.drawLine(cos * toothStart, sin * toothStart, cos * toothEnd, sin * toothEnd, f.color, Math.max(1, f.size * 0.065), fade);
  }
  draw.strokeCircle(0, 0, f.size * (0.18 + f.p * 0.06), f.palette.highlight, Math.max(1, f.size * 0.06), fade);
  drawHotCore(draw, 0, 0, f.size * 0.07, f.palette, f.hotBlendMode, fade * 0.9, fade * 0.4);
}

/** Healing: an upward renewal pulse with a clear plus-sign core and ascending motes. */
export function drawPixelFxHeal(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxHealBody, "interaction");
}

function drawPixelFxHealBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const rise = f.size * (0.12 + f.p * 0.72);
  const fade = f.alpha * (1 - f.p * 0.62);
  const pulse = 0.88 + Math.sin(f.p * Math.PI * 4) * 0.12;

  draw.drawArc(0, 0, f.size * (0.28 + f.p * 0.2), f.rotation + 0.25, Math.PI * 1.5, f.palette.accent, Math.max(1, f.size * 0.035), fade * 0.62);
  if (f.hotBlendMode !== "source-over") draw.setBlendMode(f.hotBlendMode);
  draw.drawLine(-f.size * 0.19, 0, f.size * 0.19, 0, f.palette.core, Math.max(1.5, f.size * 0.075), f.alpha * pulse);
  draw.drawLine(0, -f.size * 0.19, 0, f.size * 0.19, f.palette.core, Math.max(1.5, f.size * 0.075), f.alpha * pulse);
  if (f.hotBlendMode !== "source-over") draw.setBlendMode("source-over");
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * f.size * 0.18;
    const y = -rise * (0.5 + (i % 2) * 0.16);
    draw.fillCircle(x, y, f.size * (0.025 + (i % 2) * 0.009), i % 2 === 0 ? f.color : f.palette.highlight, fade * (0.85 - i * 0.1));
    draw.drawLine(x, y + f.size * 0.07, x, y + f.size * 0.13, f.palette.accent, Math.max(0.8, f.size * 0.018), fade * 0.55);
  }
}

/** Poison: a low, bubbling cloud with hanging toxic droplets. */
export function drawPixelFxPoison(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxPoisonBody, "combat");
}

function drawPixelFxPoisonBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const spread = f.size * (0.24 + f.p * 0.42);
  const fade = f.alpha * (1 - f.p * 0.58);

  draw.drawArc(0, f.size * 0.12, spread, f.rotation + Math.PI * 0.08, Math.PI * 0.84, f.palette.accent, Math.max(1, f.size * 0.055), fade);
  for (let i = 0; i < 5; i++) {
    const side = i - 2;
    const x = side * f.size * 0.17 + Math.sin(f.p * Math.PI * 2 + i) * f.size * 0.035;
    const y = f.size * (0.12 + (i % 2) * 0.07) + f.p * f.size * (0.18 + (i % 3) * 0.035);
    const r = f.size * (0.035 + (i % 3) * 0.012) * (1 - f.p * 0.12);
    draw.drawLine(x, y - r * 1.9, x, y - r * 0.65, f.palette.accent, Math.max(1, f.size * 0.025), fade * 0.7);
    draw.fillCircle(x, y, r, i % 2 === 0 ? f.color : f.palette.highlight, fade * (0.9 - Math.abs(side) * 0.12));
    if (i % 2 === 0) draw.strokeCircle(x + f.size * 0.08, y - f.size * 0.16, r * 0.72, f.palette.highlight, Math.max(0.8, f.size * 0.018), fade * 0.48);
  }
}

/** Burn: three rising flame tongues with a hot, compressed base. */
export function drawPixelFxBurn(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxBurnBody, "combat");
}

function drawPixelFxBurnBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const height = f.size * (0.48 + f.p * 0.38);
  const fade = f.alpha * (1 - f.p * 0.52);

  draw.drawArc(0, f.size * 0.16, f.size * (0.38 + f.p * 0.08), Math.PI * 0.08, Math.PI * 0.84, f.palette.accent, Math.max(1, f.size * 0.055), fade * 0.72);
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * f.size * 0.2;
    const sway = Math.sin(f.p * Math.PI * 2 + i * 1.4) * f.size * 0.055;
    const tipY = -height * (0.72 + (i === 1 ? 0.2 : 0));
    draw.drawLine(x - f.size * 0.07, f.size * 0.12, x + sway, tipY, i === 1 ? f.palette.highlight : f.color, Math.max(1, f.size * (0.075 - i * 0.012)), fade);
    draw.drawLine(x + sway, tipY, x + f.size * 0.07, f.size * 0.1, f.palette.accent, Math.max(1, f.size * 0.045), fade * 0.82);
  }
  drawHotCore(draw, 0, f.size * 0.12, f.size * (0.09 * (1 - f.p * 0.25)), f.palette, f.hotBlendMode, fade, fade * 0.5);
  draw.drawArc(0, 0, f.size * 0.56, f.rotation - 0.5, 0.34, f.palette.highlight, Math.max(0.8, f.size * 0.022), fade * 0.5);
}

/** Frost: a six-armed snow crystal with secondary branching facets. */
export function drawPixelFxFrost(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxFrostBody, "combat");
}

function drawPixelFxFrostBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const radius = f.size * (0.22 + f.p * 0.56);
  const fade = f.alpha * (1 - f.p * 0.45);
  const spin = f.rotation + f.p * 0.35;

  draw.strokeCircle(0, 0, radius * 0.42, f.palette.highlight, Math.max(0.8, f.size * 0.025), fade * 0.72);
  for (let i = 0; i < 6; i++) {
    const a = spin + (i * Math.PI) / 3;
    const u = Math.cos(a);
    const v = Math.sin(a);
    const tx = -v;
    const ty = u;
    const tip = radius * (0.86 + (i % 2) * 0.1);
    const mid = tip * 0.6;
    const branch = f.size * 0.14;
    draw.drawLine(0, 0, u * tip, v * tip, f.color, Math.max(1, f.size * 0.04), fade);
    draw.drawLine(u * mid, v * mid, u * (mid + branch * 0.65) + tx * branch * 0.7, v * (mid + branch * 0.65) + ty * branch * 0.7, f.palette.highlight, Math.max(0.8, f.size * 0.024), fade * 0.85);
    draw.drawLine(u * mid, v * mid, u * (mid + branch * 0.65) - tx * branch * 0.7, v * (mid + branch * 0.65) - ty * branch * 0.7, f.palette.accent, Math.max(0.8, f.size * 0.024), fade * 0.85);
    draw.fillCircle(u * tip, v * tip, f.size * 0.024, f.palette.core, fade * 0.78);
  }
}

/** Electric: a jagged arc polyline with a short secondary discharge branch. */
export function drawPixelFxElectric(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxElectricBody, "combat");
}

function drawPixelFxElectricBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const reach = f.size * (0.68 + f.p * 0.34);
  const fade = f.alpha * (0.72 + 0.28 * Math.sin(f.p * Math.PI * 6));
  const cos = Math.cos(f.rotation);
  const sin = Math.sin(f.rotation);
  const jitter = Math.sin(f.p * Math.PI * 5) * 0.07;

  if (f.hotBlendMode !== "source-over") draw.setBlendMode(f.hotBlendMode);
  for (let i = 0; i < ELECTRIC_BOLT_POINTS.length - 1; i++) {
    const a = ELECTRIC_BOLT_POINTS[i];
    const b = ELECTRIC_BOLT_POINTS[i + 1];
    const ax = (a[0] + (i === 1 || i === 2 ? jitter : 0)) * reach;
    const ay = a[1] * reach;
    const bx = (b[0] + (i + 1 === 1 || i + 1 === 2 ? jitter : 0)) * reach;
    const by = b[1] * reach;
    drawRotatedLine(draw, ax, ay, bx, by, i % 2 === 0 ? f.palette.core : f.palette.highlight, Math.max(1, f.size * (0.055 - i * 0.005)), fade, cos, sin);
  }
  if (f.hotBlendMode !== "source-over") draw.setBlendMode("source-over");

  const b2x = (ELECTRIC_BOLT_POINTS[2][0] + jitter) * reach;
  const b2y = ELECTRIC_BOLT_POINTS[2][1] * reach;
  drawRotatedLine(draw, b2x, b2y, -0.44 * reach, 0.3 * reach, f.color, Math.max(0.8, f.size * 0.03), fade * 0.8, cos, sin);
  drawRotatedLine(draw, ELECTRIC_BOLT_POINTS[3][0] * reach, ELECTRIC_BOLT_POINTS[3][1] * reach, 0.42 * reach, -0.18 * reach, f.palette.accent, Math.max(0.8, f.size * 0.026), fade * 0.74, cos, sin);
  draw.strokeCircle(0, 0, f.size * (0.14 + f.p * 0.1), f.palette.highlight, Math.max(0.8, f.size * 0.022), fade * 0.48);
}

/** Bleed: diagonal laceration strokes shedding falling crimson droplets. */
export function drawPixelFxBleed(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxBleedBody, "combat");
}

function drawPixelFxBleedBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const drop = f.size * (0.14 + f.p * 0.62);
  const fade = f.alpha * (1 - f.p * 0.56);
  const cos = Math.cos(f.rotation);
  const sin = Math.sin(f.rotation);

  drawRotatedLine(draw, -f.size * 0.28, -f.size * 0.22, f.size * 0.26, f.size * 0.12, f.color, Math.max(1.2, f.size * 0.07), fade, cos, sin);
  drawRotatedLine(draw, -f.size * 0.16, f.size * 0.18, f.size * 0.28, -f.size * 0.08, f.palette.highlight, Math.max(1, f.size * 0.04), fade * 0.72, cos, sin);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * f.size * 0.17;
    const y = drop * (0.42 + (i % 3) * 0.22);
    const r = f.size * (0.035 + (i % 2) * 0.015) * (1 - f.p * 0.3);
    draw.drawLine(x, y - r * 2.2, x, y - r * 0.6, f.palette.accent, Math.max(0.8, f.size * 0.024), fade * 0.78);
    draw.fillCircle(x, y, r, f.color, fade * (0.9 - i * 0.12));
  }
}

/** Buff: upward-pointing chevrons and a bright empowerment halo. */
export function drawPixelFxBuff(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxBuffBody, "interaction");
}

function drawPixelFxBuffBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const radius = f.size * (0.38 + f.p * 0.16);
  const rise = f.size * (0.12 + f.p * 0.42);
  const fade = f.alpha * (1 - f.p * 0.52);

  draw.drawArc(0, 0, radius, f.rotation - Math.PI * 0.85, Math.PI * 0.65, f.color, Math.max(1, f.size * 0.045), fade);
  draw.drawArc(0, 0, radius, f.rotation + Math.PI * 0.15, Math.PI * 0.65, f.palette.highlight, Math.max(1, f.size * 0.045), fade * 0.8);
  for (let i = 0; i < 2; i++) {
    const y = f.size * 0.12 - i * f.size * 0.24 - rise;
    const w = f.size * (0.2 + i * 0.06);
    draw.drawLine(-w, y + f.size * 0.1, 0, y - f.size * 0.1, f.palette.highlight, Math.max(1, f.size * 0.055), fade * (1 - i * 0.18));
    draw.drawLine(0, y - f.size * 0.1, w, y + f.size * 0.1, f.palette.highlight, Math.max(1, f.size * 0.055), fade * (1 - i * 0.18));
  }
  drawHotCore(draw, 0, -rise, f.size * 0.055, f.palette, f.hotBlendMode, fade * 0.85, fade * 0.4);
}

/** Debuff: downward-pressing chevrons and a tightening suppression ring. */
export function drawPixelFxDebuff(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxDebuffBody, "combat");
}

function drawPixelFxDebuffBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const radius = f.size * (0.48 - f.p * 0.12);
  const drop = f.size * (0.08 + f.p * 0.28);
  const fade = f.alpha * (1 - f.p * 0.58);

  draw.drawArc(0, 0, radius, f.rotation + 0.12, Math.PI * 0.56, f.color, Math.max(1, f.size * 0.045), fade);
  draw.drawArc(0, 0, radius, f.rotation + Math.PI * 1.12, Math.PI * 0.48, f.palette.accent, Math.max(1, f.size * 0.045), fade * 0.72);
  for (let i = 0; i < 2; i++) {
    const y = -f.size * 0.08 + i * f.size * 0.22 + drop;
    const w = f.size * (0.18 + i * 0.07);
    draw.drawLine(-w, y - f.size * 0.1, 0, y + f.size * 0.1, f.palette.highlight, Math.max(1, f.size * 0.05), fade * (1 - i * 0.16));
    draw.drawLine(0, y + f.size * 0.1, w, y - f.size * 0.1, f.palette.highlight, Math.max(1, f.size * 0.05), fade * (1 - i * 0.16));
  }
  draw.fillCircle(0, drop, f.size * 0.045, f.palette.accent, fade * 0.72);
}

/** Spawn: a portal-like arrival aperture with inward ticks and an emerging center. */
export function drawPixelFxSpawn(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxSpawnBody, "interaction");
}

function drawPixelFxSpawnBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const radius = f.size * (0.82 - f.p * 0.34);
  const fade = f.alpha * (1 - f.p * 0.54);

  draw.drawArc(0, 0, radius, f.rotation + f.p * 0.4, Math.PI * 1.28, f.color, Math.max(1, f.size * 0.055), fade);
  draw.drawArc(0, 0, radius * 0.72, f.rotation + Math.PI * 0.78 - f.p * 0.3, Math.PI * 0.92, f.palette.highlight, Math.max(1, f.size * 0.035), fade * 0.72);
  for (let i = 0; i < 8; i++) {
    const a = f.rotation + (i * Math.PI) / 4;
    const inner = radius * 0.62;
    const outer = radius * (0.9 + (i % 2) * 0.08);
    draw.drawLine(Math.cos(a) * outer, Math.sin(a) * outer, Math.cos(a) * inner, Math.sin(a) * inner, f.palette.accent, Math.max(0.8, f.size * 0.027), fade * 0.8);
  }
  drawHotCore(draw, 0, 0, f.size * (0.06 + f.p * 0.12), f.palette, f.hotBlendMode, fade * 0.86, fade * 0.45);
}

/** Death: a collapsing shroud and a rising, fading wisp rather than an explosion. */
export function drawPixelFxDeath(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void {
  withEffect(draw, world, entity, drawPixelFxDeathBody, "combat");
}

function drawPixelFxDeathBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  const shroud = f.size * (0.58 - f.p * 0.2);
  const rise = f.size * (0.1 + f.p * 0.52);
  const fade = f.alpha * (1 - f.p * 0.72);

  draw.drawArc(0, f.size * 0.12, shroud, f.rotation + Math.PI * 0.08, Math.PI * 0.42, f.color, Math.max(1, f.size * 0.055), fade);
  draw.drawArc(0, f.size * 0.12, shroud * 0.88, f.rotation + Math.PI * 1.08, Math.PI * 0.38, f.palette.accent, Math.max(1, f.size * 0.045), fade * 0.68);
  draw.drawLine(-f.size * 0.16, f.size * 0.22, -f.size * 0.08, -rise, f.palette.highlight, Math.max(1, f.size * 0.04), fade * 0.82);
  draw.drawLine(-f.size * 0.08, -rise, f.size * 0.1, -rise - f.size * 0.12, f.palette.highlight, Math.max(0.8, f.size * 0.03), fade * 0.72);
  draw.drawLine(f.size * 0.1, -rise - f.size * 0.12, f.size * 0.18, f.size * 0.18, f.palette.accent, Math.max(0.8, f.size * 0.025), fade * 0.52);
  for (let i = 0; i < 5; i++) {
    const a = f.rotation + (i * Math.PI * 2) / 5;
    const distance = shroud * (0.72 + f.p * 0.22);
    draw.drawLine(Math.cos(a) * shroud * 0.42, Math.sin(a) * shroud * 0.42, Math.cos(a) * distance, Math.sin(a) * distance, f.palette.accent, Math.max(0.8, f.size * 0.025), fade * (0.5 - i * 0.045));
  }
  drawHotCore(draw, 0, -rise, f.size * (0.055 * (1 - f.p * 0.45)), f.palette, f.hotBlendMode, fade * 0.8, fade * 0.4);
}
