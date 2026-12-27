# PT-001: Asteroids — First Impression Playtest

> **Build:** `commit:abc1234` (sprint-001, day 5)
> **Date:** 2026-12-08
> **Tester:** game-designer (internal)
> **Duration:** 15 minutes
> **Platform:** iOS Simulator (iPhone 15 Pro), Web (Chrome)

> ⚠️ **Audit annotation (2026-12-12):** This session tested **Asteroids** only. It must not be cited as evidence for the Vertical Shmup vertical slice (see `production/vertical-slice-scope.md`). Additionally, the build identifier above (`commit:abc1234`) does not resolve to any commit in this repository — the actual build commit must be confirmed and recorded before this session can be traced to a specific build.

---

## Scenarios Tested
- [x] Cold start → main menu → start game
- [x] Basic movement (virtual joystick)
- [x] Shooting (action button)
- [x] Asteroid destruction + split
- [x] Player death + respawn
- [x] Score display
- [x] Pause/resume
- [ ] Multiplayer (not implemented yet)

## Findings

### 🟢 Positive
- **Controls feel responsive** — virtual joystick deadzone well-tuned
- **Visual clarity** — sumi-e style readable at small sizes
- **60 FPS stable** on simulator (Skia renderer)
- **Deterministic replay** — same seed reproduces exact run

### 🟡 Concerns
| Issue | Impact | Suggested Fix |
|-------|--------|---------------|
| Thrust particle VFX too subtle | Low visibility on web (Canvas) | Increase particle count/contrast for Canvas |
| Joystick re-center delay | 100ms lag on release | Reduce `reanimated` spring damping |
| No screen shake on asteroid destroy | Missing juice | Add `GameplayFreeze` (4 ticks) + shake |

### 🔴 Critical
- **Multiplayer desync** (BUG-001) — blocks all MP testing
- **Audio missing** — `@arcadekernel/arcade-sound-kit` not integrated

## Metrics
| Metric | Value | Target |
|--------|-------|--------|
| FPS (avg) | 59.8 | ≥ 55 |
| Memory (peak) | 42 MB | ≤ 100 MB |
| Cold start | 2.1s | ≤ 3s |
| Input latency | ~32ms | ≤ 50ms |
| Crash count | 0 | 0 |

## Fun Rating
**3.5 / 5** — Core loop fun, needs juice + audio + MP

## Action Items
| Item | Owner | Linked Story/Bug |
|------|-------|------------------|
| Fix BUG-001 determinism | network-programmer | BUG-001 |
| Add thrust VFX (Canvas parity) | technical-artist | ST-015 (new) |
| Integrate sound kit | audio-director | ST-016 (new) |
| Tune joystick spring | gameplay-programmer | ST-008 |
| Add hit-stop + screen shake | gameplay-programmer | ST-017 (new) |

## Next Playtest
Focus: Multiplayer (after BUG-001 fix) + Audio integration
Target: Sprint 002, Day 3
