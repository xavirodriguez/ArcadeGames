# ADR-005: Procedural Sound Generation (DSP)

## Status
Accepted

## Date
2026-12-03

## Context
Arcade games need:
- Tiny asset size (no .wav/.ogg bundles)
- Deterministic audio (same seed = same sound)
- Runtime parameterization (pitch, duration, envelope)
- Zero runtime dependencies (no Web Audio API, no Tone.js)

## Decision
**Pure DSP procedural sound generator** in `@arcadekernel/arcade-sound-kit`:

### Core Concept
- **Recipes** (TypeScript objects) define sounds declaratively
- **Generator** renders recipes to `Float32Array` (PCM) at compile time or runtime
- **Output**: `.wav` files (build) or raw PCM (runtime)
- **Zero deps**: Pure TypeScript math, no Web Audio, no WASM

### Recipe Types
```typescript
type SoundRecipe =
  | { type: 'tone'; frequency: number; duration: number; wave: 'sine'|'square'|'saw'|'triangle'; envelope: ADSR }
  | { type: 'noise'; duration: number; color: 'white'|'pink'|'brown'; envelope: ADSR }
  | { type: 'whoosh'; duration: number; pitchCurve: Curve; envelope: ADSR }
  | { type: 'composite'; layers: SoundRecipe[]; mix: 'add'|'multiply' }
  | { type: 'sequence'; steps: { recipe: SoundRecipe; delay: number }[] };
```

### Build-Time Generation (CLI)
```bash
# Generate all sounds to public/sounds/
pnpm --filter=@arcadekernel/arcade-sound-kit ask-generate
```
- Outputs `.wav` files + `sound-manifest.json`
- Manifest maps recipe IDs → file paths + metadata
- Games load manifest, play via `IAudioPlayer` (platform adapter)

### Runtime Generation (Optional)
```typescript
// For dynamic sounds (e.g., procedural music)
const pcm = SoundGenerator.render(recipe, sampleRate);
audioPlayer.playPCM(pcm);
```

### Determinism
- All randomness via `SeedRandom` (PCG, same as gameplay)
- Same seed + same recipe = bit-identical PCM
- Enables audio replays

## Consequences

### Positive
- ~50KB for entire sound library (vs MBs of samples)
- Infinite variations via parameter tweaks
- Perfect sync with gameplay (deterministic)
- Works identically web/native (no Web Audio quirks)

### Negative
- Limited to synthesized sounds (no realistic Foley)
- CPU cost at generation time (mitigated by build-time)
- No streaming — full PCM in memory
- Requires `IAudioPlayer` implementation per platform

## Implementation References
- `packages/arcade-sound-kit/src/generator/SoundGenerator.ts`
- `packages/arcade-sound-kit/src/recipes/*.ts`
- `packages/arcade-sound-kit/src/cli/ask-generate.ts`
- `packages/core/src/audio/IAudioPlayer.ts`
- `packages/react-native/src/audio/ExpoAudioPlayer.ts`

## Related ADRs
- ADR-001: Determinism (shared random source)
