Task: ArcadeKernel branding icons — specs + placeholders (ASSET-055 to ASSET-090)
Current section: art-generate complete for Platformer + Racing (24 placeholders); Asteroids handled by concurrent work (055 Done, 056-066 in progress)
File: design/assets/specs/arcadekernel-branding-assets.md; assets/source/platformer/; assets/source/racing/; assets/sprites/sources/ui/
Key decisions: 36 launcher/UI icons specced (12 Asteroids, 12 Platformer, 12 Racing); all 32x32 per Art Bible §8 (full-image pipeline); Racing synthwave as hard stepped bands only; no baked rotation or numerals; ASSET-057 keeps semantic blue projectile; exported sprites use transparent padding (HUD panel supplies paper/dark background). Platformer+Racing placeholders generated via LibreSprite bridge; manifest rows 067-090 = Placeholder Created (Progress Summary recount deferred until concurrent Asteroids work closes)
Completed sections: asset-spec Phases 1-5; art-generate Platformer+Racing (24/24, sprites:validate passed 71 sheets); manual review + polish pass on 10 flagged assets (068, 070, 071, 073, 076, 078, 083, 084, 085, 089); rebuild of 068/070/078/083 verified — user confirmed no manual GUI edits, placeholders accepted as-is (build --check passed, 101 artifacts)
Next section: Open — /asset-audit (all branding placeholders 055-090 now Done; remaining Placeholder Created = Flappy Bird 001-014 block), final art for Flappy 001-014, or resume Onboarding UX spec Section D

Previous task (paused): Designing onboarding UX spec — Sections B, B2, B3, C written in design/ux/onboarding.md; next was Section D - States & Variants

---

## Update 2026-12-15 — Final art pass Racing ASSET-079–090 (programmatic pixel-maps)

- **079–090 promoted Placeholder Created → Done** (player car, checkpoint, speedometer, nitro, position, finish line, oil slick, powerup, pause, sound, restart, lap counter), same programmatic method as 071–078: pin maps per spec, hard-stepped synthwave bands cyan→red→gold confined per spec, pause/sound/restart value-inverted for the dark base, speedometer needle left as runtime overlay (no baked rotation/numerals). Reviewed on dark+paper proof sheets (2 iterations; nitro reshaped to horizontal teardrop, paperLight rims added so ink bodies read on dark panels). Diff confined to the 12 sheets (aseprite/png/atlas/image.png ×12, 48 files), no generated TS changes.
- **Manifest recount:** Total 90 | Needed 40 | In Progress 0 | Placeholder Created **14** | Done **36**. Remaining placeholders are the Flappy Bird 001–014 block.
- **Verification:** `sprites:ci` exit 0, targeted shared-sprites Jest 7 suites/39 PASS, `docs:check` PASS (recount guard), `check:agent-guardrails` exit 0, `bench:asteroids:smoke` 6/6 PASS. **`pnpm run ci` exit 2 at `typecheck:app`** — failure is in the concurrent C1/C2 session's uncommitted WIP (`src/games/asteroids/AsteroidsGame.ts`, `AsteroidInputSystem.ts`; TS2345/TS2352/TS2304 `getWorldSize`), not in this batch (zero `.ts` changes from the sprite work); all ci steps before typecheck passed. Re-run `pnpm run ci` once that WIP lands.

## Update 2026-12-15 — Final art pass Platformer ASSET-071–078 (programmatic pixel-maps)

- **071–078 promoted Placeholder Created → Done** (checkpoint, key/door, spike, pause, sound, restart, level-complete, wall-jump), drawn programmatically as 32×32 pixel maps per `arcadekernel-branding-assets.md` specs and the 067–070 palette precedent (thick ink outlines, semantic base + one shadow + one highlight step), converted PNG→`.aseprite` via the LibreSprite bridge (`sprites:export convert`), atlases rebuilt (`sprites:build`, diff = exactly the 8 sheets × aseprite/png/atlas/image.png). Spec sections flipped to Done with Source/Source UI/Generated/Manifest lines (070 pattern).
- **Manifest recount updated:** Total 90 | Needed 40 | In Progress 0 | Placeholder Created **26** | Done **24** (guard `docs:check` re-validates). Remaining placeholders: Racing 079–090 (12) + Flappy Bird 001–014 block within the 26.
- **Verification:** `sprites:ci` exit 0 (build --check + validate 79 sheets + eslint), targeted shared-sprites Jest 7 suites/39 tests PASS, `docs:check` PASS, `check:agent-guardrails` exit 0, `pnpm run ci` exit 0. The `.aseprite` files remain GUI-editable for a manual polish pass (same status as the 067–070 refresh before user review).
- **Next sprite task (open):** final art pass Racing 079–090, or /asset-audit.

## Update 2026-12-15 — Manifest recount (deferred recount closed)

- **Progress Summary reconciled** in `design/assets/asset-manifest.md`: recount from unique Asset IDs = **Total 90 | Needed 40 | In Progress 0 | Placeholder Created 34 | Done 16** (was stale `90 | 76 | 0 | Done 0 | Approved 14 (placeholder)`). Asteroids 055–066 Done 12/12 and Platformer 067–070 Done (refresh `9aa243b65`) are now reflected; Platformer 071–078 (8) and Racing 079–090 (12) remain Placeholder Created with sources on disk.
- **Duplicate rows removed:** ASSET-052/053 were each listed twice (consecutive identical rows in the Onboarding table).
- **Disk verification:** all 16 Done + 34 Placeholder Created rows have their source file on disk and every row's spec file exists. Only `Needed` rows 034–054 declare intended paths not yet on disk (incl. audio 052–054, whose manifest routes still mismatch the real files under `public/assets/audio/onboarding/` — B003 coordinator item, unchanged).
- **Executable guard added:** `validateAssetManifestConsistency` in `scripts/docs-check-metrics.mjs` (duplicate IDs, unknown statuses, Progress Summary vs recount), wired into `scripts/docs-check.mjs` and covered by `scripts/docs-check.test.mjs` — the summary can no longer drift silently. Pipeline re-verified green: `sprites:validate` (79 sheets), `sprites:build -- --check` (117 artifacts).
- **Next sprite task (open):** /asset-audit, or final art pass on placeholders 071–078 / 079–090 (pattern of the 067–070 refresh), pending user choice.

## Update 2026-12-12 — AGENT 2 (Assets & Visual Identity): B002/B003 release launcher icons

- **B002 (launcher icons):** Created and verified 12 PNGs in `assets/icons/` (asteroids/platformer/racing × icon/adaptive/splash 1024×1024 RGB sin alfa + favicon 48×48). Asteroids derivado de `assets/icon.png` (1024 real); Platformer de ASSET-067 y Racing de ASSET-079 (32×32 `Placeholder Created`, upscale nearest-neighbor sobre papel `#E7DFCB`). `iconsExist: true` en los 3 targets de `production/release/release-targets.json`.
- **B003:** Asteroids `assetPolicy.status: READY` (procedural + `assets/ship.png` existente + iconos verificados). Platformer sigue `UNKNOWN` con alcance V1 (11 assets) del audit §6.2: ASSET-034..036/043..047 sin `.aseprite` en disco y ASSET-052..054 con rutas de audio del manifest inexistentes (equivalentes en `public/assets/audio/onboarding/`). Racing sigue `UNKNOWN`: sin assets de juego requeridos, pero el icono launcher deriva de ASSET-079 `Placeholder Created` — pendiente aprobación PO o arte final.
- **ASSET-055..090 reconciliation:** completos en disco los 36 `.aseprite` (055-066 Asteroids `Done` en manifest; 067-090 Platformer/Racing `Placeholder Created`, aceptados como placeholders por el usuario según la nota superior); el Progress Summary del manifest (76 Needed/14 placeholder) quedó obsoleto y su recuento sigue diferido al cierre del trabajo concurrente de Asteroids. Sin cambios en filas 055-090 por esta tarea.
- **Pendiente coordinador/PO:** aprobar placeholders 067/079 como arte launcher final (o encargar arte final) para cerrar B003 de Platformer/Racing; reconciliar rutas de audio onboarding (052-054); actualizar `appIdentity.notes` en release-targets.json (aún dice iconos ausentes).


## Session Extract — /dev-story 2026-12-22 (ST-030)
- Story: production/stories/ST-030-esteroids-shogun-rules-port.md — Port reglas shogun + tests (Jest)
- Files changed: src/games/shogun/shogunRules.ts, src/games/shogun/jest.config.cjs, src/games/shogun/__tests__/shogunRules.test.ts, src/games/shogun/__tests__/shogunTrackGolden.test.ts, jest.config.cjs, scripts/color-literals-baseline.json, production/stories/ST-030 (evidencia+DoD)
- Test written: src/games/shogun/__tests__/shogunRules.test.ts + shogunTrackGolden.test.ts (9 tests, PASS; golden ee290756…f10cd; paridad runtime 9/9 vs archive @ ab1164a3)
- Blockers: typecheck:app OOM ambiental (preexistente); typecheck dirigido OK
- Next: /code-review src/games/shogun/ then /story-done production/stories/ST-030-esteroids-shogun-rules-port.md

## Session Extract — /story-done 2026-12-22
- Verdict: COMPLETE WITH NOTES
- Story: production/stories/ST-030-esteroids-shogun-rules-port.md — ST-030: Port reglas shogun + tests (Jest)
- Tech debt logged: None (advisory items kept in story Completion Notes as ST-033 gates)
- Next recommended: ST-032 (Port asteroidsLevels + tests) or ST-033 (ShogunGame ECS + golden determinism, unlocked by ST-030) — production/epics/EP-010-esteroids-content-migration.md

## Session Extract — /dev-story 2026-12-22 (ST-031)
- Story: production/stories/ST-031-esteroids-streets-rules-stages-port.md — Port reglas + stages streets + tests (Jest)
- Files changed: src/games/streets/streetsRules.ts, src/games/streets/streetsStages.ts, src/games/streets/jest.config.cjs, src/games/streets/__tests__/streetsRules.test.ts, src/games/streets/__tests__/streetsStagesGolden.test.ts, jest.config.cjs, scripts/duplication-baseline.json, scripts/color-literals-baseline.json, production/stories/ST-031 (evidencia+DoD)
- Test written: streetsRules.test.ts + streetsStagesGolden.test.ts (9 tests, PASS; golden etapas 18c40f07…9964; paridad runtime 11/11 vs archive @ ab1164a3; método cp byte-a-byte + solo header)
- Blockers: ninguno (baselines duplication +5 líneas / colors +366 actualizados vía tooling oficial, justificados en la story)
- Next: /code-review src/games/streets/ then /story-done production/stories/ST-031-esteroids-streets-rules-stages-port.md

## Session Extract — /dev-story 2026-12-22 (ST-032)
- Story: production/stories/ST-032-esteroids-asteroids-levels-port.md — Port asteroidsLevels + tests (Jest)
- Files changed: src/games/asteroids/levels/asteroidsLevels.ts, src/games/asteroids/levels/__tests__/asteroidsLevels.test.ts, src/games/asteroids/levels/__tests__/asteroidsLevelsGolden.test.ts, production/stories/ST-032 (evidencia+DoD)
- Test written: asteroidsLevels.test.ts + asteroidsLevelsGolden.test.ts (proyecto asteroids existente: 15 suites/83 tests PASS incl. 2 nuevas; golden niveles a60ba43e…aa3; paridad runtime 9/9 vs archive @ ab1164a3)
- Blockers: ninguno; guardrails exit 0 SIN updates de baseline
- Next: /code-review src/games/asteroids/levels/ then /story-done production/stories/ST-032-esteroids-asteroids-levels-port.md — FASE 0 COMPLETA (ST-030+031+032)
