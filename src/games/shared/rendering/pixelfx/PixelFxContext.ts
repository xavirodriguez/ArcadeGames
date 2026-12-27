import type { CoreComponentRegistry, World } from "@arcadekernel/core";
import type { DrawBlendMode, IDrawAdapter } from "../DrawAdapter";
import { colors } from "../../../../theme/colors";
import { deriveSeed } from "../vfx-core";
import {
  DEFAULT_VFX_LAYERED_PHASES,
  resolveVFXPhaseIndex,
  type VFXExtendedSemanticPhase
} from "../vfx-timeline";
import {
  resolveActiveVFXProfileId,
  resolveVFXHotBlendMode,
  resolveVFXPalette,
  type VFXFamily,
  type VFXVisualProfileId
} from "../VFXEffectIR";
import type { PixelFxPalette } from "../VFXPrimitives";

/** Stable stream reservations. Explosion's existing [0..9] and [16..25] ranges are preserved. */
export const PIXEL_FX_RANDOM_STREAMS = {
  impact: { recoil: 0x5245434f, embers: 64 },
  explosion: { angle: 0, speed: 16, embers: 80 },
  criticalHit: { fragments: 32, embers: 96 },
  parry: { counterBurst: 48 },
  muzzle: { sparks: 112 },
  slash: { sparks: 128 },
  nova: { rays: 144, embers: 160 },
  highDynamics: { jitter: 176 }
} as const;

export type HighDynamicsKind =
  | "nova"
  | "vortex"
  | "meteor"
  | "rift"
  | "arc_chain"
  | "gravity_well"
  | "blade_dance"
  | "seismic_wave"
  | "soul_reap"
  | "time_warp"
  | "prism_burst"
  | "sonic_boom"
  | "magnetic_surge"
  | "plasma_orbit"
  | "solar_flare"
  | "crystal_bloom"
  | "pulse_lance"
  | "echo_shatter"
  | "tidal_wave"
  | "phase_collapse"
  | "ember_cascade"
  | "frost_lattice"
  | "thorn_eruption"
  | "thunderclap"
  | "rune_ward"
  | "verdant_growth"
  | "venom_miasma"
  | "sand_devour"
  | "hydro_surge"
  | "wind_shear"
  | "eclipse_veil"
  | "starfall"
  | "comet_shower"
  | "dimensional_gate"
  | "afterimage_dash"
  | "beam_lattice"
  | "chain_reaction"
  | "shrapnel_fan"
  | "magma_fissure"
  | "aurora_ribbon";

export interface PixelFxFrame {
  entity: number;
  p: number;
  alpha: number;
  size: number;
  color: string;
  rotation: number;
  phase: VFXExtendedSemanticPhase;
  phaseT: number;
  palette: PixelFxPalette;
  hotBlendMode: DrawBlendMode;
  context?: HighDynamicsKind;
}

export type PixelFxEffectBody = (draw: IDrawAdapter, frame: PixelFxFrame) => void;

const FRAME_STACK_CAPACITY = 4;
const FRAME_STACK: PixelFxFrame[] = Array.from({ length: FRAME_STACK_CAPACITY }, () => ({
  entity: 0,
  p: 0,
  alpha: 0,
  size: 0,
  color: colors.white,
  rotation: 0,
  phase: "contact",
  phaseT: 0,
  palette: resolveVFXPalette("arcade-neon", "combat"),
  hotBlendMode: "source-over",
  context: undefined
}));
let frameStackDepth = 0;

const PALETTE_CACHE_MAX = 64;
const paletteCache = new Map<string, PixelFxPalette>();

/**
 * Resolves a frozen multi-role `PixelFxPalette` without allocating on repeated frames.
 */
export function resolveCachedEffectPalette(
  profileId: VFXVisualProfileId,
  family: VFXFamily,
  overrideColor?: string
): PixelFxPalette {
  const base = resolveVFXPalette(profileId, family);
  if (!overrideColor || overrideColor === base.body) {
    return base;
  }
  const key = `${profileId}:${family}:${overrideColor}`;
  let cached = paletteCache.get(key);
  if (!cached) {
    if (paletteCache.size >= PALETTE_CACHE_MAX) {
      const oldest = paletteCache.keys().next().value;
      if (oldest !== undefined) paletteCache.delete(oldest);
    }
    cached = Object.freeze({
      core: base.core,
      highlight: overrideColor === colors.white ? base.highlight : overrideColor,
      body: overrideColor,
      accent: base.accent
    });
    paletteCache.set(key, cached);
  }
  return cached;
}

/** Maps an entity and a reserved stream to a stable value in [0, 1). */
export function rand(entity: number, stream: number): number {
  return deriveSeed(entity >>> 0, stream) / 0x100000000;
}

/** Shared stroke-width floor used by procedural drawers. */
export function strokeW(size: number, coefficient: number, minimum: number): number {
  return Math.max(minimum, size * coefficient);
}

/** Shared rotated line helper eliminating inline trig duplication across drawers. */
export function drawRotatedLine(
  draw: IDrawAdapter,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  width: number,
  alpha: number,
  cos: number,
  sin: number
): void {
  draw.drawLine(
    x1 * cos - y1 * sin,
    x1 * sin + y1 * cos,
    x2 * cos - y2 * sin,
    x2 * sin + y2 * cos,
    color,
    width,
    alpha
  );
}

function normalizeProfileId(raw: string | undefined, world: World<CoreComponentRegistry>): VFXVisualProfileId {
  if (raw === "sumi-e" || raw === "arcade-neon") {
    return raw;
  }
  return resolveActiveVFXProfileId(world);
}

function normalizeFamily(raw: string | undefined, fallback: VFXFamily): VFXFamily {
  if (raw === "combat" || raw === "traversal" || raw === "interaction" || raw === "temporal") {
    return raw;
  }
  return fallback;
}

/**
 * Reads the ECS effect contract without constructing state or phase objects.
 * Resolves layered timeline phases, semantic palette roles, and blend policy.
 */
export function withEffect(
  draw: IDrawAdapter,
  world: World<CoreComponentRegistry>,
  entity: number,
  drawEffect: PixelFxEffectBody,
  defaultFamily: VFXFamily = "combat",
  context?: HighDynamicsKind
): void {
  const render = world.getComponent(entity, "Render");
  const ttl = world.getComponent(entity, "TTL");
  const transform = world.getComponent(entity, "Transform");
  if (!render || !ttl || ttl.timeLeft <= 0 || ttl.remaining <= 0) return;

  const elapsed = Math.max(0, ttl.timeLeft - ttl.remaining);
  const configuredAnimDuration = render.vfxAnimDuration;
  const configuredDuration =
    typeof configuredAnimDuration === "number" &&
    Number.isFinite(configuredAnimDuration) &&
    configuredAnimDuration > 0
      ? configuredAnimDuration
      : ttl.timeLeft;
  const progress = Math.max(0, Math.min(1, elapsed / configuredDuration));
  const opacity = typeof render.opacity === "number" ? render.opacity : 1;
  const alpha = Math.max(0, Math.min(1, ttl.remaining / ttl.timeLeft)) * opacity;
  if (alpha <= 0.01) return;

  const size = Math.max(1, (render.size ?? 20) * (transform?.scaleX ?? 1));
  const color = render.color ?? colors.white;
  const rotation = transform?.rotation ?? 0;

  const profileId = normalizeProfileId(render.vfxProfile, world);
  const family = normalizeFamily(render.vfxFamily, defaultFamily);
  const palette = resolveCachedEffectPalette(profileId, family, render.color);
  const hotBlendMode = resolveVFXHotBlendMode(profileId);

  const phaseIdx = resolveVFXPhaseIndex(progress, DEFAULT_VFX_LAYERED_PHASES);
  const boundary = DEFAULT_VFX_LAYERED_PHASES[phaseIdx];
  const phaseT = Math.max(0, Math.min(1, (progress - boundary.start) / (boundary.end - boundary.start)));

  const frame =
    frameStackDepth < FRAME_STACK_CAPACITY
      ? FRAME_STACK[frameStackDepth]
      : { ...FRAME_STACK[0] };
  frame.entity = entity;
  frame.p = progress;
  frame.alpha = alpha;
  frame.size = size;
  frame.color = color;
  frame.rotation = rotation;
  frame.phase = boundary.id;
  frame.phaseT = phaseT;
  frame.palette = palette;
  frame.hotBlendMode = hotBlendMode;
  frame.context = context;

  frameStackDepth++;
  draw.save();
  try {
    drawEffect(draw, frame);
  } finally {
    draw.restore();
    frameStackDepth--;
  }
}
