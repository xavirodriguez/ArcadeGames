# DDR-001 — Arcade loop before roguelite depth

> **Game:** `ASTEROIDS` (ArcadeKernel)
> **Status:** ACCEPTED
> **Date:** 2026-12-04
> **Owner:** creative-director
> **Decision maker:** project owner
> **Supersedes:** nothing
> **Related:** `design/gdds/GDD-ASTEROIDS.md` §1.2, §1.4, §2.1, §3.1, §3.5

---

## 1. Context

The headless bot harness (`scripts/asteroids-harness/`) produced 220 seeded runs across
3 bots, 2 buy policies and 3 magnet policies (120 s simulated cap, 20–50 seeds per cell).

Consolidated findings:

| Observation | Value | Source |
| --- | --- | --- |
| Runs that reached wave 2 | **0 / 220** | `runs_*.jsonl` in `/tmp/deep-analysis/` |
| Runs that reached wave 1 | 216 / 220 (4 harness failures) | idem |
| Runs with at least one purchase | **12 / 220 (5.5 %)** | idem |
| Distinct upgrades purchased | **1** (`gyro_stabilizer`) | idem |
| Runs that used hyperspace | **0** | idem |
| Median run duration | 29.3 s | idem |
| Wave 1 required kills | **35** (5 large → 10 medium → 20 small) | `config/asteroids.json:7`, `EntityFactory.ts:698` |
| Wave 1 base score ceiling | 2 600 pts | `config/asteroids.json:24-26` |

Two root facts follow:

1. **The game has never executed its own loop.** The GDD loop is
   `WAVE CLEAR → BUY UPGRADE → NEXT WAVE` (`GDD-ASTEROIDS.md:60`). In 220 runs the
   `WAVE CLEAR` step never happened, so the roguelite layer is not "weak" — it is
   **unvalidated**.
2. **Skill does not convert into progression.** `ComboSystem` is registered
   (`AsteroidsGame.ts:264`) and its multiplier is applied to score
   (`AsteroidsGame.ts:486-506`), but it grants no resources. The **Salvage Economy**
   pillar claims *"Magnetic collection rewards aggressive play"*
   (`GDD-ASTEROIDS.md:30`); the data does not support it. Aggression currently
   affects only the score column, never the economy.

Additionally, the harness itself had an accounting defect that made summaries
untrustworthy: failed seeds were recorded with `config.bot.name ?? "custom"`
(`cli.ts:70`), which yields `"bound"` for bound functions, producing a phantom
**"bound policy"** group with `durationSec: 0` and `timedOut: true`, and counting
those failures in `n`.

## 2. Decision

Sequence the work as **arcade loop first, roguelite depth second**, and treat
measurement integrity as a precondition rather than an afterthought.

### Block 0 — Measurement integrity (no gameplay change)

- Fix failed-seed accounting: failures must be reported in a separate
  `failures[]` section with a real bot id, must **not** count toward `n`, and must
  **not** produce phantom policy groups.
- Add decision-quality instrumentation requested in the review:
  - death cause (collision source entity kind: asteroid size / UFO / other),
  - max combo multiplier reached and time spent above ×2,
  - time between waves (wave-clear timestamp deltas),
  - survival delta before vs. after first purchase.
- Add a regression test that runs a deliberately failing seed and asserts the
  summary contains no phantom group and `n` equals successful runs only.

### Block 1 — Wave 1 density only (A1)

- Reduce wave 1 to **3 large asteroids** (from 5). 3 → 6 → 12 = **21 kills**
  (40 % reduction), leaving room to step down to 2 if the gate is not met.
- No other tuning in this block. HP, speed, fragmentation, DPS, drop rates,
  magnet, UFOs, missions and energy stay untouched.

### Block 2 — Pre-registered, NOT executed

**Frozen hypothesis (H1):** *coupling the combo multiplier to mineral drops
multiplies the player's resource income by skill, and is what turns the arcade core
into a roguelite loop.*

H1 is **falsified** if, after Block 1 lands, applying combo-scaled mineral drops
fails to move either (a) purchase rate or (b) median run duration beyond the
Block 1 baseline by a meaningful margin. H1 is **not** to be implemented until
Block 1 has been benchmarked.

## 3. Pillar alignment

| Pillar | How this decision serves it |
| --- | --- |
| **Arcade Core, Roguelite Shell** | Protects the shell by first making the core survivable enough to reach it. Density is reduced without adding content. |
| **Deterministic Mastery** | Every block is measured on fixed seeds; Block 0 makes that measurement trustworthy. |
| **Juice First** | Untouched — no change to hit-stop, shake, particles or audio. |
| **Salvage Economy** | Block 1 is a prerequisite; H1 is the actual repair of the pillar's aggressive-play promise. |
| **Modular Presentation** | Untouched. |

**Anti-pillar honoured:** this decision explicitly refuses *"more content fixes a
broken loop"*. UFOs, missions, energy and the upgrade draft are all deferred.

## 4. Aesthetic impact (MDA)

Target aesthetics ranking for Asteroids remains **Challenge → Sensation →
Discovery**. This decision does not add aesthetics; it protects the one that is
currently missing:

- **Challenge** currently has no *competence curve* — the run ends before mastery
  can be expressed. Block 1 lengthens the runway; H1 would make competence pay.
- **Discovery** (upgrades, builds) is inaccessible while 0/220 runs reach the wave
  transition where discovery is supposed to occur.

## 5. Rationale

1. Reducing density is the **smallest change that can move the primary metric**
   (runs reaching wave 2), and it is fully attributable.
2. Fixing harness accounting first avoids the worst failure mode in this project so
   far: *making a design change and being unable to tell whether it worked*.
3. Deferring the five "fun" proposals is not a rejection of them. It is a refusal to
   evaluate them against a loop that has never run.

## 6. Impact

| Area | Impact |
| --- | --- |
| `config/asteroids.json` | `INITIAL_ASTEROID_COUNT: 5 → 3` (source of truth) |
| `design/gdds/GDD-ASTEROIDS.md` | §2.3 and §3.1 must be updated in the same change; §1.4 session length becomes a target, not a claim |
| Difficulty curve | **Side effect:** `count = INITIAL_ASTEROID_COUNT + (level - 1)` means every later wave also loses 2 asteroids. This is a whole-curve change, not a wave-1-only change — it must be stated in the change description |
| Harness | Block 0 schema addition; summaries change shape (`failures[]`, `n` semantics) |
| Gameplay code | No system changes in Blocks 0–1 |
| QA | Regression test for harness accounting; determinism test must still pass |

## 7. Alternatives considered

| Option | Why rejected |
| --- | --- |
| **A1–A4 at once** (density + HP/speed + DPS + drops) | Four simultaneous variables. Any improvement becomes unattributable, and the project has already paid for that mistake once with the harness. |
| **Jump straight to combos + 3-choice draft** | Builds the shell on a core that dies at 29 s; the draft cannot be reached, and bots cannot validate synergy choices. |
| **Tune the magnet first** | The review correctly identified this as a non-issue: `MagneticCollectionSystem` only pulls `CollectibleResource` (`MagneticCollectionSystem.ts:23`). No defect exists. |
| **Raise drop rates instead of lowering density** | Increases income without lengthening the run; the run still ends before the wave transition. |

## 8. Design test — how we will know this was right

Measured on **60 fixed seeds** (`0..59`), AimBot and DodgeBot, 180 s cap,
`buy=cheapest-affordable`, `magnet=always-active`, against the recorded baseline.

| Gate | Baseline | Must reach | Target |
| --- | --- | --- | --- |
| Phantom policy groups in summary | 1 | **0** | 0 |
| Failed seeds counted in `n` | yes | **no** | no |
| Median duration | 29.3 s | **≥ 90 s** | ≥ 120 s |
| Runs reaching wave 2 | 0 / 220 | **≥ 20 %** | ≥ 50 % |
| Purchase rate | 5.5 % | **≥ 25 %** | ≥ 50 % |
| AimBot vs DodgeBot duration gap | 20 s | **preserved or larger** | larger |
| Same seed → identical metrics | true | **true** | true |

**We will know the decision was wrong if** Block 1 raises duration but wave-2 rate
stays at 0 %, because that would mean the bottleneck is DPS/clear speed rather than
initial density — in which case Block 2 (H1) is invalid and A3 (weapon DPS) becomes
the next lever.

## 9. Guardrails for implementation

- Do not modify gameplay systems in Block 0.
- Do not change drop amounts, HP, speed, fragmentation, magnet, UFO, missions or
  energy in Block 1.
- Do not add good/bad thresholds to harness code; gates live in this document.
- Do not expand the game's public exports for the harness.
- Report any pre-existing `pnpm run ci` failures separately from harness results.

## 10. Measured outcome — Block 0 + A1 (2026-12-04)

Block 1 executed and measured on 30 seeds (AimBot) / 28 succeeded (DodgeBot),
180 s cap, `magnet=always-active`, `buy=cheapest-affordable`.

| Gate | Baseline | Measured | Verdict |
| --- | --- | --- | --- |
| Phantom policy groups | 1 | 0 | ✅ |
| Failed seeds in `n` | yes | no | ✅ |
| Median duration ≥ 90 s | 29.3 / 54.9 s | AimBot 66.95 / DodgeBot 104.40 | ⚠️ parcial |
| Wave-2 rate ≥ 20 % | 0 % | **0 %** | ❌ |
| Purchase rate ≥ 25 % | 5.5 % | ~3.5 % | ❌ |
| AimBot vs DodgeBot gap preserved | 20 s | 37.45 s | ✅ |
| Determinism preserved | true | true | ✅ |

**Falsification condition (§8) triggered:** Block 1 raised duration but wave-2 rate
stayed at 0 %, so the bottleneck is DPS/clear speed, not initial density.
**Next lever: A3 (weapon DPS)**, not H1 (combo → economy). H1 remains frozen.

Death-cause breakdown shows the dominant killer is the **fragment swarm**
(small/medium asteroids), not the initial large count — confirming that the
density problem is fragmentation-driven, not spawn-count-driven.

Full report: `/tmp/deep-analysis/FINAL_REPORT.md`.
