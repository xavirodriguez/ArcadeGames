/**
 * Shared layer-factory helpers for declarative sound packs.
 *
 * Each helper returns a fully-specified layer object (kind, level, duration,
 * pitch/filter/wave defaults and envelope) so individual pack recipes stay
 * concise and visually consistent. Packs must import these instead of
 * re-declaring local copies: duplicated helper blocks are tracked by the
 * duplication ratchet (`pnpm run check:duplication`).
 *
 * Internal module: intentionally not re-exported from the package index.
 */

export const subBoomLayer = (level: number, startHz: number, endHz: number, duration: number) => ({
  kind: 'subBoom' as const,
  level,
  duration,
  pitch: { startHz, endHz, curve: 'exponential' as const },
  wave: 'sine' as const,
  envelope: { attack: 0.005, decay: duration, release: 0.005 },
});

export const whooshLayer = (level: number, startHz: number, endHz: number, duration: number) => ({
  kind: 'whoosh' as const,
  level,
  duration,
  pitch: { startHz, endHz },
  filter: { type: 'bandpass' as const, minHz: 300, maxHz: 8000 },
  envelope: { attack: 0.01, decay: duration, release: 0.0 },
});

export const chordLayer = (frequencies: number[], level: number, duration: number) => ({
  kind: 'chord' as const,
  frequencies,
  level,
  duration,
  wave: 'sine' as const,
  envelope: { attack: 0.005, decay: duration, release: 0.005 },
});

export const clickLayer = (level: number, frequency: number) => ({
  kind: 'click' as const,
  level,
  frequency,
  duration: 0.045,
  envelope: { attack: 0.001, decay: 0.02, release: 0.02 },
});

export const zapLayer = (level: number, startHz: number, endHz: number, duration: number) => ({
  kind: 'zap' as const,
  level,
  duration,
  pitch: { startHz, endHz, curve: 'exponential' as const },
  envelope: { attack: 0.005, decay: duration, release: 0.005 },
});