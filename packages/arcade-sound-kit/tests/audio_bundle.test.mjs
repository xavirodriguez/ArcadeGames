import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { generateAudioBundle, readManifest } from '../dist/index.js';

test('generateAudioBundle writes SFX + BGM WAVs and unified manifest with caching', async () => {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ask-bundle-'));
  try {
    const bundle = {
      sfx: [
        {
          name: 'hit_heavy',
          category: 'combat',
          duration: 0.1,
          cooldownMs: 40,
          volume: 0.85,
          layers: [{ kind: 'tone', frequency: 150, envelope: { attack: 0.005, decay: 0.08, sustain: 0, release: 0.01 } }],
        },
      ],
      bgm: [
        {
          name: 'uruk_gates',
          bpm: 120,
          bars: 1,
          loop: true,
          volume: 0.45,
          tags: ['chapter1'],
          tracks: [
            {
              layer: { kind: 'tone', wave: 'sawtooth', level: 0.25 },
              pattern: () => [{ frequency: 146.83, stepDuration: 0.5 }],
            },
          ],
        },
      ],
    };

    const first = await generateAudioBundle(bundle, { outDir, sampleRate: 22050, seed: 7 });
    assert.equal(first.sfx.renderedCount, 1);
    assert.equal(first.bgm.renderedCount, 1);
    assert.ok(first.manifestPath && fs.existsSync(first.manifestPath));

    const manifest = readManifest(outDir);
    assert.ok(manifest);
    assert.equal(manifest.sounds.length, 1);
    assert.equal(manifest.sounds[0].cooldownMs, 40);
    assert.equal(manifest.bgm?.length, 1);
    assert.equal(manifest.bgm[0].file, 'music/uruk_gates.wav');
    assert.equal(manifest.bgm[0].bpm, 120);

    const second = await generateAudioBundle(bundle, { outDir, sampleRate: 22050, seed: 7 });
    assert.equal(second.sfx.cachedCount, 1);
    assert.equal(second.bgm.cachedCount, 1);
    assert.equal(second.bgm.renderedCount, 0);
  } finally {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
});
