import { LayerSpec } from '../types';
import { LayerRendererContext } from './types';
import { resolveEnvelope } from './envelopeDefaults';

function dbToLinear(db: number): number {
  return Math.pow(10, db / 20);
}

export interface ResolvedLayerTiming {
  at: number;
  dur: number;
  gainLinear: number;
  attack: number;
  decay: number;
  sustain: number;
  release: number;
  sampleStart: number;
  sampleEnd: number;
}

/**
 * Resolves level, timing, gain and ADSR values shared by tonal and noise layers.
 * Keeps jitter application in one place so both renderers stay deterministic.
 */
export function resolveLayerTiming(
  samples: Float32Array,
  l: LayerSpec,
  ctx: LayerRendererContext,
  defaultLevel: number
): ResolvedLayerTiming {
  const { sampleRate, durJitter, levelJitter } = ctx;
  const levelVal = (l.level ?? defaultLevel) + levelJitter;

  const at = l.start ?? 0;
  const dur = Math.max(0.01, (l.duration ?? 0.1) * durJitter);
  const gainLinear = dbToLinear(levelVal);

  const { attack, decay, sustain, release } = resolveEnvelope(l);

  const sampleStart = Math.floor(at * sampleRate);
  const sampleEnd = Math.min(
    samples.length,
    Math.floor((at + dur + release) * sampleRate)
  );

  return {
    at,
    dur,
    gainLinear,
    attack,
    decay,
    sustain,
    release,
    sampleStart,
    sampleEnd,
  };
}
