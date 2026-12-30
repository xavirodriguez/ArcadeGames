export * from './core/types';
export * from './core/random';
export * from './design/recipe';
export * from './effects/primitives';
export * from './design/pack';
export * from './design/examplesPack';
export * from './design/racingPack';
export * from './design/racingExtraPack';
export * from './design/generator';
export * from './music';
export * from './core/analysis';
export * from './export/cues';
export * from './export/spritesheet';
export {
  RecipeValidationError,
  SoundRecipeValidationError,
  validateRecipe,
  assertValidRecipe,
  type RecipeValidationIssue,
} from './design/validator';
export {
  DEFAULT_SAMPLE_RATE,
  RENDER_VERSION,
  render,
  applyLoudnessNormalization,
  computeActiveRms,
  type NormalizationResult,
} from './core/render';
export { renderFinal, type RenderFinalResult } from './core/renderFinal';
export {
  canonicalJsonStringify,
  computeRecipeHash,
  encodeWav,
  readManifest,
  findOrphanWavs,
  type EncodeWavOptions,
} from './export/wav';

import path from 'node:path';
import fs from 'node:fs';
import {
  BgmManifestEntry,
  SoundRecipe,
  MusicRecipe,
  GenerateOptions,
  ManifestEntry,
  GenerateProgressEvent,
} from './core/types';
import {
  DEFAULT_SAMPLE_RATE,
  RENDER_VERSION,
  NormalizationResult,
} from './core/render';
import { renderFinal } from './core/renderFinal';
import { renderMusic } from './music/renderMusic';
import {
  encodeWav,
  writeManifest,
  recipeToManifestEntry,
  musicRecipeToManifestEntry,
  computeRecipeHash,
  readManifest,
  findOrphanWavs,
} from './export/wav';
import { sha256 } from './export/sha256';
import { canonicalJsonStringify } from './export/recipeHash';
import { RNG } from './core/random';
import { assertValidRecipe } from './design/validator';

export interface GenerateSoundResult extends NormalizationResult {
  file: string;
  hash: string;
  cached: boolean;
}

export interface GenerateSetResult {
  files: string[];
  entries: ManifestEntry[];
  renderedCount: number;
  cachedCount: number;
  orphans: string[];
}

export async function generateSoundDetailed(
  recipe: SoundRecipe,
  options: GenerateOptions = {}
): Promise<GenerateSoundResult> {
  assertValidRecipe(recipe);
  const out = options.outDir ?? './sounds';
  const sampleRate = options.sampleRate ?? DEFAULT_SAMPLE_RATE;
  const bitDepth = options.bitDepth ?? 16;
  const variants = Math.max(1, options.variants ?? 1);
  const baseSeed = options.seed ?? 42;

  const manifest = readManifest(out);
  const manifestMap = new Map<string, ManifestEntry>();
  if (manifest && Array.isArray(manifest.sounds)) {
    for (const entry of manifest.sounds) {
      manifestMap.set(entry.file, entry);
    }
  }

  let lastFile = '';
  let lastNorm: NormalizationResult = { gainDb: 0, limitedByPeak: false };
  let lastHash = '';
  let allCached = true;

  for (let v = 0; v < variants; v++) {
    const hash = computeRecipeHash(recipe, options, v);
    lastHash = hash;

    const suffix = variants > 1 ? `_${v + 1}` : '';
    const relFile = path.join(recipe.category, `${recipe.name}${suffix}.wav`).replace(/\\/g, '/');
    const file = path.join(out, relFile);

    const existingEntry =
      manifestMap.get(relFile) ??
      manifestMap.get(path.join(recipe.category, `${recipe.name}.wav`).replace(/\\/g, '/'));

    const isCacheHit =
      options.force !== true &&
      fs.existsSync(file) &&
      existingEntry &&
      existingEntry.hash === hash;

    if (isCacheHit && existingEntry) {
      lastFile = file;
      lastNorm = {
        gainDb: existingEntry.gainDb ?? 0,
        limitedByPeak: existingEntry.limitedByPeak ?? false,
      };
    } else {
      allCached = false;
      const { samples, norm } = await renderFinal(recipe, options, v);
      lastNorm = norm;

      const peakDb = options.targetRmsDb !== undefined ? undefined : (options.peakDb ?? -1);
      const soundSeed = new RNG(baseSeed).fork(v).fork('dither_seed').next();
      const wavBytes = encodeWav(samples, {
        sampleRate,
        bitDepth,
        peakDb,
        seed: soundSeed,
      });

      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, wavBytes);
      lastFile = file;
    }
  }

  return {
    file: lastFile,
    hash: lastHash,
    cached: allCached,
    ...lastNorm,
  };
}

export async function generateSound(
  recipe: SoundRecipe,
  options: GenerateOptions = {}
): Promise<string> {
  const detailed = await generateSoundDetailed(recipe, options);
  return detailed.file;
}

export async function generateSetDetailed(
  recipes: SoundRecipe[],
  options: GenerateOptions = {}
): Promise<GenerateSetResult> {
  const outDir = options.outDir ?? './sounds';
  const sampleRate = options.sampleRate ?? DEFAULT_SAMPLE_RATE;
  const bitDepth = options.bitDepth ?? 16;
  const variants = Math.max(1, options.variants ?? 1);
  const onProgress = options.onProgress;
  const files: string[] = [];
  const entries: ManifestEntry[] = [];
  const activeRelFiles = new Set<string>();
  const total = recipes.length;
  const startedAt = Date.now();
  let renderedCount = 0;
  let cachedCount = 0;

  const emit = (partial: Omit<GenerateProgressEvent, 'elapsedMs'>) => {
    if (!onProgress) return;
    onProgress({
      ...partial,
      elapsedMs: Date.now() - startedAt,
    });
  };

  for (let i = 0; i < recipes.length; i++) {
    const r = recipes[i];
    const index = i + 1;

    emit({
      index,
      total,
      name: r.name,
      category: r.category,
      phase: 'start',
    });

    const detailed = await generateSoundDetailed(r, options);
    files.push(detailed.file);

    if (detailed.cached) {
      cachedCount++;
    } else {
      renderedCount++;
    }

    const rel = path.relative(outDir, detailed.file).replace(/\\/g, '/');
    const baseRel =
      variants > 1
        ? path.join(r.category, `${r.name}.wav`).replace(/\\/g, '/')
        : rel;

    for (let v = 0; v < variants; v++) {
      const suffix = variants > 1 ? `_${v + 1}` : '';
      const vRel = path.join(r.category, `${r.name}${suffix}.wav`).replace(/\\/g, '/');
      activeRelFiles.add(vRel);
    }

    entries.push(
      recipeToManifestEntry(r, baseRel, variants, {
        hash: detailed.hash,
        gainDb: detailed.gainDb,
        limitedByPeak: detailed.limitedByPeak,
      })
    );

    emit({
      index,
      total,
      name: r.name,
      category: r.category,
      phase: 'done',
      file: detailed.file,
    });
  }

  if (options.manifest !== false) {
    writeManifest(outDir, sampleRate, entries, bitDepth);
  }

  const orphans = findOrphanWavs(outDir, activeRelFiles);

  return {
    files,
    entries,
    renderedCount,
    cachedCount,
    orphans,
  };
}

export async function generateSet(
  recipes: SoundRecipe[],
  options: GenerateOptions = {}
): Promise<string[]> {
  const detailed = await generateSetDetailed(recipes, options);
  return detailed.files;
}

export interface GenerateMusicSetResult {
  files: string[];
  entries: BgmManifestEntry[];
  renderedCount: number;
  cachedCount: number;
}

export interface AudioBundleInput {
  sfx?: SoundRecipe[];
  bgm?: MusicRecipe[];
}

export interface GenerateAudioBundleResult {
  sfx: GenerateSetResult;
  bgm: GenerateMusicSetResult;
  manifestPath?: string;
}

function computeMusicHash(recipe: MusicRecipe, options: GenerateOptions): string {
  const serializableTracks = (recipe.tracks ?? []).map((t) => ({
    name: t.name,
    layer: t.layer,
    pattern: t.pattern.toString(),
  }));
  const serializableSections = (recipe.sections ?? []).map((s) => ({
    id: s.id,
    bars: s.bars,
    tracks: s.tracks.map((t) => ({
      name: t.name,
      layer: t.layer,
      pattern: t.pattern.toString(),
    })),
  }));
  return sha256(
    canonicalJsonStringify({
      renderVersion: RENDER_VERSION,
      name: recipe.name,
      bpm: recipe.bpm,
      timeSignature: recipe.timeSignature,
      bars: recipe.bars,
      key: recipe.key,
      loop: recipe.loop,
      volume: recipe.volume,
      tags: recipe.tags,
      tracks: serializableTracks,
      sections: serializableSections,
      sampleRate: options.sampleRate ?? DEFAULT_SAMPLE_RATE,
      bitDepth: options.bitDepth ?? 16,
      seed: options.seed ?? 42,
    })
  );
}

/**
 * Renders a batch of {@link MusicRecipe} tracks to WAV files under `<outDir>/music/`
 * and optionally writes a manifest.json.
 */
export async function generateMusicSet(
  recipes: MusicRecipe[],
  options: GenerateOptions = {}
): Promise<GenerateMusicSetResult> {
  const outDir = options.outDir ?? './sounds';
  const sampleRate = options.sampleRate ?? DEFAULT_SAMPLE_RATE;
  const bitDepth = options.bitDepth ?? 16;
  const existingManifest = readManifest(outDir);
  const bgmMap = new Map<string, BgmManifestEntry>();
  if (existingManifest && Array.isArray(existingManifest.bgm)) {
    for (const entry of existingManifest.bgm) {
      bgmMap.set(entry.file, entry);
    }
  }

  const files: string[] = [];
  const entries: BgmManifestEntry[] = [];
  let renderedCount = 0;
  let cachedCount = 0;

  for (let i = 0; i < recipes.length; i++) {
    const recipe = recipes[i];
    const relFile = path.join('music', `${recipe.name}.wav`).replace(/\\/g, '/');
    const file = path.join(outDir, relFile);
    const hash = computeMusicHash(recipe, options);
    const existing = bgmMap.get(relFile);

    const isCacheHit =
      options.force !== true &&
      fs.existsSync(file) &&
      existing !== undefined &&
      existing.hash === hash;

    if (isCacheHit && existing) {
      cachedCount++;
      files.push(file);
      entries.push(musicRecipeToManifestEntry(recipe, relFile, existing.duration, { hash }));
      continue;
    }

    const rendered = await renderMusic(recipe, { ...options, sampleRate });
    const wavBytes = encodeWav(rendered.samples, {
      sampleRate: rendered.sampleRate,
      bitDepth,
      seed: options.seed ?? 42,
    });
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, wavBytes);
    renderedCount++;
    files.push(file);
    entries.push(
      musicRecipeToManifestEntry(recipe, relFile, rendered.exactDurationSeconds, { hash })
    );
  }

  if (options.manifest !== false) {
    writeManifest(outDir, sampleRate, existingManifest?.sounds ?? [], bitDepth, entries);
  }

  return { files, entries, renderedCount, cachedCount };
}

/**
 * Generates both SFX and BGM WAV assets and emits a unified `manifest.json`
 * containing `sounds` and `bgm` entries.
 */
export async function generateAudioBundle(
  bundle: AudioBundleInput,
  options: GenerateOptions = {}
): Promise<GenerateAudioBundleResult> {
  const outDir = options.outDir ?? './sounds';
  const sampleRate = options.sampleRate ?? DEFAULT_SAMPLE_RATE;
  const bitDepth = options.bitDepth ?? 16;

  const sfxRecipes = bundle.sfx ?? [];
  const bgmRecipes = bundle.bgm ?? [];

  const sfx = await generateSetDetailed(sfxRecipes, { ...options, manifest: false });
  const bgm = await generateMusicSet(bgmRecipes, { ...options, manifest: false });

  let manifestPath: string | undefined;
  if (options.manifest !== false) {
    manifestPath = writeManifest(outDir, sampleRate, sfx.entries, bitDepth, bgm.entries);
  }

  return { sfx, bgm, manifestPath };
}
