import { System, World } from "@tiny-aster/core";
import { SHOGUN_SEG_LENGTH, getBiomeForSegment } from "../shogunRules";
import type { ShogunConfig } from "../types/ShogunConfigSchema";
import {
  SHOGUN_CHECKPOINT_BONUS_SEC,
  SHOGUN_CHECKPOINT_BONUS_TICKS,
  SHOGUN_FINISH_Z,
  type ShogunComponentRegistry,
  type ShogunEventRegistry,
} from "../types/ShogunTypes";

/**
 * Evaluates distance scoring, tick-based countdown timer, biome checkpoints (+18s),
 * and victory/defeat conditions in SystemPhase.GameRules.
 */
export class ShogunRaceRulesSystem extends System<ShogunComponentRegistry, ShogunEventRegistry> {
  public override update(
    world: World<ShogunComponentRegistry, ShogunEventRegistry>,
    deltaTime: number
  ): void {
    const shogun = world.getSingleton("ShogunState");
    const meta = world.getSingleton("MetaState");
    if (!shogun || !meta || shogun.isGameOver) return;

    const config = world.getResource<ShogunConfig>("GameConfig");
    const timeScale = Math.max(0.25, Math.min(2, config?.timeScale ?? 1));
    const dt = Math.min(Math.max(0, deltaTime), 0.05) * timeScale;

    let checkpointEvent: {
      biomeIndex: number;
      biomeName: string;
      timeBonus: number;
      timeLeft: number;
    } | null = null;
    let victoryScore: { score: number; timeLeft: number } | null = null;
    let defeatResult: { score: number; reason: "timeout" | "escaped" } | null = null;

    let nextScore = meta.score;
    let nextWave = meta.wave;
    let nextBest = meta.bestScore;
    let nextOutcome = meta.outcome;

    world.mutateSingleton("ShogunState", (s) => {
      const distPoints = Math.floor((s.playerZ - s.prevPlayerZ) * 0.08);
      if (distPoints > 0) {
        nextScore += distPoints;
      }

      // Tick-accurate countdown (78s = 4680 ticks; checkpoint +18s = +1080 ticks)
      if (timeScale === 1) {
        s.timeLeftTicks = Math.max(0, s.timeLeftTicks - 1);
        s.timeLeft = s.timeLeftTicks / 60;
      } else {
        s.timeLeft = Math.max(0, s.timeLeft - dt);
        s.timeLeftTicks = Math.max(0, Math.round(s.timeLeft * 60));
      }

      const nextSegIdx = Math.floor(s.playerZ / SHOGUN_SEG_LENGTH);
      const biome = getBiomeForSegment(nextSegIdx);
      if (biome.index !== s.biomeIndex) {
        s.biomeIndex = biome.index;
        nextWave = biome.index + 1;
        s.bannerText = `${biome.name}  +${SHOGUN_CHECKPOINT_BONUS_SEC}s`;
        s.bannerTimer = 2.6;
        if (biome.index > s.lastCheckpoint) {
          s.lastCheckpoint = biome.index;
          s.timeLeftTicks += SHOGUN_CHECKPOINT_BONUS_TICKS;
          s.timeLeft = s.timeLeftTicks / 60;
          nextScore += 500;
          checkpointEvent = {
            biomeIndex: biome.index,
            biomeName: biome.name,
            timeBonus: SHOGUN_CHECKPOINT_BONUS_SEC,
            timeLeft: s.timeLeft,
          };
        }
      }

      const caughtFugitive = s.playerZ >= s.fugitiveZ - 160;
      const reachedCastleFirst =
        s.playerZ >= SHOGUN_FINISH_Z && s.playerZ >= s.fugitiveZ - 500;

      if (caughtFugitive || reachedCastleFirst) {
        s.caught = true;
        s.isGameOver = true;
        s.outcome = "victory";
        nextScore += Math.round(s.timeLeft * 80) + 1500;
        nextOutcome = "victory";
        nextBest = Math.max(nextBest, nextScore);
        victoryScore = { score: nextScore, timeLeft: s.timeLeft };
        return;
      }

      if (s.timeLeftTicks <= 0 || (s.playerZ >= SHOGUN_FINISH_Z && !caughtFugitive)) {
        s.isGameOver = true;
        s.outcome = "defeat";
        nextOutcome = "defeat";
        nextBest = Math.max(nextBest, nextScore);
        defeatResult = {
          score: nextScore,
          reason: s.timeLeftTicks <= 0 ? "timeout" : "escaped",
        };
      }
    });

    const gapMeters = Math.max(0, Math.round((shogun.fugitiveZ - shogun.playerZ) / 100));
    world.mutateSingleton("MetaState", (m) => {
      m.score = nextScore;
      m.wave = nextWave;
      m.bestScore = nextBest;
      m.outcome = nextOutcome;
      m.secondaryValue = gapMeters;
    });

    if (checkpointEvent !== null) {
      world.getEventBus().emit("shogun:checkpoint", checkpointEvent);
      world.getEventBus().emit("shogun:sfx", { name: "gong" });
    }
    if (victoryScore !== null) {
      world.getEventBus().emit("shogun:victory", victoryScore);
      world.getEventBus().emit("shogun:sfx", { name: "victory" });
    } else if (defeatResult !== null) {
      world.getEventBus().emit("shogun:defeat", defeatResult);
      world.getEventBus().emit("shogun:sfx", { name: "gameover" });
    }
  }
}
