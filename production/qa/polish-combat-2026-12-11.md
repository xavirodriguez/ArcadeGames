# Team Polish Report — Combat

**Date:** 2026-12-11  
**Skill:** `/team-polish combat`  
**Verdict:** **READY FOR RELEASE** (with optional follow-up polish items)

---

## 1. Performance & Engine Optimizations (Phases 1 & 2)

- **`packages/core/src/physics/collision/CollisionSystems.ts`**:
  - Eliminated per-pair object-literal allocations in `resolveEntityCollider` by extracting `createResolvedColliderScratch()` and reusing `scratchColA` / `scratchColB` across `CollisionSystem2D` and `CCDSystem`.
  - Replaced `Set<string>` (`getPairId` string templates) with `Set<number>` using packed numeric pair keys (`min * 0x100000000 + max`).
- **`packages/gameplay-kit/src/combat/systems/ContactDamageUtils.ts`**:
  - Replaced `world.mutateComponent(...)` with `world.getMutableComponent(...)` for `Health` and `Render` to eliminate per-tick closure allocations.
  - Replaced `Math.sqrt(dx * dx + dy * dy) < contactDist` with squared-distance comparison (`dx * dx + dy * dy < contactDistSq`).

---

## 2. Visual Polish Findings (Phase 3 — Technical Artist)

- **Strengths:** `ParticleSystem`, `JuiceSystem`, `ScreenShakeSystem`, and `FeedbackSystem` all guard on `world.isReSimulating` and use `world.renderRandom`; `ParticleSystem` and `JuiceSystem` set `runsWhileFrozen = true`.
- **Follow-up opportunities:**
  1. Set `runsWhileFrozen = true` on `ScreenShakeSystem` (and optionally `FeedbackSystem`) so camera shake continues smoothly during hit-stop freezes.
  2. Guard SFX calls in `ContactDamageUtils.ts` with `if (!world.isReSimulating)`.
  3. Optionally provide a reusable `CombatFeedbackUtils` helper in `packages/gameplay-kit/src/combat/` mapping `combat:hit` / `combat:death` to standard hit-flash, squash/stretch, particles, and screen shake.

---

## 3. Audio Polish Findings (Phase 4 — Sound Designer)

- **Strengths:** `SoundBank` supports `cooldownMs`, `variants`, `pitchJitter`, and voice limiting; procedural recipes exist in `packages/arcade-sound-kit/src/design/`.
- **Follow-up opportunities:**
  1. Guard `BaseGame.ts` (`PlaySFX` listener) and `ContactDamageUtils.ts` SFX calls with `if (!world.isReSimulating)` to prevent duplicate audio during rollback re-simulation.
  2. Optionally add a `CombatAudioSystem` mapping `combat:hit`, `combat:death`, and invulnerability blocks to default cues.
  3. Route rapid combat SFX through `SoundBank.playCue(...)` with `cooldownMs >= 30` and `pitchJitter` (`1–2` semitones).

---

## 4. Verification & Hardening Results (Phase 5)

All checks passed after the final edit:
- `pnpm run check:agent-guardrails`: **PASS** (`check:duplication`: 1352 lines vs 1361 baseline, -9 lines)
- `pnpm --filter @arcadekernel/core test -- collision`: **PASS** (2/2 suites, 11/11 tests)
- `pnpm --filter @arcadekernel/gameplay-kit test -- combat`: **PASS** (2/2 suites, 8/8 tests)
- `pnpm run ci`: **PASS** (`build:core`, `@arcadekernel/gameplay-kit build`, `check:agent-guardrails`, `docs:check` 7/7, `typecheck:app`, `bench:asteroids:smoke` 6/6)
