import type { CoreComponentRegistry, World } from "@arcadekernel/core";
import type { IDrawAdapter } from "../DrawAdapter";
import type { VFXFamily } from "../VFXEffectIR";
import {
  type HighDynamicsKind,
  PIXEL_FX_RANDOM_STREAMS,
  rand,
  withEffect,
  type PixelFxFrame,
} from "./PixelFxContext";
import {
  drawAnticipationPreRing,
  drawHotCore,
  drawLayeredArc,
  drawResidualEmbers
} from "./PixelFxHelpers";

function drawHighDynamics(
  kind: HighDynamicsKind,
  draw: IDrawAdapter,
  world: World<CoreComponentRegistry>,
  entity: number,
  defaultFamily: VFXFamily = "combat"
): void {
  withEffect(draw, world, entity, drawHighDynamicsBody, defaultFamily, kind);
}

function drawHighDynamicsBody(draw: IDrawAdapter, f: PixelFxFrame): void {
  if (!f.context) return;
  const a = f.alpha;
  const z = f.size;
  const c = f.color;
  // Subtle deterministic angular variation per entity (keeps rotation consistent for same entity).
  const seedJitter = (rand(f.entity, PIXEL_FX_RANDOM_STREAMS.highDynamics.jitter) - 0.5) * 0.14;
  const r = f.rotation + seedJitter;
  const fade = a * (1 - f.p * 0.64);
  const cs = Math.cos(r);
  const sn = Math.sin(r);
  const reach = z * (0.24 + f.p * 0.92);

  switch (f.context) {
    case "nova": {
      const beat = Math.max(0, 1 - Math.abs(f.p - 0.16) / 0.16);
      drawAnticipationPreRing(draw, f.p, a, z, f.palette);
      drawHotCore(draw, 0, 0, z * (0.08 + beat * 0.2), f.palette, f.hotBlendMode, a * (0.35 + beat * 0.65), a * 0.45);
      draw.strokeCircle(0, 0, reach, c, Math.max(1, z * 0.06 * (1 - f.p * 0.5)), fade);
      for (let i = 0; i < 12; i++) {
        const t = r + (i * Math.PI) / 6;
        const inner = z * (0.16 + f.p * 0.3);
        const outer = reach * (0.7 + (i % 3) * 0.12);
        draw.drawLine(
          Math.cos(t) * inner,
          Math.sin(t) * inner,
          Math.cos(t) * outer,
          Math.sin(t) * outer,
          i % 3 === 0 ? f.palette.highlight : c,
          Math.max(1, z * (i % 3 === 0 ? 0.05 : 0.026)),
          fade * (0.9 - (i % 3) * 0.15)
        );
      }
      drawResidualEmbers(draw, f.entity, f.p, a, z, f.palette, f.hotBlendMode, 3, PIXEL_FX_RANDOM_STREAMS.nova.embers);
      break;
    }
    case "vortex": {
      draw.strokeCircle(0, 0, z * (0.12 + f.p * 0.05), f.palette.highlight, Math.max(1, z * 0.04), fade);
      for (let arm = 0; arm < 3; arm++) {
        let px = 0;
        let py = 0;
        const armColor = arm === 0 ? f.palette.highlight : arm === 1 ? c : f.palette.accent;
        for (let k = 1; k <= 9; k++) {
          const t = k / 9;
          const ang = r + arm * 2.094 + f.p * (arm % 2 ? -3.1 : 3.8) + t * 4.8;
          const rad = z * (0.9 - f.p * 0.28) * (1 - t * 0.86);
          const x = Math.cos(ang) * rad;
          const y = Math.sin(ang) * rad;
          if (k > 1) draw.drawLine(px, py, x, y, armColor, Math.max(1, z * 0.03), fade * (1 - t * 0.4));
          px = x;
          py = y;
        }
      }
      break;
    }
    case "meteor": {
      for (let i = 0; i < 7; i++) {
        const t = i / 6;
        const x = -reach * (0.18 + t * 1.25);
        const w = z * (0.15 * (1 - t) + 0.02);
        draw.drawLine(x * cs - w * sn, x * sn + w * cs, x * cs + w * sn, x * sn - w * cs, i < 2 ? f.palette.highlight : c, Math.max(1, z * 0.06), fade * (1 - t * 0.72));
      }
      drawHotCore(draw, cs * reach * 0.12, sn * reach * 0.12, z * (0.1 + Math.max(0, f.p - 0.72) * 0.4), f.palette, f.hotBlendMode, fade, fade * 0.5);
      if (f.p > 0.72) draw.strokeCircle(0, 0, z * (0.2 + (f.p - 0.72) * 2), f.palette.accent, Math.max(1, z * 0.04), a * (1 - f.p) * 3.5);
      break;
    }
    case "rift": {
      const open = Math.sin(Math.PI * Math.min(1, f.p * 1.12));
      const w = z * (0.08 + open * 0.82);
      draw.drawLine(-w * cs, -w * sn - z * 0.24, w * cs, w * sn + z * 0.24, f.palette.highlight, Math.max(1, z * 0.075), fade);
      draw.drawArc(0, 0, z * (0.35 + open * 0.32), r + f.p, 2.0, c, Math.max(1, z * 0.045), fade * 0.8);
      draw.drawArc(0, 0, z * (0.35 + open * 0.32), r + 2.2 - f.p, 2.0, f.palette.accent, Math.max(1, z * 0.045), fade * 0.8);
      for (let i = 0; i < 7; i++) {
        const x = (i % 2 ? 1 : -1) * w * (0.25 + i * 0.12);
        const y = (i - 3) * z * 0.09;
        draw.drawLine(x * cs - y * sn, x * sn + y * cs, (x - z * 0.16) * cs - y * sn, (x - z * 0.16) * sn + y * cs, f.palette.accent, Math.max(1, z * 0.025), fade * 0.7);
      }
      break;
    }
    case "arc_chain": {
      let px = -reach;
      let py = 0;
      if (f.hotBlendMode !== "source-over") draw.setBlendMode(f.hotBlendMode);
      for (let i = 1; i <= 10; i++) {
        const t = i / 10;
        const x = -reach + 2 * reach * t;
        const y = Math.sin(t * Math.PI * 5 + f.p * 9) * z * 0.12;
        draw.drawLine(px * cs - py * sn, px * sn + py * cs, x * cs - y * sn, x * sn + y * cs, i % 2 === 0 ? f.palette.core : f.palette.highlight, Math.max(1, z * 0.045), fade);
        if (i === 3 || i === 7) {
          draw.drawLine(x * cs - y * sn, x * sn + y * cs, (x + z * 0.1) * cs - (y + (i === 3 ? -1 : 1) * z * 0.2) * sn, (x + z * 0.1) * sn + (y + (i === 3 ? -1 : 1) * z * 0.2) * cs, c, Math.max(1, z * 0.025), fade * 0.75);
        }
        px = x;
        py = y;
      }
      if (f.hotBlendMode !== "source-over") draw.setBlendMode("source-over");
      break;
    }
    case "gravity_well": {
      draw.fillCircle(0, 0, z * (0.1 + f.p * 0.08), f.palette.accent, fade);
      draw.drawArc(0, 0, z * (0.48 + Math.sin(f.p * Math.PI) * 0.14), r + f.p * 2.8, 4.8, f.palette.highlight, Math.max(1, z * 0.045), fade);
      for (let i = 0; i < 9; i++) {
        const t = r + (i * Math.PI * 2) / 9 + f.p * (2.4 + i * 0.08);
        const rad = z * (0.78 - f.p * 0.58) * (0.62 + (i % 3) * 0.14);
        const x = Math.cos(t) * rad;
        const y = Math.sin(t) * rad;
        draw.drawLine(x * 1.3, y * 1.3, x, y, c, Math.max(1, z * 0.03), fade * 0.8);
        draw.fillCircle(x, y, z * 0.025, f.palette.highlight, fade);
      }
      break;
    }
    case "blade_dance": {
      for (let i = 0; i < 3; i++) {
        const delay = i * 0.19;
        const t = Math.max(0, Math.min(1, (f.p - delay) / (1 - delay)));
        const start = r + i * 2.14 - t * 0.82;
        const sweep = Math.PI * (0.34 + t * 0.52);
        const rad = reach * (1 - i * 0.12);
        drawLayeredArc(draw, 0, 0, rad, start, sweep, f.palette, f.hotBlendMode, Math.max(1, z * (0.09 - i * 0.018)), fade * (t > 0 ? 1 : 0.2));
        const end = start + sweep;
        draw.drawLine(Math.cos(end) * rad * 0.86, Math.sin(end) * rad * 0.86, Math.cos(end) * rad * 1.12, Math.sin(end) * rad * 1.12, f.palette.highlight, Math.max(1, z * 0.04), fade);
      }
      break;
    }
    case "seismic_wave": {
      for (let i = 0; i < 2; i++) {
        draw.drawArc(0, z * (0.18 + i * 0.12), reach * (1 - i * 0.28), Math.PI * 1.05, Math.PI * 0.9, i === 0 ? c : f.palette.highlight, Math.max(1, z * (0.07 - i * 0.018)), fade * (1 - i * 0.3));
      }
      for (let i = 0; i < 8; i++) {
        const side = i - 3.5;
        const x = side * reach * 0.2;
        const lift = z * (0.08 + (i % 3) * 0.07) * f.p;
        draw.drawLine(x, z * 0.08, x + side * z * 0.06, z * 0.08 + lift, f.palette.accent, Math.max(1, z * 0.035), fade * (0.86 - Math.abs(side) * 0.1));
      }
      break;
    }
    case "soul_reap": {
      const sweep = -Math.PI * 0.9 + f.p * Math.PI * 1.45;
      const rad = reach;
      const tip = sweep + 1.32;
      drawLayeredArc(draw, 0, 0, rad, sweep, 2.26, f.palette, f.hotBlendMode, Math.max(1, z * 0.085), fade);
      draw.drawLine(Math.cos(sweep) * rad * 0.72, Math.sin(sweep) * rad * 0.72, Math.cos(tip) * rad * 1.12, Math.sin(tip) * rad * 1.12, f.palette.highlight, Math.max(1, z * 0.055), fade);
      for (let i = 0; i < 5; i++) {
        const x = Math.cos(r + i * 1.1 + f.p) * z * (0.2 + i * 0.09);
        const y = -z * (0.12 + f.p * 0.48 + (i % 2) * 0.1);
        draw.drawLine(x, y + z * 0.08, x * 0.82, y - z * 0.1, f.palette.accent, Math.max(1, z * 0.025), fade * (0.7 - i * 0.09));
      }
      break;
    }
    case "prism_burst": {
      const pulse = Math.sin(Math.PI * f.p);
      const radius = z * (0.18 + f.p * 0.9);
      for (let i = 0; i < 8; i++) {
        const ang = r + (i * Math.PI) / 4;
        const inner = radius * (0.18 + (i % 2) * 0.08);
        const outer = radius * (0.72 + (i % 3) * 0.12);
        const mid = ang + 0.12;
        draw.drawLine(Math.cos(ang) * inner, Math.sin(ang) * inner, Math.cos(mid) * outer, Math.sin(mid) * outer, i % 2 === 0 ? f.palette.highlight : c, Math.max(1, z * 0.045), fade);
        draw.drawLine(Math.cos(mid) * outer, Math.sin(mid) * outer, Math.cos(ang + 0.24) * inner, Math.sin(ang + 0.24) * inner, f.palette.accent, Math.max(1, z * 0.028), fade * 0.7);
      }
      draw.strokeCircle(0, 0, radius * 0.28, f.palette.core, Math.max(1, z * 0.035), a * pulse);
      break;
    }
    case "sonic_boom": {
      for (let i = 0; i < 4; i++) {
        const delay = i * 0.13;
        const t = Math.max(0, (f.p - delay) / (1 - delay));
        const radius = z * (0.12 + t * 1.02);
        draw.drawArc(0, 0, radius, r - Math.PI * 0.42, Math.PI * 0.84, i === 0 ? f.palette.highlight : c, Math.max(1, z * (0.085 - i * 0.012) * (1 - t * 0.55)), fade * (1 - t * 0.35));
      }
      draw.drawLine(-reach * 0.85, 0, reach * 0.85, 0, f.palette.accent, Math.max(1, z * 0.025), fade * 0.55);
      break;
    }
    case "magnetic_surge": {
      for (let i = 0; i < 5; i++) {
        const lane = i - 2;
        const offset = lane * z * 0.13;
        const arc = z * (0.32 + Math.abs(lane) * 0.12 + f.p * 0.28);
        draw.drawArc(0, offset, arc, r + Math.PI * 0.15, Math.PI * 0.7, lane === 0 ? f.palette.highlight : c, Math.max(1, z * 0.035), fade * (1 - Math.abs(lane) * 0.12));
      }
      for (let i = 0; i < 6; i++) {
        const ang = r + (i * Math.PI) / 3 + f.p * 0.8;
        const inner = z * 0.22;
        const outer = z * (0.48 + f.p * 0.38);
        draw.drawLine(Math.cos(ang) * inner, Math.sin(ang) * inner, Math.cos(ang) * outer, Math.sin(ang) * outer, f.palette.accent, Math.max(1, z * 0.022), fade * 0.72);
      }
      break;
    }
    case "plasma_orbit": {
      const orbit = z * (0.48 + Math.sin(f.p * Math.PI) * 0.18);
      const spin = r + f.p * Math.PI * 3;
      draw.drawArc(0, 0, orbit, spin, Math.PI * 1.75, f.palette.accent, Math.max(1, z * 0.04), fade);
      for (let i = 0; i < 3; i++) {
        const ang = spin + (i * Math.PI * 2) / 3;
        const rad = orbit * (0.82 + (i % 2) * 0.12);
        const x = Math.cos(ang) * rad;
        const y = Math.sin(ang) * rad;
        drawHotCore(draw, x, y, z * (0.04 + (i % 2) * 0.014), f.palette, f.hotBlendMode, fade, fade * 0.5);
        draw.drawLine(x, y, x + Math.cos(ang + 0.8) * z * 0.14, y + Math.sin(ang + 0.8) * z * 0.14, c, Math.max(1, z * 0.03), fade * 0.7);
      }
      break;
    }
    case "solar_flare": {
      const flare = z * (0.18 + f.p * 0.74);
      const core = a * (0.8 - Math.min(0.5, f.p * 0.4));
      drawHotCore(draw, 0, 0, z * (0.12 + (1 - f.p) * 0.08), f.palette, f.hotBlendMode, core, core * 0.6);
      for (let i = 0; i < 12; i++) {
        const ang = r + (i * Math.PI) / 6;
        const inner = flare * (0.24 + (i % 3) * 0.05);
        const outer = flare * (0.88 + (i % 4) * 0.08);
        draw.drawLine(Math.cos(ang) * inner, Math.sin(ang) * inner, Math.cos(ang + Math.sin(f.p * 5 + i) * 0.08) * outer, Math.sin(ang + Math.sin(f.p * 5 + i) * 0.08) * outer, i % 3 === 0 ? f.palette.highlight : c, Math.max(1, z * (i % 3 === 0 ? 0.06 : 0.026)), fade * (0.85 - (i % 3) * 0.12));
      }
      break;
    }
    case "crystal_bloom": {
      const bloom = z * (0.2 + f.p * 0.7);
      const spin = r + f.p * 0.22;
      for (let i = 0; i < 6; i++) {
        const ang = spin + (i * Math.PI) / 3;
        const tip = bloom * (0.82 + (i % 2) * 0.16);
        const base = bloom * 0.18;
        const px = Math.cos(ang);
        const py = Math.sin(ang);
        const tx = -py;
        const ty = px;
        draw.drawLine(px * base, py * base, px * tip + tx * z * 0.08, py * tip + ty * z * 0.08, f.palette.highlight, Math.max(1, z * 0.045), fade);
        draw.drawLine(px * tip + tx * z * 0.08, py * tip + ty * z * 0.08, px * base, py * base, c, Math.max(1, z * 0.022), fade * 0.6);
      }
      draw.strokeCircle(0, 0, bloom * 0.2, f.palette.core, Math.max(1, z * 0.03), fade);
      break;
    }
    case "pulse_lance": {
      const length = z * (0.3 + f.p * 1.25);
      const width = z * (0.12 * (1 - f.p * 0.55));
      const x1 = -length * 0.35;
      const x2 = length;
      if (f.hotBlendMode !== "source-over") draw.setBlendMode(f.hotBlendMode);
      draw.drawLine(x1 * cs - width * sn, x1 * sn + width * cs, x2 * cs, x2 * sn, f.palette.core, Math.max(1, z * 0.075), fade);
      if (f.hotBlendMode !== "source-over") draw.setBlendMode("source-over");
      draw.drawLine(x1 * cs + width * sn, x1 * sn - width * cs, x2 * cs, x2 * sn, c, Math.max(1, z * 0.035), fade * 0.7);
      draw.drawLine(x2 * cs, x2 * sn, (x2 - z * 0.18) * cs - width * 0.7 * sn, (x2 - z * 0.18) * sn + width * 0.7 * cs, f.palette.highlight, Math.max(1, z * 0.045), fade);
      break;
    }
    case "echo_shatter": {
      for (let echo = 0; echo < 3; echo++) {
        const delay = echo * 0.22;
        const t = Math.max(0, (f.p - delay) / (1 - delay));
        const radius = z * (0.16 + t * 0.82);
        draw.strokeCircle(0, 0, radius, echo === 0 ? f.palette.highlight : f.palette.accent, Math.max(1, z * (0.05 - echo * 0.009)), fade * (1 - t * 0.5));
      }
      for (let i = 0; i < 7; i++) {
        const ang = r + (i * Math.PI * 2) / 7;
        const dist = z * (0.24 + f.p * 0.66);
        const jitter = Math.sin(i * 12.7) * 0.08;
        draw.drawLine(Math.cos(ang) * dist, Math.sin(ang) * dist, Math.cos(ang + jitter) * dist * 1.22, Math.sin(ang + jitter) * dist * 1.22, c, Math.max(1, z * 0.035), fade * (0.8 - i * 0.06));
      }
      break;
    }
    case "tidal_wave": {
      for (let i = 0; i < 3; i++) {
        const phase = Math.max(0, f.p - i * 0.16);
        const radius = z * (0.22 + phase * 1.08);
        draw.drawArc(0, z * 0.18, radius, Math.PI * 1.04, Math.PI * 0.92, i === 0 ? f.palette.highlight : c, Math.max(1, z * (0.09 - i * 0.018) * (1 - phase * 0.45)), fade * (1 - i * 0.18));
      }
      for (let i = 0; i < 5; i++) {
        const x = (i - 2) * z * 0.19;
        const y = -z * (0.08 + (i % 2) * 0.05);
        draw.drawLine(x, y, x * 1.18, y - z * (0.1 + f.p * 0.18), f.palette.accent, Math.max(1, z * 0.028), fade * 0.65);
      }
      break;
    }
    case "phase_collapse": {
      const pinch = Math.max(0, 1 - Math.abs(f.p - 0.62) / 0.38);
      const radius = z * (0.82 - f.p * 0.58);
      for (let i = 0; i < 4; i++) {
        const ang = r + (i * Math.PI) / 2 + f.p * 0.4;
        const inner = radius * (0.22 + pinch * 0.32);
        const outer = radius * (0.92 - i * 0.08);
        draw.drawLine(Math.cos(ang) * outer, Math.sin(ang) * outer, Math.cos(ang + Math.PI) * inner, Math.sin(ang + Math.PI) * inner, i % 2 === 0 ? f.palette.highlight : c, Math.max(1, z * 0.045), fade);
      }
      draw.strokeCircle(0, 0, radius * 0.36, f.palette.accent, Math.max(1, z * 0.04), fade);
      drawHotCore(draw, 0, 0, z * (0.04 + pinch * 0.1), f.palette, f.hotBlendMode, a * pinch, a * pinch * 0.45);
      break;
    }
    case "ember_cascade": {
      for (let i = 0; i < 9; i++) {
        const t = i / 8;
        const x = (t - 0.5) * z * 1.25 + Math.sin(f.p * 4 + i * 1.7) * z * 0.06;
        const y = -z * (0.55 - f.p * 0.9) + t * z * 0.42;
        const tail = z * (0.08 + (i % 3) * 0.025);
        draw.drawLine(x * cs - y * sn, x * sn + y * cs, (x - tail * 0.25) * cs - (y - tail) * sn, (x - tail * 0.25) * sn + (y - tail) * cs, i % 2 === 0 ? f.palette.highlight : c, Math.max(1, z * 0.035), fade * (1 - t * 0.35));
      }
      drawHotCore(draw, 0, 0, z * 0.09, f.palette, f.hotBlendMode, a * (1 - f.p * 0.5), a * 0.35);
      break;
    }
    case "frost_lattice": {
      const rr = z * (0.25 + f.p * 0.58);
      draw.strokeCircle(0, 0, rr, f.palette.highlight, Math.max(1, z * 0.025), fade);
      for (let i = -2; i <= 2; i++) {
        const o = i * z * 0.14;
        draw.drawLine(-rr, o, rr, o, f.palette.accent, Math.max(1, z * 0.018), fade * 0.72);
        draw.drawLine(o, -rr, o, rr, f.palette.accent, Math.max(1, z * 0.018), fade * 0.72);
      }
      for (let i = 0; i < 6; i++) {
        const q = r + (i * Math.PI) / 3;
        const x = Math.cos(q) * rr * 0.72;
        const y = Math.sin(q) * rr * 0.72;
        draw.drawLine(x, y, x + Math.cos(q + 0.5) * z * 0.12, y + Math.sin(q + 0.5) * z * 0.12, c, Math.max(1, z * 0.035), fade);
      }
      break;
    }
    case "thorn_eruption": {
      for (let i = 0; i < 9; i++) {
        const lane = i - 4;
        const b = lane * z * 0.13;
        const h = z * (0.18 + f.p * (0.34 + (i % 3) * 0.12));
        const lean = Math.sin(i * 2.1 + r) * z * 0.06;
        draw.drawLine(b * cs, b * sn, (b + lean) * cs - h * sn, (b + lean) * sn + h * cs, i % 3 === 0 ? f.palette.highlight : c, Math.max(1, z * (i % 3 === 0 ? 0.055 : 0.032)), fade * (0.9 - Math.abs(lane) * 0.07));
      }
      draw.drawArc(0, 0, z * (0.25 + f.p * 0.2), r + Math.PI, Math.PI, f.palette.accent, Math.max(1, z * 0.025), fade * 0.6);
      break;
    }
    case "thunderclap": {
      if (f.hotBlendMode !== "source-over") draw.setBlendMode(f.hotBlendMode);
      for (let b = 0; b < 5; b++) {
        let px = 0;
        let py = 0;
        const q = r + (b - 2) * 0.38;
        for (let k = 1; k <= 5; k++) {
          const t = k / 5;
          const d = z * (0.12 + f.p * 0.78) * t;
          const x = Math.cos(q) * d + (k % 2 ? 1 : -1) * z * 0.07;
          const y = Math.sin(q) * d + (k % 2 ? -1 : 1) * z * 0.06;
          draw.drawLine(px, py, x, y, k === 1 ? f.palette.core : f.palette.highlight, Math.max(1, z * (k === 1 ? 0.05 : 0.028)), fade * (1 - t * 0.3));
          px = x;
          py = y;
        }
      }
      if (f.hotBlendMode !== "source-over") draw.setBlendMode("source-over");
      drawHotCore(draw, 0, 0, z * 0.1, f.palette, f.hotBlendMode, a * (1 - f.p * 0.65), a * 0.4);
      break;
    }
    case "rune_ward": {
      const rr = z * (0.42 + Math.sin(Math.PI * f.p) * 0.12);
      const spin = r + f.p * 0.6;
      draw.strokeCircle(0, 0, rr, c, Math.max(1, z * 0.035), fade);
      for (let i = 0; i < 8; i++) {
        const q = spin + (i * Math.PI) / 4;
        const u = Math.cos(q);
        const v = Math.sin(q);
        const inn = rr * 0.62;
        const out = rr * 0.96;
        draw.drawLine(u * inn, v * inn, u * out, v * out, f.palette.highlight, Math.max(1, z * 0.03), fade);
        draw.drawLine(u * out, v * out, Math.cos(q + 0.18) * inn, Math.sin(q + 0.18) * inn, f.palette.accent, Math.max(1, z * 0.02), fade * 0.8);
      }
      draw.strokeCircle(0, 0, rr * 0.34, f.palette.highlight, Math.max(1, z * 0.025), fade * 0.75);
      break;
    }
    case "verdant_growth": {
      for (let s = 0; s < 5; s++) {
        const side = s - 2;
        const bx = side * z * 0.13;
        let px = bx;
        let py = z * 0.32;
        for (let k = 1; k <= 5; k++) {
          const t = k / 5;
          const x = bx + Math.sin(t * 2.4 + f.p + s) * z * (0.08 + t * 0.07);
          const y = z * 0.32 - t * z * (0.28 + f.p * 0.5);
          draw.drawLine(px, py, x, y, k > 3 ? f.palette.highlight : c, Math.max(1, z * 0.035 * (1 - t * 0.45)), fade);
          px = x;
          py = y;
          if (k === 3) draw.drawLine(x, y, x + Math.sign(side || 1) * z * 0.16, y - z * 0.1, f.palette.accent, Math.max(1, z * 0.025), fade * 0.8);
        }
      }
      draw.fillCircle(0, z * 0.3, z * 0.07, f.palette.highlight, fade);
      break;
    }
    case "venom_miasma": {
      for (let i = 0; i < 7; i++) {
        const q = r + (i * Math.PI * 2) / 7;
        const d = z * (0.12 + f.p * 0.4);
        const x = Math.cos(q) * d;
        const y = Math.sin(q) * d;
        const rr = z * (0.08 + (i % 3) * 0.025 + f.p * 0.04);
        draw.fillCircle(x, y, rr, i % 2 === 0 ? c : f.palette.accent, fade * (0.55 + (i % 2) * 0.12));
        draw.strokeCircle(x, y, rr * 1.2, f.palette.highlight, Math.max(1, z * 0.018), fade * 0.55);
      }
      for (let i = 0; i < 4; i++) {
        const x = Math.cos(r + i * 1.6) * z * 0.28;
        const y = Math.sin(r + i * 1.6) * z * 0.24;
        draw.fillCircle(x, y, z * 0.025, f.palette.highlight, fade);
      }
      break;
    }
    case "sand_devour": {
      for (let arm = 0; arm < 3; arm++) {
        let px = 0;
        let py = 0;
        for (let k = 1; k <= 9; k++) {
          const t = k / 9;
          const q = r + (arm * Math.PI * 2) / 3 + f.p * 2.4 + t * 3.8;
          const d = z * (0.12 + t * (0.35 + f.p * 0.3));
          const x = Math.cos(q) * d;
          const y = Math.sin(q) * d;
          if (k > 1) draw.drawLine(px, py, x, y, arm === 0 ? f.palette.highlight : c, Math.max(1, z * 0.028), fade * (1 - t * 0.3));
          px = x;
          py = y;
        }
      }
      for (let i = 0; i < 8; i++) {
        const q = r + (i * Math.PI) / 4;
        const d = z * (0.35 + f.p * 0.32);
        draw.fillCircle(Math.cos(q) * d, Math.sin(q) * d, z * 0.018, f.palette.accent, fade * 0.75);
      }
      break;
    }
    case "hydro_surge": {
      for (let i = 0; i < 4; i++) {
        const t = Math.max(0, f.p - i * 0.12);
        const rr = z * (0.18 + t * 0.8);
        draw.drawArc(0, z * 0.12, rr, Math.PI * 1.05, Math.PI * 0.9, i === 0 ? f.palette.highlight : c, Math.max(1, z * (0.075 - i * 0.012)), fade * (1 - i * 0.16));
      }
      for (let i = 0; i < 7; i++) {
        const x = (i - 3) * z * 0.12;
        const y = -z * (0.12 + (i % 3) * 0.06) + f.p * z * 0.18;
        draw.fillCircle(x, y, z * (0.025 + (i % 2) * 0.012), f.palette.core, fade);
      }
      break;
    }
    case "wind_shear": {
      for (let lane = 0; lane < 7; lane++) {
        const y = (lane - 3) * z * 0.13;
        let px = -reach;
        let py = y;
        for (let k = 1; k <= 8; k++) {
          const t = k / 8;
          const x = -reach + 2 * reach * t;
          const yy = y + Math.sin(t * Math.PI * 2 + f.p * 3 + lane * 0.6) * z * (0.06 + f.p * 0.05);
          draw.drawLine(px, py, x, yy, lane === 3 ? f.palette.highlight : c, Math.max(1, z * (lane === 3 ? 0.04 : 0.022)), fade * (0.9 - Math.abs(lane - 3) * 0.08));
          px = x;
          py = yy;
        }
      }
      break;
    }
    case "eclipse_veil": {
      const rr = z * (0.34 + f.p * 0.12);
      const cor = z * (0.58 + f.p * 0.16);
      draw.fillCircle(0, 0, rr, f.palette.accent, a * 0.92);
      draw.strokeCircle(0, 0, cor, f.palette.highlight, Math.max(1, z * 0.035), fade);
      for (let i = 0; i < 12; i++) {
        const q = r + (i * Math.PI) / 6;
        draw.drawLine(Math.cos(q) * cor * 0.86, Math.sin(q) * cor * 0.86, Math.cos(q) * cor * (1.08 + (i % 3) * 0.08), Math.sin(q) * cor * (1.08 + (i % 3) * 0.08), c, Math.max(1, z * 0.022), fade * 0.8);
      }
      break;
    }
    case "starfall": {
      for (let i = 0; i < 7; i++) {
        const lane = i - 3;
        const x = lane * z * 0.16 + f.p * z * 0.22;
        const y = -z * (0.62 - (i % 3) * 0.08) + f.p * z * 0.9;
        const tail = z * (0.16 + (i % 3) * 0.05);
        const xx = x * cs - y * sn;
        const yy = x * sn + y * cs;
        draw.drawLine(xx, yy, (x - tail * 0.45) * cs - (y - tail) * sn, (x - tail * 0.45) * sn + (y - tail) * cs, f.palette.highlight, Math.max(1, z * 0.035), fade * (1 - Math.abs(lane) * 0.08));
        draw.fillCircle(xx, yy, z * 0.025, f.palette.core, fade);
      }
      break;
    }
    case "comet_shower": {
      for (let i = 0; i < 4; i++) {
        const q = r + (i * Math.PI) / 2 + f.p * 0.22;
        const d = z * (0.18 + i * 0.12 + f.p * 0.35);
        const x = Math.cos(q) * d;
        const y = Math.sin(q) * d;
        const tail = z * (0.2 + f.p * 0.12);
        draw.drawLine(x, y, x - Math.cos(q + 0.45) * tail, y - Math.sin(q + 0.45) * tail, c, Math.max(1, z * 0.055), fade * (1 - i * 0.12));
        draw.drawArc(x, y, tail * 0.65, q + 1.2, 1.4, f.palette.accent, Math.max(1, z * 0.02), fade * 0.6);
        drawHotCore(draw, x, y, z * 0.045, f.palette, f.hotBlendMode, fade, fade * 0.4);
      }
      break;
    }
    case "dimensional_gate": {
      const pulse = Math.sin(Math.PI * f.p);
      const rr = z * (0.3 + f.p * 0.28);
      for (let i = 0; i < 4; i++) {
        draw.drawArc(0, 0, rr * (1 - i * 0.16), r + i * 0.22 + f.p * 0.5, Math.PI * 1.72, i === 0 ? f.palette.highlight : c, Math.max(1, z * (0.04 - i * 0.006)), fade * (1 - i * 0.14));
      }
      for (let i = 0; i < 8; i++) {
        const q = r + (i * Math.PI) / 4;
        const inn = rr * 0.25;
        const out = rr * (0.78 + f.p * 0.18);
        draw.drawLine(Math.cos(q) * inn, Math.sin(q) * inn, Math.cos(q + 0.08) * out, Math.sin(q + 0.08) * out, f.palette.accent, Math.max(1, z * 0.025), fade * 0.7);
      }
      drawHotCore(draw, 0, 0, z * 0.08, f.palette, f.hotBlendMode, a * pulse, a * pulse * 0.45);
      break;
    }
    case "afterimage_dash": {
      for (let e = 2; e >= 0; e--) {
        const off = (e - 1) * z * (0.22 + f.p * 0.2);
        const op = fade * (0.28 + e * 0.18);
        const ghostColor = e === 2 ? f.palette.highlight : f.palette.accent;
        draw.strokeCircle(off, 0, z * (0.16 + f.p * 0.08), ghostColor, Math.max(1, z * 0.025), op);
        draw.drawLine(off - z * 0.12, -z * 0.12, off + z * 0.18, z * 0.12, c, Math.max(1, z * 0.035), op);
        draw.drawLine(off - z * 0.1, z * 0.12, off + z * 0.1, z * 0.24, ghostColor, Math.max(1, z * 0.025), op);
      }
      break;
    }
    case "beam_lattice": {
      const w = z * (0.16 + f.p * 0.08);
      const len = reach;
      for (let i = -1; i <= 1; i++) {
        const o = i * w;
        draw.drawLine(-len * cs - o * sn, -len * sn + o * cs, len * cs - o * sn, len * sn + o * cs, i === 0 ? f.palette.highlight : c, Math.max(1, z * (i === 0 ? 0.06 : 0.025)), fade);
        draw.drawLine(-len * cs + o * sn, -len * sn - o * cs, len * cs + o * sn, len * sn - o * cs, f.palette.accent, Math.max(1, z * 0.022), fade * 0.7);
      }
      for (let i = 0; i < 4; i++) {
        const t = i / 3;
        const x = (t * 2 - 1) * len * 0.7;
        drawHotCore(draw, x * cs, x * sn, z * 0.035, f.palette, f.hotBlendMode, fade, fade * 0.4);
      }
      break;
    }
    case "chain_reaction": {
      const n = 8;
      const sp = z * 0.16;
      for (let i = 0; i < n - 1; i++) {
        const x = (i - 3.5) * sp;
        const y = Math.sin(i * 1.2 + r) * z * 0.12;
        draw.drawLine(x, y, (i - 2.5) * sp, Math.sin((i + 1) * 1.2 + r) * z * 0.12, f.palette.accent, Math.max(1, z * 0.025), fade * 0.75);
      }
      for (let i = 0; i < n; i++) {
        const t = (f.p * n - i + n) % n;
        const beat = Math.max(0, 1 - t / 2);
        const x = (i - 3.5) * sp;
        const y = Math.sin(i * 1.2 + r) * z * 0.12;
        draw.fillCircle(x, y, z * (0.025 + beat * 0.055), beat > 0.4 ? f.palette.highlight : c, fade * (0.35 + beat * 0.65));
      }
      break;
    }
    case "shrapnel_fan": {
      for (let i = 0; i < 11; i++) {
        const spread = (i - 5) * 0.105;
        const q = r + spread;
        const d = z * (0.2 + f.p * 0.82);
        const inn = d * (0.15 + (i % 3) * 0.04);
        const out = d * (0.8 + (i % 4) * 0.07);
        draw.drawLine(Math.cos(q) * inn, Math.sin(q) * inn, Math.cos(q + spread * 0.18) * out, Math.sin(q + spread * 0.18) * out, i % 3 === 0 ? f.palette.highlight : c, Math.max(1, z * (i % 3 === 0 ? 0.045 : 0.025)), fade * (1 - Math.abs(i - 5) * 0.06));
      }
      break;
    }
    case "magma_fissure": {
      let px = -reach;
      let py = 0;
      for (let i = 1; i <= 12; i++) {
        const t = i / 12;
        const x = -reach + 2 * reach * t;
        const y = Math.sin(t * Math.PI * 7 + r) * z * (0.035 + f.p * 0.035);
        draw.drawLine(px, py, x, y, i % 2 === 0 ? f.palette.highlight : c, Math.max(1, z * 0.04), fade);
        if (i % 3 === 0) draw.drawLine(x, y, x + z * 0.12, y + (i % 2 ? 1 : -1) * z * 0.16, f.palette.accent, Math.max(1, z * 0.025), fade * 0.85);
        px = x;
        py = y;
      }
      for (let i = 0; i < 5; i++) {
        const x = (i - 2) * z * 0.2;
        const y = Math.sin(i * 2 + r) * z * 0.08;
        drawHotCore(draw, x, y, z * 0.025, f.palette, f.hotBlendMode, fade, fade * 0.4);
      }
      break;
    }
    case "aurora_ribbon": {
      for (let rib = 0; rib < 4; rib++) {
        let px = -reach;
        let py = (rib - 1.5) * z * 0.13;
        const ribColor = rib === 0 ? f.palette.highlight : rib < 3 ? c : f.palette.accent;
        for (let k = 1; k <= 10; k++) {
          const t = k / 10;
          const x = -reach + 2 * reach * t;
          const y = (rib - 1.5) * z * 0.13 + Math.sin(t * Math.PI * 2 + f.p * 2 + rib * 0.8) * z * (0.12 + rib * 0.018);
          draw.drawLine(px, py, x, y, ribColor, Math.max(1, z * (0.045 - rib * 0.006)), fade * (0.8 - rib * 0.12));
          px = x;
          py = y;
        }
      }
      break;
    }
    case "time_warp": {
      const envelope = Math.sin(Math.PI * f.p);
      const spin = r + f.p * f.p * Math.PI * 5;
      const rad = z * (0.42 + envelope * 0.24);
      for (let i = 0; i < 3; i++) {
        draw.drawArc((i - 1) * z * 0.12, -(i - 1) * z * 0.12, rad * (1 - i * 0.12), spin - i * 0.22, 4.02, i === 0 ? f.palette.highlight : f.palette.accent, Math.max(1, z * (0.045 - i * 0.008)), fade * (0.82 - i * 0.2));
      }
      const hand = spin + (f.p < 0.72 ? f.p * Math.PI * 3 : Math.PI * 2.16);
      draw.drawLine(0, 0, Math.cos(hand) * rad * 1.08, Math.sin(hand) * rad * 1.08, f.palette.core, Math.max(1, z * 0.06), fade);
      drawHotCore(draw, 0, 0, z * (0.06 + envelope * 0.06), f.palette, f.hotBlendMode, fade, fade * 0.45);
      break;
    }
  }
}

export function drawPixelFxNova(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("nova", draw, world, entity, "combat"); }
export function drawPixelFxVortex(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("vortex", draw, world, entity, "temporal"); }
export function drawPixelFxMeteor(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("meteor", draw, world, entity, "combat"); }
export function drawPixelFxRift(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("rift", draw, world, entity, "temporal"); }
export function drawPixelFxArcChain(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("arc_chain", draw, world, entity, "combat"); }
export function drawPixelFxGravityWell(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("gravity_well", draw, world, entity, "temporal"); }
export function drawPixelFxBladeDance(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("blade_dance", draw, world, entity, "combat"); }
export function drawPixelFxSeismicWave(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("seismic_wave", draw, world, entity, "traversal"); }
export function drawPixelFxSoulReap(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("soul_reap", draw, world, entity, "combat"); }
export function drawPixelFxTimeWarp(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("time_warp", draw, world, entity, "temporal"); }
export function drawPixelFxPrismBurst(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("prism_burst", draw, world, entity, "combat"); }
export function drawPixelFxSonicBoom(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("sonic_boom", draw, world, entity, "combat"); }
export function drawPixelFxMagneticSurge(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("magnetic_surge", draw, world, entity, "temporal"); }
export function drawPixelFxPlasmaOrbit(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("plasma_orbit", draw, world, entity, "temporal"); }
export function drawPixelFxSolarFlare(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("solar_flare", draw, world, entity, "combat"); }
export function drawPixelFxCrystalBloom(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("crystal_bloom", draw, world, entity, "interaction"); }
export function drawPixelFxPulseLance(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("pulse_lance", draw, world, entity, "combat"); }
export function drawPixelFxEchoShatter(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("echo_shatter", draw, world, entity, "temporal"); }
export function drawPixelFxTidalWave(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("tidal_wave", draw, world, entity, "traversal"); }
export function drawPixelFxPhaseCollapse(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("phase_collapse", draw, world, entity, "temporal"); }
export function drawPixelFxEmberCascade(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("ember_cascade", draw, world, entity, "combat"); }
export function drawPixelFxFrostLattice(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("frost_lattice", draw, world, entity, "interaction"); }
export function drawPixelFxThornEruption(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("thorn_eruption", draw, world, entity, "combat"); }
export function drawPixelFxThunderclap(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("thunderclap", draw, world, entity, "combat"); }
export function drawPixelFxRuneWard(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("rune_ward", draw, world, entity, "interaction"); }
export function drawPixelFxVerdantGrowth(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("verdant_growth", draw, world, entity, "interaction"); }
export function drawPixelFxVenomMiasma(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("venom_miasma", draw, world, entity, "combat"); }
export function drawPixelFxSandDevour(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("sand_devour", draw, world, entity, "traversal"); }
export function drawPixelFxHydroSurge(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("hydro_surge", draw, world, entity, "traversal"); }
export function drawPixelFxWindShear(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("wind_shear", draw, world, entity, "traversal"); }
export function drawPixelFxEclipseVeil(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("eclipse_veil", draw, world, entity, "temporal"); }
export function drawPixelFxStarfall(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("starfall", draw, world, entity, "combat"); }
export function drawPixelFxCometShower(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("comet_shower", draw, world, entity, "traversal"); }
export function drawPixelFxDimensionalGate(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("dimensional_gate", draw, world, entity, "temporal"); }
export function drawPixelFxAfterimageDash(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("afterimage_dash", draw, world, entity, "temporal"); }
export function drawPixelFxBeamLattice(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("beam_lattice", draw, world, entity, "combat"); }
export function drawPixelFxChainReaction(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("chain_reaction", draw, world, entity, "combat"); }
export function drawPixelFxShrapnelFan(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("shrapnel_fan", draw, world, entity, "combat"); }
export function drawPixelFxMagmaFissure(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("magma_fissure", draw, world, entity, "traversal"); }
export function drawPixelFxAuroraRibbon(draw: IDrawAdapter, world: World<CoreComponentRegistry>, entity: number): void { drawHighDynamics("aurora_ribbon", draw, world, entity, "temporal"); }
