import { System, World } from "@arcadekernel/core";
import { ShmupComponentRegistry, ShmupEventRegistry } from "../types/ShmupTypes";
import type { ShmupConfig } from "../types/ShmupConfigSchema";
import {
  SHMUP_WAVES_RESOURCE,
  deriveStageSpawnSeed,
  deriveStageSpawnUnit,
  type ShmupStage1WavesConfig,
  type ShmupWaveFormation
} from "../types/ShmupWavesSchema";
import { createEnemy } from "../EntityFactory";

/** Enemy scaling wave per authored section/index (deterministic, never shared-RNG driven). */
const SECTION_WAVE: Record<"A" | "B" | "C", number> = { A: 1, B: 2, C: 3 };

const SPAWN_X_PURPOSE = "spawn-x";
const PATTERN_PURPOSE = "bullet-pattern";

/**
 * Stateless Stage 1 wave director (ST-093A, ADR-001): formations fire when the
 * slice `sectionTick` exactly equals their authored tick, so the schedule is a
 * pure function of (`stageSeed`, `spawnId`) and never of kill order, wall time,
 * or shared-RNG consumption. The only mutable state is the serialized
 * `spawnId` counter on `ShmupGameState`; every spawn derives its position and
 * pattern stream from `deriveStageSpawnSeed(stageSeed, spawnId, purpose)`.
 *
 * Registered only in slice mode (see `ShmupGameScene`); endless mode keeps the
 * `ShmupSpawnSystem` byte-identical. The single mid-boss spawns late in section
 * B as a boss-archetype enemy capped to two patterns, so `StageRuntimeSystem`'s
 * section-B gate observes and releases it organically through combat deaths.
 */
export class StageWaveDirectorSystem extends System<ShmupComponentRegistry, ShmupEventRegistry> {
  update(world: World<ShmupComponentRegistry, ShmupEventRegistry>, _deltaTime: number): void {
    if (world.getResource("IsPaused") === true) return;
    const waves = world.getResource<ShmupStage1WavesConfig>(SHMUP_WAVES_RESOURCE);
    if (!waves) return;
    const config = world.getResource<ShmupConfig>("GameConfig");
    if (!config) return;

    const state = world.getSingleton("ShmupGameState");
    if (!state || state.isGameOver) return;
    const section = state.stageSection;
    if (section !== "A" && section !== "B" && section !== "C") return;
    const sectionTick = state.sectionTick ?? 0;
    const stageTick = state.stageTick ?? 0;
    const stageSeed = state.stageSeed ?? world.gameplayRandom.getSeed();
    const initialSpawnId = state.spawnId ?? 0;
    let nextSpawnId = initialSpawnId;

    const spawnFormationEnemy = (formation: ShmupWaveFormation, slot: number): void => {
      const spawnId = nextSpawnId;
      nextSpawnId += 1;
      const x = 60 + deriveStageSpawnUnit(stageSeed, spawnId, SPAWN_X_PURPOSE) * (config.WORLD_WIDTH - 120);
      const patternSeed = deriveStageSpawnSeed(stageSeed, spawnId, PATTERN_PURPOSE);
      // 10px slot stagger keeps every slot (count <= 12) above the enemy
      // boundary minY (-2 * OFFSCREEN_MARGIN), which would reclaim deeper spawns.
      createEnemy(world, x, -40 - slot * 10, formation.kind, SECTION_WAVE[formation.section], formation.archetype, {
        spawnId,
        isCarrier: slot < formation.carrierCount,
        patternSeed,
        patternCooldown: 0.8 + (patternSeed / 4294967296) * 0.5
      });
    };

    for (const formation of waves.formations) {
      if (formation.section !== section || formation.tick !== sectionTick) continue;
      for (let slot = 0; slot < formation.count; slot += 1) {
        spawnFormationEnemy(formation, slot);
      }
    }

    let midBossSpawnId: number | undefined;
    if (section === "B" && waves.midBoss.tick === sectionTick) {
      midBossSpawnId = nextSpawnId;
      nextSpawnId += 1;
      const patternSeed = deriveStageSpawnSeed(stageSeed, midBossSpawnId, PATTERN_PURPOSE);
      createEnemy(world, config.WORLD_WIDTH / 2, -90, "boss", SECTION_WAVE.B, "boss", {
        spawnId: midBossSpawnId,
        patternSeed,
        patternCooldown: 0.8 + (patternSeed / 4294967296) * 0.5,
        bossHp: waves.midBoss.hp,
        bossMaxPhase: waves.midBoss.patternCount
      });
    }

    if (nextSpawnId !== initialSpawnId) {
      world.mutateSingleton("ShmupGameState", (s) => {
        s.spawnId = nextSpawnId;
      });
    }

    if (midBossSpawnId !== undefined) {
      world.getEventBus()?.emitDeferred("shmup:mid_boss_entry", {
        stageTick,
        spawnId: midBossSpawnId,
        hp: waves.midBoss.hp
      });
    }
  }
}
