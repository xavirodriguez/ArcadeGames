# ST-016: Integrate arcade-sound-kit playback for Asteroids SFX events

> **Epic:** EP-005 (Game: Asteroids); audio contract EP-001 (Core)
> **Status:** PLANNING (created 2026-12-16 from PT-001 action items; scope audited against current code)
> **Type:** Audio Integration
> **Priority:** P1
> **Estimate:** 3 days
> **Assignee:** audio-director
> **Reviewer:** technical-director
> **Sprint:** backlog
> **Created:** 2026-12-16

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | PT-001 §Critical: "Audio missing — `@arcadekernel/arcade-sound-kit` not integrated"; action item ST-016 (owner audio-director) |
| **ADR Refs** | ADR-001 (ECS/determinism — audio is presentation-only, never in snapshot); `IAudioPlayer` contract (`packages/core`), `WebAudioPlayer` lifecycle per ST-013 |
| **GDD Coverage** | Asteroids (EP-005), audio feedback |
| **Epic** | EP-005 |

---

## Current State (audited 2026-12-16; ST-016 changes applied)

- **Audio pipeline exists end-to-end.** `BaseGame` subscribes to `PlaySFX` (`packages/core/src/runtime/BaseGame.ts:463-472`) and routes it to `IAudioPlayer` (`this.audio.playSFX(sfxName, options)`), re-registered on `restart()`. `AsteroidsGame` creates `WebAudioPlayer` by default (`AsteroidsGame.ts:156-157`) and preloads `SHARED_AUDIO_MANIFEST` on init (`:407-408`). The RN hook `packages/react-native/src/hooks/useGame.ts:41-43` injects `WebAudioPlayer` on web and `ExpoAudioPlayer` on mobile; the Asteroids screen is `src/app/asteroids/index.tsx` via `useGame(AsteroidsGame, ...)`.
- Game systems emit deferred `PlaySFX` events: `shoot`/`thrust_loop`/`wrap` (`AsteroidInputSystem.ts:146,164,297`), `hit_critical` (`AsteroidCollisionSystem.ts:213`), `explosion_large`/`explosion_small` (`AsteroidCollisionSystem.ts:399`, guardado contra resimulación `:398`), `pickup_generic` (`ResourceCollectionSystem.ts:76`).
- **Recipes/manifest/WAV complete:** `shoot`, `hit_critical`, `explosion_small`, `explosion_large`, `thrust_loop`, `wrap` have recipes in `packages/arcade-sound-kit/src/design/pack.ts` and entries in `SHARED_AUDIO_MANIFEST`/`DEFAULT_AUDIO_PRESETS` with WAVs on disk under `public/assets/audio/`. **`pickup_generic` now also has:** recipe (`pack.ts` added), preset + manifest entry (`packages/core/src/audio/AudioEventMap.ts`), and generated WAV (`public/assets/audio/progression/pickup_generic.wav`, 44.1 kHz PCM16, RIFF/WAVE).
- **Resimulation guards applied:** `shoot`, `thrust_loop`, `wrap`, `hit_critical`, `pickup_generic` now wrap their `PlaySFX` emit in `if (!world.isReSimulating)` (same pattern as `explosion_small/large` at `AsteroidCollisionSystem.ts:398`). Audio is presentation-only and must not fire during rollback replay.

**Verification status (this session):**
- AC-01 ✅ — new regression test `packages/core/src/audio/__tests__/AudioCoverage.test.ts` verifies all 7 emitted names have preset + manifest entry + valid RIFF/WAV on disk. **PASS (1/1).**
- AC-02 ⚠️ — wiring present (web + native via `useGame`). Audibility in real Chromium (context `running` + effective playback, 3-signal method per ST-013) not yet executed; requires a Playwright E2E spec + Expo web server. Files on disk are ready; no 404 expected.
- AC-03 ⚠️ — guards applied to all 5 previously-unprotected emitters. Determinism suites (`AsteroidsRollbackDeterminism`, `determinism-rollback`, `AsteroidsHumanInputContract`) not re-run here: they import the `AsteroidsGame` chain, which currently fails to compile due to an **unrelated TS2345 in `packages/games/src/shared/story/DialogueSystem.ts:65,81`** (concurrent commit `b42bb119f`, not touched here). Re-run when that breakage is fixed by its owner.
- AC-04 ✅ — no new settings surface; reuses existing `IAudioPlayer` + app audio settings.

## Acceptance Criteria

| AC | Criterion | Verification / evidence file |
|----|-----------|------------------------------|
| AC-01 | Inventory complete: every `PlaySFX` name emitted by Asteroids systems is listed and resolves to a recipe in `@arcadekernel/arcade-sound-kit` (or a recipe is added) | Inventory table + automated coverage test in evidence |
| AC-02 | App layer subscribes to `PlaySFX` and plays through `IAudioPlayer` (WebAudio on web, native player on mobile), honoring `volume`/`pitchRange`/`cooldownMs`; player created/resumed after user gesture (autoplay policy) and disposed on unmount per ST-013 lifecycle contract | Wiring code + Chromium E2E audible-playback evidence (context `running` + effective playback signals, per ST-013 three-signal method) |
| AC-03 | No audio side effects in authoritative paths: silent in headless/server; no double-play on rollback resimulation (presentation events suppressed or deduped during `isReSimulating` replay as applicable) | Determinism suites green; event-count assertion during rollback scenario |
| AC-04 | Master mute/volume behavior follows existing app audio settings (no new settings surface invented by this story) | Manual/settings evidence recorded |

## Technical Specification

1. Inventory (AC-01): grep all `emitDeferred("PlaySFX", ...)` in `packages/games/src/asteroids/**` (incl. dynamic name at `AsteroidCollisionSystem.ts:400`); cross-check `pack.ts` recipes; add missing recipes via declarative kit recipes (deterministic WAV generation, existing CLI) — no hand-written audio code outside the kit.
2. Wire consumer at the app composition layer (where `IAudioPlayer` is provided for other screens, if any; otherwise the Asteroids screen hook): subscribe `PlaySFX` → resolve recipe → play with payload modifiers → respect `cooldownMs` throttling.
3. Lifecycle: create/resume on first user gesture; `restart()` must not dispose (ST-013 fix); final `destroy()` closes context.
4. Guards: never instantiate/play in headless or server rollup; during rollback resimulation, suppress duplicate presentation playback (events are presentation-only and must not affect snapshots — verify AC-03).

### Fuera de alcance

- New music/ambience tracks; sound-design quality pass beyond recipe coverage (follow-up story if recipes sound poor).
- Other games' audio wiring (same pattern may be reused later; this story is Asteroids-scoped).
- Changes to `WebAudioPlayer` dispose semantics (fixed by ST-013).

## Test Evidence Path
`production/qa/evidence/ST-016/` (name→recipe inventory, coverage test, Chromium playback evidence)

## Definition of Done

- [ ] AC-01…AC-04 verified with evidence in `production/qa/evidence/ST-016/`
- [ ] Determinism suites green (audio never enters authoritative state)

## Out of Scope / Dependencies

- ST-013 (WebAudio lifecycle in real Chromium) is done and reusable. Independent of ST-015/ST-017. Blocked verification-wise by the same unrelated HEAD compile breakage noted in BUG-006 until `DialogueSystem.ts` TS errors are fixed by their owner.

## Notes

> The expensive part (game-side emission, recipes, players, lifecycle contract) already exists; this story is the missing last mile: inventory coverage + one subscription. Estimate assumes no new recipes beyond possibly 1–3 missing names.
