# @arcadekernel/arcade-sound-kit — Procedural Sound Reference

> **Version:** Pinned in `package.json` (workspace:*)
> **Dependencies:** Zero runtime deps (pure TypeScript DSP)
> **CLI:** `ask-generate` (build-time .wav generation)
> **Source:** `packages/arcade-sound-kit/src/`

---

## Core Concept
**Recipes → Generator → PCM (Float32Array) → .wav or runtime playback**

### Recipe Types
```typescript
// Tone: pitched sound
{ type: 'tone'; frequency: 440; duration: 0.1; wave: 'square'; envelope: { attack: 0.01, decay: 0.05, sustain: 0.3, release: 0.1 } }

// Noise: unpitched
{ type: 'noise'; duration: 0.2; color: 'pink'; envelope: { attack: 0, decay: 0.2, sustain: 0, release: 0 } }

// Whoosh: frequency sweep
{ type: 'whoosh'; duration: 0.3; pitchCurve: [{ t: 0, f: 800 }, { t: 1, f: 200 }]; envelope: {...} }

// Composite: layered
{ type: 'composite'; layers: [toneRecipe, noiseRecipe]; mix: 'add' }

// Sequence: timed steps
{ type: 'sequence'; steps: [{ recipe: toneRecipe, delay: 0 }, { recipe: noiseRecipe, delay: 0.1 }] }
```

## Generator API
| Function | Purpose |
|----------|---------|
| `SoundGenerator.render(recipe, sampleRate?)` | Returns `Float32Array` PCM |
| `SoundGenerator.renderToWav(recipe, path)` | Writes `.wav` file |
| `SoundGenerator.generateAll(manifest, outDir)` | Batch CLI |

## CLI Usage
```bash
# Generate all sounds from manifest
pnpm --filter=@arcadekernel/arcade-sound-kit ask-generate

# Output: public/sounds/ + sound-manifest.json
```

## Sound Manifest (`sound-manifest.json`)
```json
{
  "version": "1.0",
  "sampleRate": 44100,
  "sounds": {
    "player-shoot": { "file": "player-shoot.wav", "duration": 0.12, "recipe": {...} },
    "enemy-hit": { "file": "enemy-hit.wav", "duration": 0.08, "recipe": {...} },
    "powerup-pickup": { "file": "powerup-pickup.wav", "duration": 0.25, "recipe": {...} }
  }
}
```

## Runtime Playback
```typescript
// Via IAudioPlayer (platform adapter)
const manifest = await loadSoundManifest();
const player = world.getResource<IAudioPlayer>('audioPlayer');

player.play(manifest.sounds['player-shoot'].file);
// or dynamic
const pcm = SoundGenerator.render(recipe);
player.playPCM(pcm);
```

## Determinism
- All randomness via `SeedRandom` (same as `world.gameplayRandom`)
- Same seed + same recipe = bit-identical PCM
- Enables audio replays

---

## Related ADRs
- ADR-001: Determinism (shared random source)
- ADR-005: Procedural Sound Generation
