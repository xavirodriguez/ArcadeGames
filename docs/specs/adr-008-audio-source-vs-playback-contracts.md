# ADR-008 — Typed audio contracts: asset sources vs playback options

**Date:** 2026-12-17
**Status:** Accepted (Phase 1, Wave 2 — P1)

## Context

`IAudioPlayer` (`packages/core/src/audio/IAudioPlayer.ts`) types every
options parameter as `unknown`:

- `loadSFX(id, options: unknown)`
- `playSFX(id, options?: unknown)`
- `playBGM(id, options?: unknown)`
- `playLoop?(id, options?: unknown)`
- `updateLoop?(id, options?: unknown)`

The parameters are not the same concept. `loadSFX` and `playBGM` receive an
audio **source** (path string, Expo module ID, or `{ uri }` object); `playSFX`
receives **playback options** (`AudioPlayOptions`: volume, pitchRange,
cooldownMs, detune, playbackRate); `playLoop`/`updateLoop` receive a subset
(`volume`, `playbackRate`). Both backends (`WebAudioPlayer`,
`ExpoAudioPlayer`) re-derive this with `typeof` checks and casts. This also
hides a latent defect: `ExpoAudioPlayer.playSFX` lazy-loads via
`this.loadSFX(id, options)`, passing playback options where a source is
expected.

## Decision

1. **Explicit source contract.** Add
   `AudioAssetSource = string | number | { uri?: string | number; path?: string | number; source?: string | number }`,
   matching what `resolveNativeAudioSource` actually accepts.
2. **Method-specific contracts.**
   - `loadSFX(id: string, source: AudioAssetSource): Promise<void>`
   - `playSFX(id: string, options?: AudioPlayOptions): void`
   - `playBGM(id: string, source?: AudioAssetSource): void`
   - `playLoop?(id, options?: LoopPlayOptions)`, `updateLoop?(id, options?: LoopPlayOptions)`
     with `LoopPlayOptions = Pick<AudioPlayOptions, "volume" | "playbackRate">`.
3. **Shared type module.** Move `AudioPlayOptions` (and `AudioAssetDefinition`)
   into `packages/core/src/audio/AudioTypes.ts`; `IAudioPlayer` imports from it
   and `AudioEventMap` re-exports for compatibility. Public barrel exports stay
   unchanged.
4. **Both backends satisfy the contract without casts.** Web keeps
   string-source behavior (module IDs are native-only) and falls back to the
   manifest/id for non-strings, documented explicitly.
5. **Fix the latent lazy-load defect.** `ExpoAudioPlayer.playSFX` loads from the
   manifest/id (`this.loadSFX(id, id)`), never with playback options.
6. **Tests.** Contract test covering both implementations' signatures and the
   lazy-load fix; existing WebAudioPlayer/SoundBank tests keep passing.

## Consequences

- Positive: misuse (playback options passed as a source) becomes a type error;
  both backends share one contract; latent Expo defect fixed.
- Negative: `unknown` removed from public signatures is a source-compatible
  change for callers but requires implementation/test mock updates.

## Alternatives Considered

- **Single shared `AudioOptions`:** rejected — conflates source and playback
  concepts and recreates the current `unknown` ambiguity.
- **Keep `unknown` + runtime guards:** rejected — guards already exist and did
  not prevent the lazy-load defect.

## Acceptance Criteria

- No `unknown` options parameter remains on `IAudioPlayer` methods.
- `WebAudioPlayer`, `ExpoAudioPlayer`, `NullAudioPlayer`, and test doubles
  compile against the contract without `as unknown as` casts.
- Expo lazy-load passes a source, not playback options (regression test).
- `check:agent-guardrails`, `typecheck:core`, server typecheck, and affected
  Jest suites pass.