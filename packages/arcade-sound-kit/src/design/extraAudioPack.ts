import { definePackSound as d } from './recipe';
import {
  tone,
  noiseBurst,
  whoosh,
  sequence,
} from '../effects/primitives';
import { SoundRecipe } from '../core/types';

const subBoomLayer = (level: number, startHz: number, endHz: number, duration: number) => ({
  kind: 'subBoom' as const,
  level,
  duration,
  pitch: { startHz, endHz, curve: 'exponential' as const },
  wave: 'sine' as const,
  envelope: { attack: 0.005, decay: duration, release: 0.005 },
});

const whooshLayer = (level: number, startHz: number, endHz: number, duration: number) => ({
  kind: 'whoosh' as const,
  level,
  duration,
  pitch: { startHz, endHz },
  filter: { type: 'bandpass' as const, minHz: 300, maxHz: 8000 },
  envelope: { attack: 0.01, decay: duration, release: 0.0 },
});

const chordLayer = (frequencies: number[], level: number, duration: number) => ({
  kind: 'chord' as const,
  frequencies,
  level,
  duration,
  wave: 'sine' as const,
  envelope: { attack: 0.005, decay: duration, release: 0.005 },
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

export function extraAudioPack(): SoundRecipe[] {
  return [
    d('launch', 'movement', 0.18, [
      zapLayer(-9, 320, 1300, 0.16),
      clickLayer(-15, 2600),
    ], { tags: ['arkanoid', 'launch', 'ball'], variation: { pitch: 0.03, levelDb: 0.5, duration: 0.04 } }),

    d('level_up', 'progression', 0.58, [
      sequence([
        { frequency: 523.25, stepDuration: 0.09, envelope: { attack: 0.002, decay: 0.07 } },
        { frequency: 659.25, stepDuration: 0.09, envelope: { attack: 0.002, decay: 0.07 } },
        { frequency: 783.99, stepDuration: 0.09, envelope: { attack: 0.002, decay: 0.07 } },
        { frequency: 1046.50, stepDuration: 0.31, envelope: { attack: 0.002, decay: 0.29 } },
      ], { wave: 'triangle', level: -8 }),
      clickLayer(-16, 3200),
    ], { tags: ['arkanoid', 'reward', 'jingle'] }),

    d('pulse', 'movement', 0.34, [
      tone({ wave: 'sine', startHz: 440, endHz: 880, level: -10, decay: 0.3 }),
      whooshLayer(-16, 220, 2200, 0.35),
    ], { tags: ['echorunner', 'sonar', 'pulse'] }),

    d('drown', 'movement', 0.46, [
      noiseBurst({ level: -7, filter: [120, 900], decay: 0.4, duration: 0.43 }),
      subBoomLayer(-10, 90, 32, 0.36),
      clickLayer(-16, 1400),
    ], { tags: ['frogger', 'water', 'death'] }),

    d('goal', 'progression', 0.42, [
      chordLayer([392, 523, 659], -9, 0.28),
      zapLayer(-13, 660, 1320, 0.24),
      clickLayer(-16, 3000),
    ], { tags: ['frogger', 'reward', 'goal'] }),

    d('item_pickup', 'progression', 0.18, [
      chordLayer([523, 784], -11, 0.15),
      clickLayer(-15, 4200),
    ], { tags: ['hitandrun', 'reward', 'pickup'] }),

    d('wave_clear', 'ui', 0.48, [
      chordLayer([330, 415, 523], -10, 0.26),
      zapLayer(-13, 700, 1600, 0.28),
      clickLayer(-16, 2800),
    ], { tags: ['hitandrun', 'state', 'wave'] }),

    d('emp_blast', 'combat', 0.55, [
      noiseBurst({ level: -6, filter: [200, 6000], decay: 0.45, duration: 0.48 }),
      zapLayer(-8, 1800, 120, 0.46),
      subBoomLayer(-11, 140, 40, 0.41),
      clickLayer(-14, 3500),
    ], { tags: ['spaceinvaders', 'emp', 'special'] }),

    d('level_complete', 'ui', 0.9, [
      sequence([
        { frequency: 523.25, stepDuration: 0.1, envelope: { attack: 0.003, decay: 0.08 } },
        { frequency: 659.25, stepDuration: 0.1, envelope: { attack: 0.003, decay: 0.08 } },
        { frequency: 783.99, stepDuration: 0.1, envelope: { attack: 0.003, decay: 0.08 } },
        { frequency: 1046.50, stepDuration: 0.15, envelope: { attack: 0.003, decay: 0.13 } },
        { frequency: 1318.51, stepDuration: 0.45, envelope: { attack: 0.003, decay: 0.43 } },
      ], { wave: 'triangle', level: -7 }),
      chordLayer([523, 659, 784, 1047], -12, 0.66),
      clickLayer(-16, 3000),
    ], { tags: ['shmup', 'state', 'level', 'fanfare'] }),
  ];
}

export default extraAudioPack();
