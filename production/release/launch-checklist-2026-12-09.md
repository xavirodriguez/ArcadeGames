# Launch Checklist — ArcadeKernel
Target Launch: 2026-12-09 (DRY RUN — not yet written to disk until confirmed)
Generated: 2026-12-09
Product: ArcadeKernel (repo: ArcadeGames) | Root app: `asteroides` (Expo/React Native) | Server: Colyseus (headless)
Version: 1.0.0

> ⚠️ **SUPERSEDED** — Dry-run checklist de 2026-12-09 que lista BUG-001..004 como BLOCKER/OPEN. Los cuatro bugs fueron cerrados el 2026-12-09 y archivados en `production/qa/bugs/closed/` el 2026-12-15 (ver índice en `production/qa/bugs/README.md` y triage `production/qa/bug-triage-2026-12-15.md`). No se consideran bloqueos abiertos para el lanzamiento. Este documento se conserva solo como registro histórico.

---

## 1. Code Readiness

### Build Health
- [ ] Clean build on all target platforms (iOS, Android, Web)
- [ ] Zero compiler warnings
- [ ] `pnpm run build:core` → PASS
- [ ] `pnpm --filter=@arcadekernel/gameplay-kit build` → PASS
- [ ] `pnpm run ci` → PASS (build, guardrails, API docs check, typecheck, smoke)
- [ ] Performance benchmarks within targets
- [ ] No memory leaks (verified via extended soak test)
- [ ] Build size within platform limits (Web ≤ 5 MB gzipped)
- [ ] Build version correctly set and tagged in source control (`1.0.0`)

### Code Quality
- [ ] TODO count: **0 dev TODOs** (9 matches found are all tool-inserted `// TODO(refactor)` in `scripts/detect-duplicates.ts`, not developer TODOs)
- [ ] FIXME count: **0**
- [ ] HACK count: **0**
- [ ] No debug output in production code — REVIEW NEEDED: `packages/react-native/src/hooks/useMultiplayer.ts:109` has `console.log("Synced tick: ...")`; verify gated behind `__DEV__` or removed
- [ ] No hardcoded dev/test values — `localhost` only appears in a test file (`utilsAndNetwork.test.ts:28`); `__DEV__` flags are legitimate feature gating
- [ ] All feature flags set to production values
- [ ] Error handling covers all critical paths
- [ ] Crash reporting integrated and verified (Sentry)

### Security
- [ ] No exposed API keys or credentials in source
- [ ] Save data encrypted (expo-secure-store / expo-crypto)
- [ ] Network communication secured (TLS/DTLS via Colyseus)
- [ ] Anti-cheat measures active (multiplayer: server-authoritative simulation; clients send `CompactInputFrame`, not positions)
- [ ] Input validation on all server endpoints (multiplayer rooms validate inputs)
- [ ] Privacy policy compliance verified (GDPR/CCPA)

---

## 2. Content Readiness

### Assets
- [ ] All placeholder art replaced with final assets — scan found only intentional magenta fallback drawers (diagnostic), no unfinished placeholder art
- [ ] All placeholder audio replaced with final audio (`arcade-sound-kit` recipes generated)
- [ ] Audio mix finalized and approved by audio director
- [ ] All VFX polished and performance-verified
- [ ] No missing or broken asset references
- [ ] Asset naming conventions enforced (`pnpm run sprites:validate` → PASS)

### Text and Localization
- [ ] All player-facing text proofread
- [ ] No hardcoded strings (all externalized for localization)
- [ ] All supported languages translated and verified
- [ ] Text fits UI in all languages (text fitting pass complete)
- [ ] Font coverage verified for all supported languages
- [ ] Credits complete, accurate, and up to date

### Game Content
- [ ] All levels/maps playable from start to finish
- [ ] Tutorial flow complete and tested with new players
- [ ] All achievements/trophies implemented and tested
- [ ] Save/load works correctly for all game states
- [ ] Difficulty settings balanced and tested
- [ ] End-game/credits sequence complete

---

## 3. Quality Assurance

### Testing
- [ ] Full regression test suite passed — `pnpm run test:ci`
  - BLOCKER: BUG-003 (OPEN) — 2 failed suites / 3 failed tests on HEAD (Canvas drawer contract + CampaignScreen RN parse). Pre-existing, not caused by current work. Requires fix or technical-director waiver before 2026-12-09.
- [ ] Zero S1 (Critical) bugs open — BLOCKER: BUG-001 (CRITICAL/P0, OPEN) — determinism divergence on rollback re-simulation; blocks multiplayer
- [ ] Zero S2 (Major) bugs open (or documented exceptions) — BLOCKER: BUG-002 (HIGH/P1, OPEN) typecast ratchet; BUG-003 (HIGH/P1, OPEN)
- [ ] Soak test passed (8+ hours continuous play)
- [ ] Multiplayer stress test passed (applicable — Colyseus rooms: Asteroids, Pong, Space Invaders, Geometry Wars, Flappy Bird)
- [ ] All critical user paths tested on every platform
- [ ] Edge cases tested (full storage, no network, suspend/resume)

### Platform Certification
- [ ] PC: N/A (Expo/React Native mobile + web)
- [ ] Console: N/A (no console targets)
- [ ] Mobile: App Store/Play Store guidelines compliant
- [ ] Accessibility: minimum standards met (remapping, text scaling, colorblind)
- [ ] Age ratings obtained (ESRB, PEGI, regional)

### Performance
- [ ] Target FPS met on minimum spec hardware (FPS ≥ 55)
- [ ] Load times within budget on all platforms
- [ ] Memory usage within budget on all platforms (≤ 100 MB)
- [ ] Network bandwidth within targets (multiplayer: delta compression, interest management, relevancy)
- [ ] No frame hitches in critical gameplay moments (Frame time P99 ≤ 16.6ms)

---

## 4. Store and Distribution

### Store Pages
- [ ] Store page copy finalized and proofread
- [ ] Screenshots current and per-platform resolution
- [ ] Trailers current and approved
- [ ] Key art and capsule images finalized
- [ ] System requirements accurate (N/A — mobile/web)
- [ ] Pricing configured for all regions
- [ ] Pre-purchase/wishlist campaigns active (if applicable)

### Legal
- [ ] EULA finalized and approved by legal
- [ ] Privacy policy published and linked
- [ ] Third-party license attributions complete (Expo, Skia, Colyseus, React Native, etc.)
- [ ] Music/audio licensing verified (arcade-sound-kit is procedural, no licensed samples)
- [ ] Trademark/IP clearance confirmed
- [ ] GDPR/CCPA compliance verified (data collection, consent, deletion)

---

## 5. Infrastructure

### Servers (multiplayer/online — Colyseus)
- [ ] Production servers provisioned and load-tested
- [ ] Auto-scaling configured and tested
- [ ] Database backups configured
- [ ] CDN configured for content delivery
- [ ] DDoS protection active
- [ ] Monitoring and alerting configured

### Analytics and Monitoring
- [ ] Analytics pipeline verified and receiving data (PostHog/Amplitude events firing)
- [ ] Crash reporting active and dashboard accessible (Sentry)
- [ ] Server monitoring dashboards live
- [ ] Key metrics tracked: DAU, session length, retention, crashes
- [ ] Alerts configured for critical thresholds

---

## 6. Community and Marketing

### Community Readiness
- [ ] Community guidelines published
- [ ] Moderation team briefed and tools ready
- [ ] Discord/forum/social channels set up
- [ ] FAQ and known issues page prepared
- [ ] Support email/ticketing system active

### Marketing
- [ ] Launch trailer published
- [ ] Press/influencer review keys distributed
- [ ] Social media launch posts scheduled
- [ ] Launch day blog post/dev update drafted
- [ ] Patch notes for launch version published

---

## 7. Operations

### Team Readiness
- [ ] On-call schedule set for first 72 hours post-launch
- [ ] Incident response playbook reviewed by team
- [ ] Rollback plan documented and tested (OTA via `expo-updates`, `pnpm deploy:prod` previous bundle)
- [ ] Hotfix pipeline tested (can ship emergency fix within 4 hours via `/hotfix`)
- [ ] Communication plan for launch issues (who posts, where, how fast)

### Day-One Plan
- [ ] Day-one patch prepared (if needed)
- [ ] Server unlock/go-live procedure documented
- [ ] Launch monitoring dashboard bookmarked by all leads
- [ ] War room/channel established for launch day

---

## Go / No-Go Decision

**Overall Status**: NOT READY (blocking items below)

### Blocking Items (must resolve before launch)
1. **BUG-001 — CRITICAL/P0 — Determinism divergence on rollback re-simulation** (OPEN, assignee: network-programmer). Blocks multiplayer launch. Snapshot hash mismatch causes full resync every 2-3 server updates. Root cause TBD: `world.gameplayRandom` usage in projectile spawn, `InputFrame` serialization fidelity, `MovementSystem` float ops, `GameLoop` accumulator leak on rewind/replay.
2. **BUG-002 — HIGH/P1 — Typecast ratchet blocks `pnpm run ci`** (OPEN). `as any` in `SpriteUtils.ts` and `as unknown` in `bots.test.ts` exceed baseline. Blocks CI gate.
3. **BUG-003 — HIGH/P1 — `test:ci` baseline failures** (OPEN). 2 failed suites / 3 failed tests (Canvas drawer contract radius 5 vs 6; CampaignScreen RN codegen parse). Pre-existing on HEAD. Requires fix or technical-director waiver before 2026-12-09 (today).
4. **BUG-004 — MEDIUM/P1 — `docs:check` stale baselines** (OPEN per bug file; M0 notes it was fixed 2026-12-05 — verify current state). 9 stale-baseline errors in `docs/TECHNICAL_DEBT_RATCHETS.md`.
5. **Debug output review** — `useMultiplayer.ts:109` `console.log("Synced tick...")` may be un-gated dev noise in production builds.

### Conditional Items (documented workarounds / accepted risk)
- M0 Gate is CONCERNS; formal sign-offs pending (technical-director, game-designer, qa-lead, creative-director). ADR-011 and ADR-012 approval pending formal sign-off.
- Typecheck: 12 residual errors in `AsteroidsCanvasVisuals`, `AsteroidsSkiaVisuals`, FlappyBird `EntityFactory`, `SharedVFX`/`SharedVFXInternal` — `SeededRandom` does not satisfy `RandomService` (M0-11 work in progress, `packages/core/src/random/`). Not M0 scope but must be green before launch.
- Duplication: `check:duplication` was FAIL (1527 vs baseline 1518, +9 preexisting) per M0 — verify current state.

### Sign-Offs Required
- [ ] Creative Director — Content and experience quality
- [ ] Technical Director — Technical health and stability (also ADR-011/012 approval, CI waivers)
- [ ] QA Lead — Quality and test coverage
- [ ] Producer — Schedule and overall readiness
- [ ] Release Manager — Build and deployment readiness
- [ ] Network Programmer (you) — Multiplayer determinism & netcode sign-off (BUG-001 owner)

---

## Next Steps

1. Fix or waive BUG-001 (determinism divergence) — this is the critical multiplayer blocker.
2. Fix or waive BUG-002 and BUG-003 to get `pnpm run ci` and `pnpm run test:ci` green before 2026-12-09.
3. Verify BUG-004 current state (M0 claims fixed 2026-12-05; bug file still OPEN).
4. Run `/gate-check` for a formal PASS/CONCERNS/FAIL verdict before launch.
5. Coordinate sign-offs via `/team-release`.
6. If approved, this checklist will be committed at `production/releases/launch-checklist-2026-12-09.md`.
