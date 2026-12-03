# Release Artifacts

> Managed by `/release-checklist`, `/launch-checklist`, `/team-release`

## Structure
```
production/release/
├── release-notes-v1.0.0.md
├── launch-checklist-v1.0.0.md
├── store-metadata/
│   ├── ios/
│   ├── android/
│   └── web/
├── certs/
└── rollback-plan.md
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
