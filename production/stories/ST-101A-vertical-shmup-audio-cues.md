# ST-101A: Audio Cues — Shot, Death, Graze, Bomb, Extend, Warning

> **Epic:** EP-009A (Vertical Shmup v1.0 Vertical Slice)
> **Status:** DONE (2026-12-13). 8 deterministic kit cues (shot, death, graze, bomb, deathbomb, extend, warning, stage_clear) + generated WAVs; AudioEventMap/SHARED_AUDIO_MANIFEST entries; all emission points guarded by isReSimulating with per-cue cooldowns; kit cues only (no FM/soundtrack). Verified: 25 shmup suites / 206 tests + 20 core audio tests green, guardrails exit 0, typecheck exit 0.
> **Type:** Visual/Feel
> **Estimate:** 1 day
> **Assignee:** sound-designer
> **Reviewer:** audio-director
> **Sprint:** sprint-007-vshmup
> **Created:** 2026-12-12

---

## Traceability

| Field | Value |
|-------|-------|
| **TR-ID** | `GDD-VSHMUP-04.4` (Audio) |
| **ADR Refs** | ADR-001 (audio events never alter sim state) |
| **GDD Coverage** | `design/gdds/GDD-VERTICAL_SHMUP.md` §4.4; slice scope: existing kit only, no FM (`design/vertical-slice-v1.md` §8) |
| **Epic** | EP-009A |

---

## Acceptance Criteria

| AC | Criterion | Verification |
|----|-----------|--------------|
| AC-01 | Cues wired for: shot, player death, graze tick, bomb, deathbomb save, extend, boss warning, stage clear | Manual device pass + event log assertion in test |
| AC-02 | Per-cue cooldowns (graze/shot spam cannot stack/clip); cues suppressed during re-simulation | `if (!world.isReSimulating)` guard verified in code review |
| AC-03 | No FM/YM2612, no soundtrack (v1.0 scope lock) | Manifest contains kit cues only (`SHARED_AUDIO_MANIFEST` + shmup additions) |

---

## Technical Specification

### Existing code to reuse
- `@arcadekernel/arcade-sound-kit` procedural recipes, `SHARED_AUDIO_MANIFEST`, `WebAudioPlayer` (already wired in `VerticalShmupGame`), `preloadSharedAudioManifest`.

### New work
- Shmup cue recipes (deterministic WAV generation via the kit CLI) + `AudioEventMap` entries for the 8 cues.
- Emission points: `ShmupBombSystem` (bomb/deathbomb), `ShmupCollisionSystem` (death), `ShmupGrazeSystem` (graze, throttled), stage runtime (warning/clear), scoring (extend).

### Determinism Requirements (ADR-001)
- Audio is presentation-side only; cue triggers must not write sim state. Re-simulation must stay silent.

---

## QA Test Cases (manual verification)

- **AC-01** Setup: full Stage 1 run with audio on. Verify: each of the 8 cues fires at its event, none missing/doubled. Pass: checklist signed by sound-designer.
- **AC-02** Setup: sustained graze/shot stream + rollback resim. Verify: no clipping stack, silent during resim. Pass: log shows cooldown enforcement.

---

## Test Evidence Path
`production/qa/evidence/ST-101A/` — cue checklist + event log excerpt.

---

## Definition of Done

- [ ] 8 cues live with cooldowns; gameplay hook points verified
- [ ] Shmup suite + `pnpm run ci` green

---

## Out of Scope / Dependencies

- FM soundtrack, BGM → EP-009B (1.x). Haptics feel → ST-099A/ST-103A.
- Depends on: ST-091A (warning/clear events). Unlocks: ST-103A feel evidence.

## Notes

> Cheapest story in the epic — schedule it in parallel with ST-100A; do not let audio block M3.
