import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLI_PATH = path.resolve(__dirname, '../dist/cli.js');

test('ask-generate CLI loads both .cjs and .mjs recipe files without ESM/CJS file:// error', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ask-cli-esm-cjs-'));
  try {
    const cjsFile = path.join(tmpDir, 'recipes.cjs');
    const mjsFile = path.join(tmpDir, 'recipes.mjs');
    const musicCjsFile = path.join(tmpDir, 'music.cjs');
    const outCjs = path.join(tmpDir, 'out-cjs');
    const outMjs = path.join(tmpDir, 'out-mjs');

    fs.writeFileSync(
      cjsFile,
      `module.exports = [
        {
          name: 'punch_cjs',
          category: 'combat',
          duration: 0.08,
          cooldownMs: 45,
          volume: 0.9,
          pitchRange: 0.05,
          layers: [{ kind: 'tone', frequency: 220, envelope: { attack: 0.005, decay: 0.06, sustain: 0, release: 0.01 } }]
        }
      ];\n`
    );

    fs.writeFileSync(
      musicCjsFile,
      `module.exports = [
        {
          name: 'theme_cjs',
          bpm: 120,
          bars: 1,
          loop: true,
          volume: 0.6,
          tracks: [
            {
              layer: { kind: 'tone', wave: 'square', level: 0.3 },
              pattern: () => [{ frequency: 220, stepDuration: 0.25 }]
            }
          ]
        }
      ];\n`
    );

    fs.writeFileSync(
      mjsFile,
      `export default {
        sfx: [
          {
            name: 'slash_mjs',
            category: 'combat',
            duration: 0.08,
            cooldownMs: 50,
            layers: [{ kind: 'noise', filter: { type: 'bandpass', minHz: 1200, q: 2 }, envelope: { attack: 0.005, decay: 0.05, sustain: 0, release: 0.01 } }]
          }
        ],
        bgm: [
          {
            name: 'boss_mjs',
            bpm: 140,
            bars: 1,
            loop: true,
            tracks: [
              {
                layer: { kind: 'tone', wave: 'triangle', level: 0.4 },
                pattern: () => [{ frequency: 110, stepDuration: 0.25 }]
              }
            ]
          }
        ]
      };\n`
    );

    execFileSync(process.execPath, [CLI_PATH, 'generate', cjsFile, '--music', musicCjsFile, '--out', outCjs, '--quiet'], {
      stdio: 'pipe',
    });

    const cjsManifest = JSON.parse(fs.readFileSync(path.join(outCjs, 'manifest.json'), 'utf8'));
    assert.equal(cjsManifest.sounds.length, 1);
    assert.equal(cjsManifest.sounds[0].name, 'punch_cjs');
    assert.equal(cjsManifest.sounds[0].cooldownMs, 45);
    assert.equal(cjsManifest.sounds[0].volume, 0.9);
    assert.equal(cjsManifest.sounds[0].pitchRange, 0.05);
    assert.equal(cjsManifest.bgm.length, 1);
    assert.equal(cjsManifest.bgm[0].name, 'theme_cjs');
    assert.equal(cjsManifest.bgm[0].volume, 0.6);
    assert.ok(fs.existsSync(path.join(outCjs, cjsManifest.sounds[0].file)));
    assert.ok(fs.existsSync(path.join(outCjs, cjsManifest.bgm[0].file)));

    execFileSync(process.execPath, [CLI_PATH, 'generate', mjsFile, '--out', outMjs, '--quiet'], {
      stdio: 'pipe',
    });

    const mjsManifest = JSON.parse(fs.readFileSync(path.join(outMjs, 'manifest.json'), 'utf8'));
    assert.equal(mjsManifest.sounds.length, 1);
    assert.equal(mjsManifest.sounds[0].name, 'slash_mjs');
    assert.equal(mjsManifest.sounds[0].cooldownMs, 50);
    assert.equal(mjsManifest.bgm.length, 1);
    assert.equal(mjsManifest.bgm[0].name, 'boss_mjs');
    assert.ok(fs.existsSync(path.join(outMjs, mjsManifest.sounds[0].file)));
    assert.ok(fs.existsSync(path.join(outMjs, mjsManifest.bgm[0].file)));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
