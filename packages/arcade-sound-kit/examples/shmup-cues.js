const { defineSound, layers, tone, noiseBurst, sequence } = require('../dist');

/**
 * Vertical Shmup v1.0 cue recipes — deterministic procedural SFX.
 * All recipes pass `validateRecipe` (envelope time <= layer duration + 0.01s)
 * and use kit primitives only (tone/noise/sequence). No FM/YM2612, no soundtrack.
 */

module.exports = [
  // ── Player shot (high-frequency, low cooldown) ──────────────────────────
  defineSound('shmup_shot', {
    category: 'combat',
    duration: 0.14,
    variation: { pitch: 0.05, levelDb: 0.5, duration: 0.02 },
    tags: ['shmup', 'player', 'weapon'],
    layers: layers(
      tone({ wave: 'triangle', startHz: 1400, endHz: 520, level: -7, decay: 0.1, duration: 0.14 }),
      noiseBurst({ level: -19, filter: [1800, 8000], decay: 0.03, duration: 0.06 })
    ),
  }),

  // ── Player death (ship lost) ────────────────────────────────────────────
  defineSound('shmup_death', {
    category: 'combat',
    duration: 0.9,
    variation: { pitch: 0.03, levelDb: 0.5, duration: 0.05 },
    tags: ['shmup', 'death', 'player'],
    layers: layers(
      tone({ wave: 'sine', startHz: 140, endHz: 48, level: -6, decay: 0.8, duration: 0.85 }),
      noiseBurst({ level: -6, filter: [80, 4200], decay: 0.55, duration: 0.7 }),
      tone({ wave: 'sawtooth', startHz: 900, endHz: 120, level: -9, decay: 0.4, duration: 0.45 })
    ),
  }),

  // ── Graze tick (near-miss reward, short) ────────────────────────────────
  defineSound('shmup_graze', {
    category: 'progression',
    duration: 0.12,
    variation: { pitch: 0.12, levelDb: 0.3, duration: 0.01 },
    tags: ['shmup', 'graze', 'reward'],
    layers: layers(
      tone({ wave: 'sine', startHz: 900, endHz: 1350, level: -12, decay: 0.06, duration: 0.12 }),
      noiseBurst({ level: -16, filter: [3500, 7000], decay: 0.03, duration: 0.05 })
    ),
  }),

  // ── Bomb (screen clear) ─────────────────────────────────────────────────
  defineSound('shmup_bomb', {
    category: 'combat',
    duration: 0.7,
    variation: { pitch: 0.03, levelDb: 0.5, duration: 0.05 },
    tags: ['shmup', 'bomb', 'explosion'],
    layers: layers(
      tone({ wave: 'sine', startHz: 150, endHz: 38, level: -4, decay: 0.55, duration: 0.6 }),
      noiseBurst({ level: -4, filter: [80, 4200], decay: 0.5, duration: 0.6 }),
      tone({ wave: 'triangle', startHz: 110, endHz: 165, level: -14, decay: 0.45, duration: 0.5 })
    ),
  }),

  // ── Deathbomb save (cancel lethal hit) ──────────────────────────────────
  defineSound('shmup_deathbomb', {
    category: 'combat',
    duration: 0.5,
    variation: { pitch: 0.04, levelDb: 0.5, duration: 0.05 },
    tags: ['shmup', 'deathbomb', 'save'],
    layers: layers(
      tone({ wave: 'sawtooth', startHz: 2400, endHz: 900, level: -7, decay: 0.3, duration: 0.35 }),
      tone({ wave: 'sine', startHz: 523, endHz: 784, level: -11, decay: 0.28, duration: 0.32 }),
      noiseBurst({ level: -16, filter: [2000, 7000], decay: 0.14, duration: 0.2 })
    ),
  }),

  // ── Extend (extra life granted) ─────────────────────────────────────────
  defineSound('shmup_extend', {
    category: 'progression',
    duration: 0.4,
    variation: { pitch: 0.03, levelDb: 0.5, duration: 0.05 },
    tags: ['shmup', 'extend', 'reward'],
    layers: layers(
      sequence(
        [
          { frequency: 523.25, stepDuration: 0.08 },
          { frequency: 659.25, stepDuration: 0.08 },
          { frequency: 783.99, stepDuration: 0.08 },
          { frequency: 1046.50, stepDuration: 0.16 }
        ],
        { wave: 'triangle', level: -8 }
      )
    ),
  }),

  // ── Boss warning (stage entering BOSS section) ──────────────────────────
  defineSound('shmup_warning', {
    category: 'ui',
    duration: 0.95,
    variation: { pitch: 0.02, levelDb: 0.4, duration: 0.05 },
    tags: ['shmup', 'boss', 'warning'],
    layers: layers(
      tone({ wave: 'sine', startHz: 100, endHz: 38, level: -5, decay: 0.8, duration: 0.85 }),
      tone({ wave: 'sawtooth', startHz: 280, endHz: 65, level: -11, decay: 0.6, duration: 0.7 }),
      noiseBurst({ level: -16, filter: [250, 1600], decay: 0.6, duration: 0.7 }),
      tone({ wave: 'sine', startHz: 110, endHz: 138, level: -14, decay: 0.45, duration: 0.55 })
    ),
  }),

  // ── Stage clear (section captured) ──────────────────────────────────────
  defineSound('shmup_stage_clear', {
    category: 'ui',
    duration: 0.6,
    variation: { pitch: 0.02, levelDb: 0.5, duration: 0.05 },
    tags: ['shmup', 'stage', 'clear'],
    layers: layers(
      sequence(
        [
          { frequency: 523.25, stepDuration: 0.1 },
          { frequency: 659.25, stepDuration: 0.1 },
          { frequency: 783.99, stepDuration: 0.1 },
          { frequency: 1046.50, stepDuration: 0.2 }
        ],
        { wave: 'triangle', level: -8 }
      )
    ),
  }),
];
