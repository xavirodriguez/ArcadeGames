# Release Checklist — v0.1.0 (Internal Alpha)

> **Target:** Internal playtest build
> **Branch:** `release/v0.1.0`
> **Date:** 2026-12-20 (tentative)
> **Status:** PLANNING

---

## Pre-Release Gates

### Code Quality
- [ ] All sprint stories `DONE` (sprint-001 through sprint-XXX)
- [ ] Smoke check: `pnpm run smoke-check` → **PASS**
- [ ] Type check: `pnpm run typecheck:app` → **PASS**
- [ ] Lint: `pnpm run lint` → **PASS**
- [ ] Boundaries: `pnpm run check:agent-guardrails` → **PASS**
- [ ] Duplication: `pnpm run check:duplication` → **PASS**
- [ ] Type ratchet: `pnpm run check:ratchet` → **PASS**
- [ ] Color literals: `pnpm run check:color-literals` → **PASS**

### Testing
- [ ] Unit tests: `pnpm run test:ci` → **PASS**
- [ ] E2E tests: `pnpm run test:e2e` → **PASS**
- [ ] Determinism: `pnpm run test:determinism-scope` → **PASS**
- [ ] Multiplayer soak: 4 players × 10 min → **PASS** (no desync)

### Content
- [ ] Content audit: `/content-audit` → **PASS** (all GDD content implemented)
- [ ] Asset validation: `pnpm run sprites:validate` → **PASS**
- [ ] Sound manifest complete: all recipes generated

### Performance
- [ ] Perf profile: `/perf-profile` → budgets met
  - [ ] FPS ≥ 55 (all games, all platforms)
  - [ ] Memory ≤ 100 MB
  - [ ] Frame time P99 ≤ 16.6ms
- [ ] Bundle size: Web ≤ 5 MB gzipped

### Security
- [ ] Security audit: `/security-audit` → **PASS**
  - [ ] No save tampering vectors
  - [ ] Input validation on all network messages
  - [ ] No PII in logs

### Platform Builds
- [ ] **iOS**: `pnpm build:preview` → TestFlight upload → **PASS**
- [ ] **Android**: `pnpm build:preview` → Internal testing → **PASS**
- [ ] **Web**: `pnpm build:preview` → Vercel preview → **PASS**

### Store & Legal
- [ ] App Store metadata (screenshots, description, keywords)
- [ ] Play Store metadata
- [ ] Privacy policy URL accessible
- [ ] Licenses/attributions (Expo, Skia, Colyseus, etc.)
- [ ] Age rating questionnaire complete

### Infrastructure
- [ ] Colyseus server deployed (staging)
- [ ] CDN for assets configured
- [ ] Analytics (PostHog/Amplitude) events firing
- [ ] Crash reporting (Sentry) configured
- [ ] OTA updates (`expo-updates`) tested

---

## Go/No-Go Sign-Off

| Role | Name | Signature | Date |
|------|------|-----------|------|
| **Producer** | | | |
| **Technical Director** | | | |
| **QA Lead** | | | |
| **Art Director** | | | |

---

## Rollback Plan
If critical issue found post-release:
1. `pnpm deploy:prod` previous OTA bundle (immediate, ~2 min)
2. Hotfix branch from `release/v0.1.0` tag
3. `/hotfix` workflow → `v0.1.1` within 4 hours
4. Post-mortem in `production/session-logs/hotfix-v0.1.1.md`
