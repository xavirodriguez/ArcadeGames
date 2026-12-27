/**
 * Vertical Shmup boss phase machine (ST-095A).
 *
 * Stateless, tick-driven, rollback-safe. All phase state lives on the
 * serializable `BossPhaseComponent`; the `ShmupBossResult` world resource is
 * snapshot-registered by ST-091A. No `Date.now`, `Math.random`, or
 * `performance.now` — only fixed simulation ticks.
 *
 * Responsibilities:
 *   - Count phaseTick and bossTick each simulation tick.
 *   - Advance phase at phase timeout (2700 ticks = 45 s) without bonus.
 *   - Resolve TIMEOUT at global cap (8100 ticks = 135 s).
 *   - Resolve CAPTURED on boss death, paying phase clear / no-miss /
 *     no-bomb / time bonuses exactly once.
 *   - Track phaseMissed / phaseBombed via combat:hit / shmup:bomb events.
 *   - Emit shmup:boss_phase_clear, shmup:boss_no_miss, shmup:boss_no_bomb,
 *     shmup:boss_time_bonus, shmup:boss_captured for ST-096A / ST-097A.
 *
 * Runs in SystemPhase.Simulation (priority -1, after ShmupBossPhaseSystem so
 * HP-driven phase transitions are observed before tick bookkeeping).
 */

import { System, World } from "@arcadekernel/core";
import {
  ShmupComponentRegistry,
  ShmupEventRegistry,
  ShmupStageResult,
} from "../types/ShmupTypes";
import type { BossPhase } from "../boss/bossPhase";
import { SHMUP_BOSS_RESULT_RESOURCE } from "../types/ShmupStageSchema";
import { ShmupConfig } from "../types/ShmupConfigSchema";
import {
  phaseBonus,
  noMissBonus,
  noBombBonus,
  timeBonus,
} from "../scoring/scoreMath";

/** Fixed ticks per phase budget: 45 s @ 60 Hz. */
const PHASE_TICKS = 2700;
/** Global boss cap: 3 phases × 45 s = 135 s @ 60 Hz. */
const GLOBAL_TICKS = 8100;

function findBoss(
  world: World<ShmupComponentRegistry, ShmupEventRegistry>
): number | undefined {
  return world
    .query("ShmupEnemy", "Health", "BossPhase")
    .find(
      (entity) =>
        world.getComponent(entity, "ShmupEnemy")?.archetype === "boss"
    );
}

export class ShmupBossSystem extends System<
  ShmupComponentRegistry,
  ShmupEventRegistry
> {
  private subscribed = false;

  update(world: World<ShmupComponentRegistry, ShmupEventRegistry>, _dt: number): void {
    const state = world.getSingleton("ShmupGameState");
    if (!state || state.stageSection !== "BOSS") return;

    const bossResult = world.getResource<ShmupStageResult | undefined>(
      SHMUP_BOSS_RESULT_RESOURCE
    );
    if (bossResult === "CAPTURED" || bossResult === "TIMEOUT") return;

    const boss = findBoss(world);
    if (boss === undefined) return;

    const health = world.getComponent(boss, "Health");
    const bossPhase = world.getMutableComponent(boss, "BossPhase");
    if (!health || !bossPhase) return;

    // Boss destroyed → CAPTURED (exactly once; idempotent via the result resource).
    if (health.current <= 0) {
      world.setResource(SHMUP_BOSS_RESULT_RESOURCE, "CAPTURED");
      const bus = world.getEventBus();
      bus?.emitDeferred("shmup:boss_captured", {
        hp: 0,
        phase: bossPhase.phase,
      });
      this.payPhaseClearBonuses(world, bossPhase.phase, bossPhase);
      return;
    }

    // Tick timers (fixed simulation ticks only).
    bossPhase.phaseTick += 1;
    bossPhase.bossTick += 1;

    // Detect HP-driven phase transitions from ShmupBossPhaseSystem: reset the
    // phase timer and per-phase flags so the new phase starts cleanly.
    if (bossPhase.phase !== bossPhase.trackedPhase) {
      bossPhase.trackedPhase = bossPhase.phase;
      bossPhase.phaseTick = 0;
      bossPhase.phaseMissed = false;
      bossPhase.phaseBombed = false;
    }

    // Phase timeout: advance without bonus.
    if (bossPhase.phaseTick >= PHASE_TICKS && bossPhase.phase < 3) {
      bossPhase.phase = (bossPhase.phase + 1) as BossPhase;
      bossPhase.phaseTick = 0;
      bossPhase.phaseMissed = false;
      bossPhase.phaseBombed = false;
      bossPhase.trackedPhase = bossPhase.phase;
      // No bonus is paid on a phase timeout.
    }

    // Global timeout: TIMEOUT, no capture bonus, stage still completes.
    if (bossPhase.bossTick >= GLOBAL_TICKS) {
      world.setResource(SHMUP_BOSS_RESULT_RESOURCE, "TIMEOUT");
    }
  }

  onRegister(world: World<ShmupComponentRegistry, ShmupEventRegistry>): void {
    if (this.subscribed) return;
    this.subscribed = true;
    const bus = world.getEventBus();
    if (!bus) return;

    // Player hit during a phase suppresses the no-miss bonus for that phase.
    bus.on("combat:hit", (event) => {
      const { targetEntity } = event as { targetEntity: number };
      const player = world.getComponent(targetEntity, "ShmupPlayer");
      if (!player) return;
      const boss = findBoss(world);
      if (boss === undefined) return;
      const bossPhase = world.getMutableComponent(boss, "BossPhase");
      if (bossPhase) bossPhase.phaseMissed = true;
    });

    // Bomb use during a phase suppresses the no-bomb bonus for that phase.
    bus.on("shmup:bomb", () => {
      const boss = findBoss(world);
      if (boss === undefined) return;
      const bossPhase = world.getMutableComponent(boss, "BossPhase");
      if (bossPhase) bossPhase.phaseBombed = true;
    });
  }

  /**
   * Pay the phase-clear bonus bundle (phase clear + optional no-miss /
   * no-bomb + time) for a completed phase. Emits deferred events consumed by
   * ScoringSystem (ST-096A). Called exactly once on CAPTURED.
   */
  private payPhaseClearBonuses(
    world: World<ShmupComponentRegistry, ShmupEventRegistry>,
    phase: number,
    bossPhase: { phaseMissed: boolean; phaseBombed: boolean; phaseTick: number }
  ): void {
    const bus = world.getEventBus();
    if (!bus) return;

    bus.emitDeferred("shmup:boss_phase_clear", { phase });

    if (!bossPhase.phaseMissed) {
      bus.emitDeferred("shmup:boss_no_miss", { phase });
    }
    if (!bossPhase.phaseBombed) {
      bus.emitDeferred("shmup:boss_no_bomb", { phase });
    }

    const secondsRemaining = Math.max(0, (PHASE_TICKS - bossPhase.phaseTick) / 60);
    bus.emitDeferred("shmup:boss_time_bonus", { secondsRemaining });
  }
}
