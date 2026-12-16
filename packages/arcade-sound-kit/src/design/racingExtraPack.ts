import { definePackSound as d } from './recipe';
import {
  tone,
  noiseBurst,
  click,
  zap,
  subBoom,
  chord,
  sequence,
} from '../effects/primitives';
import { SoundRecipe } from '../core/types';

const whooshLayer = (level: number, startHz: number, endHz: number, duration: number) => ({
  kind: 'whoosh' as const,
  level,
  duration,
  pitch: { startHz, endHz },
  filter: { type: 'bandpass' as const, minHz: 300, maxHz: 8000 },
  envelope: { attack: 0.01, decay: duration, release: 0.0 },
});

const clickLayer = (level: number, frequency: number) => ({
  kind: 'click' as const,
  level,
  frequency,
  duration: 0.045,
  envelope: { attack: 0.001, decay: 0.02, release: 0.02 },
});

const zapLayer = (level: number, startHz: number, endHz: number, duration: number) => ({
  kind: 'zap' as const,
  level,
  duration,
  pitch: { startHz, endHz, curve: 'exponential' as const },
  envelope: { attack: 0.005, decay: duration, release: 0.005 },
});

const subBoomLayer = (level: number, startHz: number, endHz: number, duration: number) => ({
  kind: 'subBoom' as const,
  level,
  duration,
  pitch: { startHz, endHz, curve: 'exponential' as const },
  wave: 'sine' as const,
  envelope: { attack: 0.005, decay: duration, release: 0.005 },
});

const chordLayer = (frequencies: number[], level: number, duration: number) => ({
  kind: 'chord' as const,
  frequencies,
  level,
  duration,
  wave: 'sine' as const,
  envelope: { attack: 0.005, decay: duration, release: 0.005 },
});

export function racingExtraPack(): SoundRecipe[] {
  return [
    // ── Colisiones ──────────────────────────────────────────
    d('car_hit_car', 'combat', 0.2, [
      clickLayer(-6, 1800),
      noiseBurst({ level: -10, filter: [400, 4000], decay: 0.12, duration: 0.15 }),
      subBoomLayer(-12, 90, 50, 0.12),
    ], { tags: ['racing', 'collision', 'car'] }),

    d('car_hit_wall', 'combat', 0.22, [
      clickLayer(-5, 2200),
      noiseBurst({ level: -9, filter: [300, 5000], decay: 0.15, duration: 0.18 }),
      subBoomLayer(-13, 80, 40, 0.15),
    ], { tags: ['racing', 'collision', 'wall'] }),

    d('car_scrape_wall', 'combat', 0.4, [
      noiseBurst({ level: -12, filter: [600, 3500], decay: 0.38, duration: 0.4 }),
      noiseBurst({ level: -16, filter: [1800, 6000], decay: 0.35, duration: 0.38 }),
    ], { loop: true, tags: ['racing', 'friction', 'wall'] }),

    // ── Superficie ──────────────────────────────────────────
    d('off_track_grass', 'movement', 0.45, [
      noiseBurst({ level: -14, filter: [200, 1200], decay: 0.42, duration: 0.45 }),
      noiseBurst({ level: -18, filter: [800, 2500], decay: 0.4, duration: 0.43 }),
    ], { loop: true, tags: ['racing', 'surface', 'grass'] }),

    d('surface_change', 'movement', 0.15, [
      whooshLayer(-12, 400, 1200, 0.15),
      clickLayer(-16, 2000),
    ], { tags: ['racing', 'surface'] }),

    // ── Vueltas / progreso ──────────────────────────────────
    d('lap_complete', 'progression', 0.35, [
      chordLayer([392, 523, 659], -9, 0.2),
      zapLayer(-12, 600, 1200, 0.25),
      clickLayer(-16, 2800),
    ], { tags: ['racing', 'lap', 'reward'] }),

    d('best_lap', 'progression', 0.45, [
      chordLayer([523, 659, 784, 1047], -8, 0.3),
      zapLayer(-11, 700, 1500, 0.3),
      clickLayer(-16, 3200),
    ], { tags: ['racing', 'lap', 'best'] }),

    d('final_lap', 'ui', 0.6, [
      chordLayer([330, 415, 523], -9, 0.25),
      zapLayer(-11, 500, 1100, 0.35),
      subBoomLayer(-13, 100, 50, 0.3),
    ], { tags: ['racing', 'lap', 'warning'] }),

    // ── UI / carrera ───────────────────────────────────────
    d('race_finished', 'ui', 1.1, [
      chordLayer([523, 659, 784, 1047], -7, 0.6),
      zapLayer(-10, 600, 1400, 0.5),
      subBoomLayer(-12, 120, 40, 0.6),
      clickLayer(-16, 3000),
    ], { tags: ['racing', 'state', 'finish'] }),

    d('position_up', 'ui', 0.12, [
      tone({ wave: 'sine', startHz: 700, endHz: 1100, level: -11, decay: 0.08 }),
      clickLayer(-16, 2600),
    ], { tags: ['racing', 'position', 'up'] }),

    d('position_down', 'ui', 0.12, [
      tone({ wave: 'sine', startHz: 600, endHz: 350, level: -11, decay: 0.08 }),
      clickLayer(-16, 2400),
    ], { tags: ['racing', 'position', 'down'] }),

    d('countdown_beep', 'ui', 0.08, [
      tone({ wave: 'square', startHz: 880, endHz: 880, level: -12, decay: 0.06 }),
      clickLayer(-16, 3000),
    ], { tags: ['racing', 'countdown'] }),

    // ── Motor ───────────────────────────────────────────────
    d('engine_start', 'movement', 0.5, [
      whooshLayer(-10, 80, 600, 0.5),
      subBoomLayer(-11, 60, 30, 0.3),
      tone({ wave: 'sawtooth', startHz: 55, endHz: 48, level: -18, decay: 0.4 }),
    ], { tags: ['racing', 'engine', 'start'] }),

    d('engine_stop', 'movement', 0.4, [
      whooshLayer(-12, 400, 80, 0.4),
      subBoomLayer(-13, 80, 30, 0.3),
    ], { tags: ['racing', 'engine', 'stop'] }),

    d('turbo_activate', 'movement', 0.35, [
      zapLayer(-9, 400, 2000, 0.25),
      whooshLayer(-11, 300, 4000, 0.3),
      clickLayer(-15, 3500),
    ], { tags: ['racing', 'nitro', 'boost'] }),
  ];
}

export default racingExtraPack();
