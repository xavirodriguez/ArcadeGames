import {
  SystemPhase,
  World,
  CoreComponentRegistry
} from "@arcadekernel/core";
import { registerHitStopSystem } from "@arcadekernel/gameplay-kit";
import { HitRunFeedbackSystem } from "./HitRunFeedbackSystem";
import { HitRunCombatDefenseSystem } from "../combat/HitRunCombatDefenseSystem";
import {
  DEFAULT_HIT_RUN_FEEDBACK_CONFIG,
  type HitRunFeedbackConfig
} from "./HitRunFeedbackTypes";

/**
 * Registers HitRunFeedbackSystem + combat defense + resources.
 *
 * ScreenShakeSystem ownership belongs to registerPresentationSystems (called by
 * HitAndRunGame). Registering it here too ran two instances per frame: shake
 * timers decayed twice as fast and the second VisualOffset overwrote the first.
 * See HitRunScreenShakeRegistration.test.ts.
 */
export function registerHitRunFeedback(
  world: World<CoreComponentRegistry>,
  config: Partial<HitRunFeedbackConfig> = {}
): HitRunFeedbackSystem {
  const feedback = new HitRunFeedbackSystem({
    ...DEFAULT_HIT_RUN_FEEDBACK_CONFIG,
    ...config
  });

  // Ensure HitStopSystem + JuiceHitStopPolicy exist even in standalone feedback worlds.
  registerHitStopSystem(world);

  world.addSystem(new HitRunCombatDefenseSystem(), {
    phase: SystemPhase.GameRules,
    priority: 8
  });
  world.addSystem(feedback, { phase: SystemPhase.GameRules, priority: 10 });

  const bus = world.getEventBus();
  if (bus) {
    feedback.subscribe(bus);
  }

  return feedback;
}
