import { sha256 } from './sha256';
import { SoundRecipe, GenerateOptions } from '../core/types';
import { DEFAULT_SAMPLE_RATE, RENDER_VERSION } from '../core/render';
import { RNG } from '../core/random';

function isObjectRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

/**
 * Deterministically stringifies an object with keys sorted alphabetically.
 */
export function canonicalJsonStringify(obj: unknown): string {
  if (obj === null || typeof obj !== 'object') {
    return JSON.stringify(obj);
  }
  if (Array.isArray(obj)) {
    return '[' + obj.map((item) => canonicalJsonStringify(item)).join(',') + ']';
  }
  if (isObjectRecord(obj)) {
    const keys = Object.keys(obj).sort();
    const entries: string[] = [];
    for (const key of keys) {
      const val = obj[key];
      if (val !== undefined) {
        entries.push(JSON.stringify(key) + ':' + canonicalJsonStringify(val));
      }
    }
    return '{' + entries.join(',') + '}';
  }
  return JSON.stringify(obj);
}

/**
 * Computes a SHA-256 hash for a recipe given all render options.
 */
export function computeRecipeHash(
  recipe: SoundRecipe,
  options: GenerateOptions,
  variantIndex = 0
): string {
  const payload = {
    renderVersion: RENDER_VERSION,
    recipe,
    variantIndex,
    sampleRate: options.sampleRate ?? DEFAULT_SAMPLE_RATE,
    seed: new RNG(options.seed ?? 42).fork(variantIndex).fork('variant_seed').next(),
    targetRmsDb: options.targetRmsDb,
    peakCeilingDb: options.peakCeilingDb,
    peakDb: options.peakDb,
    bitDepth: options.bitDepth ?? 16,
    arcadeColor: options.arcadeColor ?? false,
    variants: options.variants ?? 1,
  };
  const str = canonicalJsonStringify(payload);
  return sha256(str);
}
