import type { SoundRecipe, MusicRecipe, GenerateOptions } from './types';
import { RNG } from './random';
import {
  DEFAULT_SAMPLE_RATE,
  applyLoudnessNormalization,
  render,
  type NormalizationResult,
} from './render';
import { renderMusic } from '../music/renderMusic';

export interface RenderFinalResult {
  samples: Float32Array;
  sampleRate: number;
  norm: NormalizationResult;
}

/**
 * Pure rendering pipeline: renders a sound or music recipe, applies loudness
 * normalization, and returns Float32Array samples without filesystem, path, or
 * manifest I/O.
 */
export async function renderFinal(
  recipe: SoundRecipe | MusicRecipe,
  options: GenerateOptions = {},
  variantIndex = 0
): Promise<RenderFinalResult> {
  const baseSeed = options.seed ?? 42;
  const rng = new RNG(baseSeed).fork(variantIndex);
  const sampleRate = options.sampleRate ?? DEFAULT_SAMPLE_RATE;

  let samples: Float32Array;
  if ('tracks' in recipe && Array.isArray((recipe as MusicRecipe).tracks)) {
    const res = await renderMusic(recipe as MusicRecipe, options);
    samples = res.samples;
  } else {
    samples = await render(recipe as SoundRecipe, options, rng);
  }

  const norm = applyLoudnessNormalization(
    samples,
    options.targetRmsDb,
    options.peakCeilingDb
  );

  if (options.targetRmsDb === undefined) {
    const peakDb = options.peakDb ?? -1;
    const peakLinear = Math.pow(10, peakDb / 20);
    let peak = 0;
    for (let i = 0; i < samples.length; i++) {
      const abs = Math.abs(samples[i]);
      if (abs > peak) peak = abs;
    }
    if (peak > 0) {
      const scale = peakLinear / peak;
      for (let i = 0; i < samples.length; i++) {
        samples[i] *= scale;
      }
    }
  }

  return {
    samples,
    sampleRate,
    norm,
  };
}
