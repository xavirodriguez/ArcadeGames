import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveEnvelope, DEFAULT_ENVELOPE, ATTACK_OVERRIDES } from '../dist/core/renderers/envelopeDefaults.js';

test('envelope defaults: noise defaults to 0.001s attack (regression guard)', () => {
  const noiseLayer = { kind: 'noise', level: -12, duration: 0.1 };
  const env = resolveEnvelope(noiseLayer);
  assert.equal(env.attack, 0.001, 'noise without explicit envelope must use 0.001s attack');
  assert.equal(env.decay, DEFAULT_ENVELOPE.decay);
  assert.equal(env.sustain, DEFAULT_ENVELOPE.sustain);
  assert.equal(env.release, DEFAULT_ENVELOPE.release);
});

test('envelope defaults: whoosh remains 0.005s attack', () => {
  const whooshLayer = { kind: 'whoosh', level: -12, duration: 0.3 };
  const env = resolveEnvelope(whooshLayer);
  assert.equal(env.attack, 0.005, 'whoosh must keep 0.005s attack');
});

test('envelope defaults: click stays 0.001s attack', () => {
  const clickLayer = { kind: 'click', level: -10, frequency: 2000 };
  const env = resolveEnvelope(clickLayer);
  assert.equal(env.attack, 0.001, 'click must keep 0.001s attack');
});

test('envelope defaults: tone and chord use generic 0.005s attack', () => {
  const toneLayer = { kind: 'tone', level: -8, frequency: 440 };
  const chordLayer = { kind: 'chord', level: -8, frequencies: [261.63, 329.63, 392.0] };

  assert.equal(resolveEnvelope(toneLayer).attack, 0.005);
  assert.equal(resolveEnvelope(chordLayer).attack, 0.005);
});

test('envelope defaults: explicit envelope overrides layer default', () => {
  const layer = {
    kind: 'noise',
    level: -12,
    duration: 0.1,
    envelope: { attack: 0.02, decay: 0.1, sustain: 0.5, release: 0.05 }
  };
  const env = resolveEnvelope(layer);
  assert.equal(env.attack, 0.02);
  assert.equal(env.decay, 0.1);
  assert.equal(env.sustain, 0.5);
  assert.equal(env.release, 0.05);
});

test('ATTACK_OVERRIDES registry contains all layer kinds with special attack', () => {
  // Ensure registry completeness for future maintainers
  assert.ok('noise' in ATTACK_OVERRIDES, 'noise must be present in ATTACK_OVERRIDES');
  assert.ok('whoosh' in ATTACK_OVERRIDES, 'whoosh must be present in ATTACK_OVERRIDES');
  assert.ok('click' in ATTACK_OVERRIDES, 'click must be present in ATTACK_OVERRIDES');
  assert.equal(ATTACK_OVERRIDES.noise, 0.001);
  assert.equal(ATTACK_OVERRIDES.whoosh, 0.005);
  assert.equal(ATTACK_OVERRIDES.click, 0.001);
});