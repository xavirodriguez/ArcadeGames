import { defineSound } from './recipe';
import {
  tone,
  noiseBurst,
  chord,
  arp,
  sequence,
} from '../effects/primitives';
import { SoundRecipe } from '../core/types';

const d = (
  name: string,
  category: SoundRecipe['category'],
  duration: number,
  layers: SoundRecipe['layers'],
  extra: Partial<SoundRecipe> = {}
): SoundRecipe =>
  defineSound(name, {
    category,
    duration,
    layers,
    variation: { pitch: 0.025, levelDb: 0.7, duration: 0.06 },
    ...extra,
  });

/**
 * Racing pack – engine loops, skids, impacts, and race UI stingers.
 * Designed for Out Run style racing games.
 */
export function racingPack(): SoundRecipe[] {
  return [
    // ── Movement ──────────────────────────────────────────────
    d(
      'engine_idle',
      'movement',
      0.5,
      [
        // Low-frequency engine rumble
        tone({ wave: 'sawtooth', startHz: 55, endHz: 48, level: -12, decay: 0.4, duration: 0.5 }),
        // Mid-range mechanical harmonics
        tone({ wave: 'square', startHz: 110, endHz: 96, level: -18, decay: 0.4, duration: 0.5 }),
        // Engine combustion noise
        noiseBurst({ level: -14, filter: [80, 900], decay: 0.4, duration: 0.45 }),
        // High-frequency valve/tappet noise
        noiseBurst({ level: -20, filter: [2000, 6000], decay: 0.36, duration: 0.42 }),
      ],
      { loop: true, tags: ['racing', 'engine'], bitcrush: 0.1 }
    ),
    d(
      'engine_rev',
      'movement',
      0.35,
      [
        // Rising pitch sweep simulating RPM increase
        tone({ wave: 'sawtooth', startHz: 80, endHz: 320, level: -9, decay: 0.3, duration: 0.35 }),
        // Harmonic sweep
        tone({ wave: 'square', startHz: 160, endHz: 640, level: -14, decay: 0.28, duration: 0.35 }),
        // Air intake noise
        noiseBurst({ level: -16, filter: [400, 4000], decay: 0.23, duration: 0.28 }),
      ],
      { tags: ['racing', 'engine', 'acceleration'] }
    ),
    d(
      'skid_loop',
      'movement',
      0.4,
      [
        // High-frequency tire friction noise
        noiseBurst({ level: -10, filter: [800, 4000], decay: 0.36, duration: 0.4 }),
        // Secondary friction layer
        noiseBurst({ level: -16, filter: [1200, 6000], decay: 0.33, duration: 0.38 }),
        // Tonal squeal component
        tone({ wave: 'sine', startHz: 1200, endHz: 1100, level: -18, decay: 0.35, duration: 0.4 }),
      ],
      { loop: true, tags: ['racing', 'tire', 'friction'] }
    ),
    d(
      'nitro_boost',
      'movement',
      0.6,
      [
        // Sub-bass impact
        tone({ wave: 'sine', startHz: 100, endHz: 40, level: -6, decay: 0.45, duration: 0.5 }),
        // Ascending whoosh
        tone({ wave: 'sawtooth', startHz: 400, endHz: 8000, level: -8, decay: 0.45, duration: 0.5 }),
        // High-frequency exhaust crackle
        noiseBurst({ level: -14, filter: [3000, 10000], decay: 0.38, duration: 0.42 }),
        // Mid-range propulsion tone
        tone({ wave: 'sawtooth', startHz: 220, endHz: 880, level: -12, decay: 0.45, duration: 0.5 }),
      ],
      { tags: ['racing', 'nitro', 'boost'] }
    ),
    d(
      'gear_shift',
      'movement',
      0.15,
      [
        // Mechanical click
        tone({ wave: 'square', startHz: 3500, endHz: 3000, level: -6, decay: 0.02, duration: 0.15 }),
        // Short frequency drop (engine revs drop on gear change)
        tone({ wave: 'sawtooth', startHz: 1500, endHz: 400, level: -10, decay: 0.08, duration: 0.1 }),
        // Gear mesh noise
        noiseBurst({ level: -18, filter: [1000, 5000], decay: 0.04, duration: 0.06 }),
      ],
      { tags: ['racing', 'gear', 'transmission'] }
    ),

    // ── Combat ──────────────────────────────────────────────
    d(
      'car_crash',
      'combat',
      0.45,
      [
        // Heavy sub-bass impact
        tone({ wave: 'sine', startHz: 120, endHz: 35, level: -5, decay: 0.3, duration: 0.35 }),
        // Broadband collision noise
        noiseBurst({ level: -6, filter: [100, 6000], decay: 0.3, duration: 0.35 }),
        // Metallic crunch
        noiseBurst({ level: -10, filter: [2000, 8000], decay: 0.18, duration: 0.22 }),
        // Debris scatter
        tone({ wave: 'square', startHz: 1800, endHz: 1200, level: -12, decay: 0.15, duration: 0.2 }),
      ],
      { tags: ['racing', 'crash', 'impact'] }
    ),
    d(
      'car_scrape',
      'combat',
      0.35,
      [
        // Friction scrape noise
        noiseBurst({ level: -11, filter: [500, 3000], decay: 0.3, duration: 0.35 }),
        // Grinding tonal component
        tone({ wave: 'sawtooth', startHz: 200, endHz: 180, level: -14, decay: 0.3, duration: 0.35 }),
        // Metallic sparks
        noiseBurst({ level: -16, filter: [4000, 9000], decay: 0.13, duration: 0.15 }),
      ],
      { tags: ['racing', 'scrape', 'friction'] }
    ),
    d(
      'car_explosion',
      'combat',
      1.0,
      [
        // Massive sub-bass detonation
        tone({ wave: 'sine', startHz: 150, endHz: 28, level: -2, decay: 0.7, duration: 0.8 }),
        // Initial blast noise
        noiseBurst({ level: -3, filter: [80, 8000], decay: 0.5, duration: 0.6 }),
        // Secondary debris
        noiseBurst({ level: -8, filter: [1000, 6000], decay: 0.35, duration: 0.4 }),
        // High-frequency shrapnel
        noiseBurst({ level: -12, filter: [4000, 10000], decay: 0.25, duration: 0.3 }),
        // Low rumble tail
        tone({ wave: 'sine', startHz: 60, endHz: 40, level: -10, decay: 0.7, duration: 0.8 }),
      ],
      { tags: ['racing', 'explosion', 'boss'] }
    ),

    // ── UI ──────────────────────────────────────────────
    d(
      'race_countdown',
      'ui',
      0.35,
      [
        // Three sequential beeps
        sequence(
          [
            { frequency: 880, stepDuration: 0.08, envelope: { attack: 0.002, decay: 0.06 } },
            { frequency: 0, stepDuration: 0.02, rest: true },
            { frequency: 660, stepDuration: 0.08, envelope: { attack: 0.002, decay: 0.06 } },
            { frequency: 0, stepDuration: 0.02, rest: true },
            { frequency: 523, stepDuration: 0.1, envelope: { attack: 0.002, decay: 0.08 } },
          ],
          { wave: 'square', level: -8 }
        ),
      ],
      { tags: ['racing', 'countdown', 'ui'] }
    ),
    d(
      'race_go',
      'ui',
      0.4,
      [
        // Triumphant tone
        tone({ wave: 'sine', startHz: 523, endHz: 784, level: -7, decay: 0.25, duration: 0.3 }),
        // Rising confirmation tone
        tone({ wave: 'sawtooth', startHz: 600, endHz: 1800, level: -9, decay: 0.2, duration: 0.25 }),
        // Impact click
        tone({ wave: 'square', startHz: 2800, endHz: 2400, level: -10, decay: 0.02, duration: 0.04 }),
      ],
      { tags: ['racing', 'start', 'ui'] }
    ),
    d(
      'checkpoint',
      'ui',
      0.3,
      [
        // Ascending arpeggio
        arp([392, 523, 659, 784], 0.06, { wave: 'sine', level: -9 }),
      ],
      { tags: ['racing', 'checkpoint', 'ui'] }
    ),
  ];
}
