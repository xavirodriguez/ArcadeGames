import { LayerSpec } from '../types';

/**
 * Default ADSR envelope values shared across renderers.
 * Centralized to avoid duplication and ensure consistency.
 */
export const DEFAULT_ENVELOPE = {
  /** Default attack time in seconds */
  attack: 0.005,
  /** Default decay time in seconds */
  decay: 0.08,
  /** Default sustain level (0-1) */
  sustain: 0,
  /** Default release time in seconds */
  release: 0.01,
} as const;

/**
 * Attack time overrides for specific layer kinds.
 * Used when layer has no explicit attack value.
 */
export const ATTACK_OVERRIDES: Partial<Record<LayerSpec['kind'], number>> = {
  click: 0.001,
  noise: 0.001,
  whoosh: 0.005,
  // 'tone' and 'chord' use default 0.005
};

/**
 * Get the default attack time for a layer, considering its kind.
 * @param layer - The layer specification
 * @returns The default attack time in seconds
 */
export function getDefaultAttack(layer: LayerSpec): number {
  if (layer.kind && ATTACK_OVERRIDES[layer.kind] !== undefined) {
    return ATTACK_OVERRIDES[layer.kind]!;
  }
  return DEFAULT_ENVELOPE.attack;
}

/**
 * Get the complete default envelope for a layer.
 * @param layer - The layer specification
 * @returns Object with attack, decay, sustain, release defaults
 */
export function getDefaultEnvelope(layer: LayerSpec): Readonly<{
  attack: number;
  decay: number;
  sustain: number;
  release: number;
}> {
  return {
    attack: getDefaultAttack(layer),
    decay: DEFAULT_ENVELOPE.decay,
    sustain: DEFAULT_ENVELOPE.sustain,
    release: DEFAULT_ENVELOPE.release,
  };
}

/**
 * Apply envelope defaults to a layer's envelope spec, returning resolved values.
 * @param layer - The layer specification
 * @returns Resolved envelope values with defaults applied
 */
export function resolveEnvelope(layer: LayerSpec): {
  attack: number;
  decay: number;
  sustain: number;
  release: number;
} {
  const defaults = getDefaultEnvelope(layer);
  return {
    attack: layer.envelope?.attack ?? defaults.attack,
    decay: layer.envelope?.decay ?? defaults.decay,
    sustain: layer.envelope?.sustain ?? defaults.sustain,
    release: layer.envelope?.release ?? defaults.release,
  };
}