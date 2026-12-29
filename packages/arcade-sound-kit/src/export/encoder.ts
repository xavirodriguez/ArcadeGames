import { WaveFile } from 'wavefile';
import { DEFAULT_SAMPLE_RATE } from '../core/render';
import { RNG } from '../core/random';
export { canonicalJsonStringify, computeRecipeHash } from './recipeHash';

export interface EncodeWavOptions {
  sampleRate?: number;
  bitDepth?: 16 | 32;
  peakDb?: number;
  seed?: number;
}

/**
 * Pure WAV encoder: converts Float32Array samples to a mono PCM WAV Uint8Array buffer
 * with optional peak normalization and TPDF dither. Pure in-memory operation (no I/O).
 */
export function encodeWav(
  samples: Float32Array,
  options: EncodeWavOptions = {}
): Uint8Array {
  const sampleRate = options.sampleRate ?? DEFAULT_SAMPLE_RATE;
  const bitDepth = options.bitDepth ?? 16;
  const peakDb = options.peakDb;
  const seed = options.seed ?? 42;

  let gain = 1;
  if (peakDb !== undefined && peakDb !== null) {
    let peak = 0;
    for (const x of samples) peak = Math.max(peak, Math.abs(x));
    const target = Math.pow(10, peakDb / 20);
    gain = peak > 0 ? target / peak : 1;
  }

  const wav = new WaveFile();

  if (bitDepth === 32) {
    const out = new Float32Array(samples.length);
    for (let i = 0; i < samples.length; i++) out[i] = samples[i] * gain;
    wav.fromScratch(1, sampleRate, '32f', [out]);
  } else {
    // 16-bit signed PCM with TPDF dither
    const ditherRng = new RNG(seed).fork('tpdf_dither');
    const out = new Int16Array(samples.length);
    for (let i = 0; i < samples.length; i++) {
      const scaled = samples[i] * gain;
      const ditherLsb = ditherRng.next() - ditherRng.next();
      const lsbScale = scaled < 0 ? 0x8000 : 0x7fff;
      const ditheredLsb = scaled * lsbScale + ditherLsb;
      const clampedInt16 = Math.max(-0x8000, Math.min(0x7fff, Math.round(ditheredLsb)));
      out[i] = clampedInt16;
    }
    wav.fromScratch(1, sampleRate, '16', [out]);
  }

  return wav.toBuffer();
}
