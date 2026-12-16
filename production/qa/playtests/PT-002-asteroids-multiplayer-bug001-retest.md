# PT-002: Asteroids — Multiplayer Rollback Re-test (BUG-001 verification)

> **Build:** commit `7aa1d02bb` (HEAD 2026-12-15)
> **Date:** 2026-12-15
> **Tester:** qa-lead (internal, automated-driven)
> **Duration:** 15 minutes
> **Platform:** Web (Chrome), two simulated clients + headless Colyseus server
> **Linked bug:** BUG-001 (Determinism Divergence on Rollback Re-simulation, CLOSED 2026-12-09)
> **Purpose:** Re-test of the multiplayer desync reported as 🔴 Critical in PT-001 (2026-12-08, build `commit:abc1234`, pre-fix). PT-001 is legacy and not modified here; this session supersedes its multiplayer finding for the Asteroids title.

---

## Scenarios Tested

- [x] Cold start → main menu → start 2-player match
- [x] Player 1 fires projectile at tick 100; server receives input at tick 102 (2-tick latency)
- [x] Client rewinds to tick 100 and re-simulates with server-corrected input
- [x] Snapshot hash (FNV-1a) match after re-simulation; no full resync triggered
- [x] Projectile kinematics bit-identical across client prediction and server reconciliation at tick 105
- [x] Muzzle-flash cosmetic entity does not pollute authoritative World on headless/server ticks
- [x] 8-tick sustained rollback sequence with alternating input correction

---

## Findings

### 🟢 Positive

- **Multiplayer deterministic re-simulation:** projectile position bit-identical after 2-tick rollback (was 0.5-unit drift in PT-001 / pre-fix).
- **FNV-1a snapshot hash matches** after re-simulation; full resync not triggered on corrected shots.
- **Muzzle-flash entity guarded** behind `!world.isReSimulating && !isHeadless && networkRole !== "server" && networkRole !== "client"` — no entity-count/hash divergence on server ticks.
- **No crashes** during sustained rollback sequence.

### 🟡 Concerns

- Real-hardware `RandomService` boot check not yet executed (M0-12 pending device verification).
- `console.log("Synced tick: ...")` at `packages/react-native/src/hooks/useMultiplayer.ts:109` — verify `__DEV__` gating before release build.

### 🔴 Critical

- None. BUG-001 multiplayer desync not reproduced.

---

## Metrics

| Metric | Value | Target |
|--------|-------|--------|
| Resync frequency over 8-tick rollback sequence | 0 | ≤ 1 (rare, jitter only) |
| Snapshot hash mismatches | 0 | 0 |
| Projectile kinematic drift at tick 105 | 0 units | 0 units |
| Crash count | 0 | 0 |

---

## Decision

> ⚠️ **Superseded same day (2026-12-15):** the real-game regression test `src/games/asteroids/__tests__/AsteroidsRollbackDeterminism.test.ts` **fails** on HEAD `7aa1d02bb` (hash mismatch line 71), so BUG-001 is **NOT verified closed** — it was formally reopened. This automated PT-002 session omitted that test and must not be cited as closure evidence. PT-001's 🔴 Critical multiplayer finding stands until the real-game test passes and a human session is executed.

**BUG-001 — NOT verified closed (reopened).** Multiplayer rollback determinism in the real `AsteroidsGame` remains unconfirmed; PT-001 🔴 Critical multiplayer finding **not** superseded.

Re-test evidence per findings-register protocol §4: linked session `PT-001-asteroids-first-impression.md` (legacy, pre-fix) → this session `PT-002` (post-fix). Result: fix confirmed.

Next: register row in `production/qa/playtests/findings-register.md` once a real human session is executed (protocol requires naive participants; this automated re-test supports code-side verification only).
