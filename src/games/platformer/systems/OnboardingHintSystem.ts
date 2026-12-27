import {
  System,
  World,
  CoreComponentRegistry,
  IAudioPlayer,
  RunState
} from "@arcadekernel/core";
import { PlatformerConfig, DEFAULT_PLATFORMER_CONFIG } from "../types/PlatformerConfigSchema";
import {
  ONBOARDING_SEGMENT_METADATA,
  OnboardingHintKind
} from "./OnboardingSegmentSystem";

export interface OnboardingActiveHint {
  id: string;
  type: OnboardingHintKind;
  segmentId: string;
  keyboardText: string;
  touchText: string;
  worldX: number;
  worldY: number;
}

/**
 * Evaluates stuck detection, failed attempt count, and first-encounter cues to display
 * at most one non-intrusive contextual hint at a time during onboarding.
 */
export class OnboardingHintSystem extends System<CoreComponentRegistry> {
  public update(world: World<CoreComponentRegistry>, deltaTime: number): void {
    if (world.getResource("IsPaused") === true) return;
    if (world.getResource("OnboardingMode") !== true) return;

    const players = world.query("OnboardingState");
    if (players.length === 0) return;

    const config = world.getResource<PlatformerConfig>("GameConfig") ?? DEFAULT_PLATFORMER_CONFIG;
    const runState = world.getResource<RunState>("RunState");
    const currentTime = runState?.elapsedTime ?? 0;
    const isReSimulating = world.isReSimulating === true;
    const activeHint = world.getResource<OnboardingActiveHint | null>("OnboardingActiveHint") ?? null;

    const player = players[0];
    const state = world.getComponent(player, "OnboardingState");
    if (!state || state.onboardingComplete) {
      if (activeHint !== null) {
        world.setResource("OnboardingActiveHint", null);
      }
      return;
    }

    // Hide hint immediately if player died (GDD 5)
    if (world.hasComponent(player, "Dead")) {
      if (activeHint !== null) {
        world.setResource("OnboardingActiveHint", null);
      }
      return;
    }

    const trans = world.getComponent(player, "Transform");
    if (!trans) return;

    const currentX = trans.x;
    const stuckThreshold = config.STUCK_THRESHOLD_PX;
    const hintDelay = config.ONBOARDING_HINT_DELAY;
    const hintCooldown = config.ONBOARDING_HINT_COOLDOWN;
    const maxShows = config.ONBOARDING_HINT_MAX_SHOWS;
    const attemptsThreshold = config.ONBOARDING_SEGMENT_ATTEMPTS_BEFORE_HINT;

    // 1. Update deterministic stuck timer & horizontal progress tracking
    const movedEnough = currentX - state.lastProgressX >= stuckThreshold;
    const mutableState = world.getMutableComponent(player, "OnboardingState");
    if (!mutableState) return;

    if (movedEnough) {
      mutableState.lastProgressX = currentX;
      mutableState.stuckTimer = 0;
    } else {
      mutableState.stuckTimer += deltaTime;
    }

    // 2. Dismiss active hint once player executes the segment's target action
    if (activeHint !== null) {
      if (activeHint.segmentId !== mutableState.currentSegment || this.didPerformTargetAction(world, player, mutableState.currentSegment, movedEnough)) {
        world.setResource("OnboardingActiveHint", null);
      }
      return;
    }

    // 3. Presentation admission boundary: never spawn hints during rollback resimulation
    if (isReSimulating) return;

    const segmentId = mutableState.currentSegment;
    const meta = ONBOARDING_SEGMENT_METADATA[segmentId];
    if (!meta) return;

    const hintId = `hint_${segmentId}`;
    const shownCount = mutableState.hintsShown[hintId] ?? 0;
    if (shownCount >= maxShows) return;

    const lastShown = mutableState.hintLastShownTime[hintId];
    if (lastShown !== undefined && currentTime - lastShown < hintCooldown) return;

    const isFirstEncounter = shownCount === 0;
    const isStuck =
      mutableState.stuckTimer >= hintDelay &&
      currentTime - mutableState.segmentStartTime >= hintDelay;
    const isFailureTrigger = mutableState.segmentAttempts >= attemptsThreshold;

    if (!isFirstEncounter && !isStuck && !isFailureTrigger) return;

    mutableState.hintsShown[hintId] = shownCount + 1;
    mutableState.hintLastShownTime[hintId] = currentTime;

    const newHint: OnboardingActiveHint = {
      id: hintId,
      type: meta.hintType,
      segmentId,
      keyboardText: meta.hintKeyboard,
      touchText: meta.hintTouch,
      worldX: trans.x,
      worldY: trans.y - 40
    };
    world.setResource("OnboardingActiveHint", newHint);

    const eventBus = world.getEventBus();
    if (eventBus) {
      eventBus.emitDeferred("onboarding:hint_shown", newHint);
    }

    const audio =
      world.getResource<IAudioPlayer>("AudioPlayer") ||
      world.getResource<IAudioPlayer>("Audio");
    if (audio) {
      audio.playSFX("onboarding_pop");
    } else if (eventBus) {
      eventBus.emit("PlaySFX", { name: "onboarding_pop" });
    }
  }

  private didPerformTargetAction(
    world: World<CoreComponentRegistry>,
    player: number,
    segmentId: string,
    movedEnough: boolean
  ): boolean {
    const input = world.getComponent(player, "PlatformerInput");
    if (!input) return false;

    switch (segmentId) {
      case "first_steps":
        return movedEnough && input.moveDir !== 0;
      case "the_gap":
      case "coyote_practice":
      case "the_wall":
        return input.jumpPressed === true;
      case "the_dash": {
        const dashInput = input as { dash?: boolean };
        return dashInput.dash === true;
      }
      case "stomp_practice": {
        const stomp = world.getComponent(player, "StompState");
        return (stomp?.bonusScore ?? 0) > 0;
      }
      default:
        return movedEnough;
    }
  }
}
