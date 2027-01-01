# Release Artifacts

> Managed by `/release-checklist`, `/launch-checklist`, `/team-release`
> Consolidated into `production/release/` (historical `production/releases/` merged here).

## Structure
```
production/release/
├── README.md
├── release-targets.json
├── gate-report.json
├── release-checklist-v0.1.0.md
├── launch-checklist-2026-12-09.md   (historical dry-run)
├── release-notes-asteroids.md
├── release-notes-platformer.md
├── release-notes-racing.md
├── asset-audit-2026-12-11.md
├── expo-audit-2026-12-11.md
├── build-matrix-2026-12.md
├── rehearsal-2026-12.md
└── release-tracking-2026-12.md
```

## Release Checklist (per `/launch-checklist`)
- [ ] Code: All stories `DONE`, smoke check `PASS`
- [ ] Content: All GDD content implemented (`/content-audit`)
- [ ] QA: Bug count `P0=0, P1=0`, playtest sign-off
- [ ] Performance: Budgets met (`/perf-profile`)
- [ ] Security: Audit clean (`/security-audit`)
- [ ] Store: Metadata, screenshots, privacy policy
- [ ] Legal: Licenses, attributions, age rating
- [ ] Infrastructure: CDN, analytics, crash reporting
- [ ] Go/No-Go: Producer + Technical Director sign-off
