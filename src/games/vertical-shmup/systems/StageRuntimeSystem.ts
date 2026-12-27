import { System, World } from "@arcadekernel/core";
import { ShmupComponentRegistry, ShmupEventRegistry, ShmupStageResult, ShmupStageSectionId } from "../types/ShmupTypes";
import {
  SHMUP_BOSS_RESULT_RESOURCE,
  SHMUP_STAGE_CONFIG_RESOURCE,
  getStageSection,
  type ShmupStageConfig
} from "../types/ShmupStageSchema";
import type { ShmupConfig } from "../types/ShmupConfigSchema";
import { createEnemy } from "../EntityFactory";

/**
 * Stateless Stage 1 runtime (ADR-001): every piece of stage state lives on the
 * serializable `ShmupGameState` singleton, and every timer is a tick counter
 * incremented once per simulation update. `deltaTime` is deliberately ignored,
 * so the same input stream replays bit-for-bit under rollback.
 *
 * Flow: A -> B -> C -> WARNING -> BOSS -> CLEAR. Section B carries a mid-boss
 * gate in the Stage 1 schema: while the gate is unresolved the stage stays in
 * B past its duration budget. The boss outcome itself (capture vs. timeout) is
 * owned by ST-095A; this system only consumes the `ShmupBossResult` world
 * resource and stays in BOSS while it is pending.
 */
export class StageRuntimeSystem extends System<ShmupComponentRegistry, ShmupEventRegistry> {
  /**
   * Advances the stage by exactly one fixed tick: increments the slice-mode
   * counters on `ShmupGameState`, applies any due section transition, then
   * performs deferred side effects (events, boss spawn). No-op outside slice
   * mode (no stage resource / no stage section) and once the stage has cleared.
   */
  update(world: World<ShmupComponentRegistry, ShmupEventRegistry>, _deltaTime: number): void {
    const stage = world.getResource<ShmupStageConfig>(SHMUP_STAGE_CONFIG_RESOURCE);
    if (!stage) return;

    const state = world.getSingleton("ShmupGameState");
    if (!state || state.isGameOver || !state.stageSection || state.stageSection === "CLEAR") return;

    const currentSection = state.stageSection;
    // The mid-boss evidence scan is only meaningful (and only paid for) in B.
    const bossAlive =
      currentSection === "B" &&
      world.query("ShmupEnemy").some((entity) => world.getComponent(entity, "ShmupEnemy")?.archetype === "boss");
    const bossResult = world.getResource<ShmupStageResult>(SHMUP_BOSS_RESULT_RESOURCE);

    // Mid-boss lifecycle evidence, read before mutation. A boss-archetype enemy
    // observed during B is the mid-boss; once seen and gone, the gate resolves.
    // An external system may also set `midBossResolved` directly.
    const midBossSeen = state.midBossSeen === true || (currentSection === "B" && bossAlive);
    const midBossResolved =
      state.midBossResolved === true || (currentSection === "B" && midBossSeen && !bossAlive);
    const gateSection = getStageSection(stage, "B");
    const gateBlocked = currentSection === "B" && gateSection?.midBossGate === true && !midBossResolved;

    let enteredSection: ShmupStageSectionId | undefined;
    let enteredWarning = false;
    let enteredBoss = false;
    let stageResult: ShmupStageResult | undefined;
    const wave = state.wave;

    world.mutateSingleton("ShmupGameState", (s) => {
      s.stageTick = (s.stageTick ?? 0) + 1;
      s.sectionTick = (s.sectionTick ?? 0) + 1;
      if (currentSection === "B") {
        s.midBossSeen = midBossSeen;
        s.midBossResolved = midBossResolved;
      }

      switch (s.stageSection) {
        case "A": {
          const section = getStageSection(stage, "A");
          if (section && s.sectionTick >= section.durationTicks) {
            s.stageSection = "B";
            s.sectionTick = 0;
            enteredSection = "B";
          }
          break;
        }
        case "B": {
          const section = getStageSection(stage, "B");
          if (!gateBlocked && section && s.sectionTick >= section.durationTicks) {
            s.stageSection = "C";
            s.sectionTick = 0;
            enteredSection = "C";
          }
          break;
        }
        case "C": {
          const section = getStageSection(stage, "C");
          if (section && s.sectionTick >= section.durationTicks) {
            s.stageSection = "WARNING";
            s.sectionTick = 0;
            enteredSection = "WARNING";
            enteredWarning = true;
          }
          break;
        }
        case "WARNING": {
          if (s.sectionTick >= stage.boss.warningTicks) {
            s.stageSection = "BOSS";
            s.sectionTick = 0;
            enteredSection = "BOSS";
            enteredBoss = true;
          }
          break;
        }
        case "BOSS": {
          if (bossResult === "CAPTURED" || bossResult === "TIMEOUT") {
            s.stageSection = "CLEAR";
            s.stageResult = bossResult;
            stageResult = bossResult;
          }
          break;
        }
        default:
          break;
      }
    });

    const stageTick = world.getSingleton("ShmupGameState")?.stageTick ?? 0;
    const eventBus = world.getEventBus();
    if (enteredSection === "B" || enteredSection === "C") {
      eventBus?.emitDeferred("shmup:stage_section", { section: enteredSection, stageTick });
    }
    if (enteredWarning) {
      eventBus?.emitDeferred("shmup:boss_warning", {
        section: "WARNING",
        stageTick,
        warningTicks: stage.boss.warningTicks
      });
      if (!world.isReSimulating) {
        eventBus?.emitDeferred("PlaySFX", {
          name: "shmup_warning",
          volume: 0.9,
          cooldownMs: 2000
        });
      }
    }
    if (enteredBoss) {
      const config = world.getResource<ShmupConfig>("GameConfig");
      if (config) {
        createEnemy(world, config.WORLD_WIDTH / 2, -90, "boss", wave);
        eventBus?.emitDeferred("shmup:boss_entry", { bossRef: stage.boss.ref, stageTick });
      }
    }
    if (stageResult) {
      eventBus?.emitDeferred("shmup:stage_clear", { result: stageResult, stageTick });
      if (!world.isReSimulating) {
        eventBus?.emitDeferred("PlaySFX", {
          name: "shmup_stage_clear",
          volume: 0.95,
          cooldownMs: 2000
        });
        if (stageResult === "CAPTURED") {
          eventBus?.emitDeferred("PlaySFX", {
            name: "level_complete",
            volume: 0.95,
            cooldownMs: 2000
          });
        }
      }
    }
  }
}
