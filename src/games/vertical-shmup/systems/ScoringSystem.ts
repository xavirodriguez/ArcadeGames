/**
 * Vertical Shmup scoring v2 (Model B) — stateless GameRules system.
 *
 * All scoring state lives on `ShmupGameState` (snapshot-safe):
 *   grazeStreak, grazeMultiplierBP, grazeLastTick, processedGrazeCount,
 *   extendsGranted, continueCount, isContinueRun.
 *
 * Pure math lives in `scoring/scoreMath.ts`; this system only applies it to
 * state and owns event subscriptions. Zero instance fields.
 *
 * Runs in SystemPhase.GameRules with priority -1 so it observes same-tick
 * grazes (ShmupGrazeSystem) and kills (deferred shmup:kill flushed at end of
 * tick). Streak decay and graze processing are tick-based; never wall-clock.
 */

import { System, World } from "@arcadekernel/core";
import { ShmupComponentRegistry, ShmupEventRegistry } from "../types/ShmupTypes";
import { ShmupConfig } from "../types/ShmupConfigSchema";
import {
  grazeMultiplierBP,
  grazeScore,
  nextExtendThreshold,
  phaseBonus,
  noMissBonus,
  noBombBonus,
  timeBonus,
  stageClearBonus,
} from "../scoring/scoreMath";
import { grantLives, DEFAULT_PLAYER_MAX_LIVES } from "../player/powerMath";

const GRAZE_BASE = 100;
const STREAK_DECAY_TICKS = 120;
const EXTEND_AT_MAX_BONUS = 100000;

export class ScoringSystem extends System<ShmupComponentRegistry, ShmupEventRegistry> {
  private subscribed = false;

  update(world: World<ShmupComponentRegistry, ShmupEventRegistry>, _dt: number): void {
    const state = world.getSingleton("ShmupGameState");
    if (!state || state.isGameOver) return;

    const tick = world.tick;

    // Streak decay: 120 ticks (2 s) without graze → streak 0, multiplier 1.0x.
    const lastTick = state.grazeLastTick ?? 0;
    if ((state.grazeStreak ?? 0) > 0 && tick - lastTick >= STREAK_DECAY_TICKS) {
      world.mutateSingleton("ShmupGameState", (s) => {
        s.grazeStreak = 0;
        s.grazeMultiplierBP = 1000;
      });
    }

    // Process NEW grazes since processedGrazeCount. Each graze: streak++,
    // bp from new streak, score += floor(100 * bp / 1000), grazeLastTick = tick.
    const processed = state.processedGrazeCount ?? 0;
    const total = state.grazeCount ?? 0;
    const pending = total - processed;
    if (pending > 0) {
      const config = world.getResource<ShmupConfig>("GameConfig");
      const base = config?.GRAZE_BASE ?? GRAZE_BASE;
      let streak = state.grazeStreak ?? 0;
      let bp = state.grazeMultiplierBP ?? 1000;
      let gained = 0;
      for (let i = 0; i < pending; i += 1) {
        streak += 1;
        bp = grazeMultiplierBP(streak);
        gained += grazeScore(base, bp);
      }
      world.mutateSingleton("ShmupGameState", (s) => {
        s.score += gained;
        s.grazeStreak = streak;
        s.grazeMultiplierBP = bp;
        s.grazeLastTick = tick;
        s.processedGrazeCount = total;
      });
      this.checkExtends(world);
    }
  }

  onRegister(world: World<ShmupComponentRegistry, ShmupEventRegistry>): void {
    if (this.subscribed) return;
    this.subscribed = true;
    const bus = world.getEventBus();

    // Kills receive the current graze multiplier (Model B). Payload score is
    // the base enemy score (combo multiplier is juice/visuals only). Mid-boss
    // (archetype "boss") is a fixed value with NO multiplier per scoring-v2.md;
    // its archetype is still present when shmup:kill is emitted, so we can
    // skip the multiplier there. Regular enemies keep the multiplier.
    bus?.on("shmup:kill", (payload) => {
      const { entity, score: killBase } = payload as {
        entity: number;
        score: number;
      };
      const state = world.getSingleton("ShmupGameState");
      if (!state || state.isGameOver) return;
      const enemy = world.getComponent(entity, "ShmupEnemy");
      const isMidBoss = enemy?.archetype === "boss";
      const bp = isMidBoss ? 1000 : (state.grazeMultiplierBP ?? 1000);
      const add = grazeScore(Math.max(0, Math.floor(killBase)), bp);
      world.mutateSingleton("ShmupGameState", (s) => {
        s.score += add;
      });
      this.checkExtends(world);
    });

    // Stage clear: 250000 only when CAPTURED, 0 on TIMEOUT.
    bus?.on("shmup:stage_clear", (payload) => {
      const { result } = payload as { result: "CAPTURED" | "TIMEOUT" };
      const state = world.getSingleton("ShmupGameState");
      if (!state) return;
      world.mutateSingleton("ShmupGameState", (s) => {
        s.score += stageClearBonus(result);
      });
      world.getEventBus()?.emitDeferred("shmup:capture_or_timeout", { result });
      this.checkExtends(world);
    });

    // Boss bonuses (defensive — ST-095A emits these later).
    bus?.on("shmup:boss_phase_clear", (payload) => {
      const { phase } = payload as { phase: number };
      const state = world.getSingleton("ShmupGameState");
      if (!state) return;
      world.mutateSingleton("ShmupGameState", (s) => {
        s.score += phaseBonus(phase);
      });
      this.checkExtends(world);
    });
    bus?.on("shmup:boss_no_miss", (payload) => {
      const { phase } = payload as { phase: number };
      const state = world.getSingleton("ShmupGameState");
      if (!state) return;
      world.mutateSingleton("ShmupGameState", (s) => {
        s.score += noMissBonus(phase);
      });
      this.checkExtends(world);
    });
    bus?.on("shmup:boss_no_bomb", (payload) => {
      const { phase } = payload as { phase: number };
      const state = world.getSingleton("ShmupGameState");
      if (!state) return;
      world.mutateSingleton("ShmupGameState", (s) => {
        s.score += noBombBonus(phase);
      });
      this.checkExtends(world);
    });
    bus?.on("shmup:boss_time_bonus", (payload) => {
      const { secondsRemaining } = payload as { secondsRemaining: number };
      const state = world.getSingleton("ShmupGameState");
      if (!state) return;
      world.mutateSingleton("ShmupGameState", (s) => {
        s.score += timeBonus(secondsRemaining);
      });
      this.checkExtends(world);
    });
  }

  /**
   * ST-097A seam: continue resets score/streak/multiplier/extends and marks the
   * run as CONTINUE. Emits shmup:continue_used for ST-102A/ST-103A.
   */
  public useContinue(world: World<ShmupComponentRegistry, ShmupEventRegistry>): void {
    const state = world.getSingleton("ShmupGameState");
    if (!state) return;
    const continueCount = (state.continueCount ?? 0) + 1;
    world.mutateSingleton("ShmupGameState", (s) => {
      s.score = 0;
      s.grazeStreak = 0;
      s.grazeMultiplierBP = 1000;
      s.extendsGranted = 0;
      s.isContinueRun = true;
      s.continueCount = continueCount;
    });
    world.getEventBus()?.emitDeferred("shmup:continue_used", { continueCount });
  }

  /** ST-103A telemetry seam: first death of the run. */
  public recordFirstDeath(world: World<ShmupComponentRegistry, ShmupEventRegistry>): void {
    world.getEventBus()?.emitDeferred("shmup:first_death", {});
  }

  /** Grant every extend the current score has crossed (catches up after big bonuses). */
  private checkExtends(world: World<ShmupComponentRegistry, ShmupEventRegistry>): void {
    const state = world.getSingleton("ShmupGameState");
    if (!state) return;
    const config = world.getResource<ShmupConfig>("GameConfig");
    const maxLives = config?.PLAYER_MAX_LIVES ?? DEFAULT_PLAYER_MAX_LIVES;

    let score = state.score;
    let lives = state.lives ?? 0;
    let granted = state.extendsGranted ?? 0;
    let threshold = nextExtendThreshold(granted);
    let nextGranted = granted;

    while (score >= threshold) {
      if (lives >= maxLives) {
        score += EXTEND_AT_MAX_BONUS;
      } else {
        lives = grantLives(lives, 1, maxLives);
      }
      nextGranted += 1;
      threshold = nextExtendThreshold(nextGranted);
    }

    if (nextGranted !== granted) {
      world.mutateSingleton("ShmupGameState", (s) => {
        s.score = score;
        s.lives = lives;
        s.extendsGranted = nextGranted;
      });
      if (!world.isReSimulating) {
        world.getEventBus()?.emitDeferred("PlaySFX", {
          name: "shmup_extend",
          volume: 0.95,
          pitchRange: 0.03,
          cooldownMs: 1000
        });
      }
    }
  }
}
