import {
  System,
  World,
  CoreComponentRegistry,
  IAudioPlayer,
  LevelPlan,
  RunState
} from "@tiny-aster/core";
import { JuiceOrchestrator } from "../../shared/rendering/JuiceOrchestrator";
import { colors } from "../../../theme/colors";
import { SUMI_E_SEMANTIC_TOKENS } from "../../../../theme/sumi-e";

export type OnboardingHintKind = "key_pulse" | "ghost_trail" | "arrow" | "timing";

export interface OnboardingSegmentMetadata {
  id: string;
  mechanic: string;
  label: string;
  hintType: OnboardingHintKind;
  hintKeyboard: string;
  hintTouch: string;
}

export interface OnboardingSegmentBounds {
  id: string;
  index: number;
  mechanic: string;
  label: string;
  startX: number;
  exitX: number;
  spawnX: number;
  spawnY: number;
}

export const SEGMENT_INPUT_GATES: Readonly<Record<string, readonly string[]>> = {
  first_steps: ["moveLeft", "moveRight", "jump"],
  the_gap: ["moveLeft", "moveRight", "jump"],
  coyote_practice: ["moveLeft", "moveRight", "jump"],
  the_wall: ["moveLeft", "moveRight", "jump"],
  the_dash: ["moveLeft", "moveRight", "jump", "dash"],
  stomp_practice: ["moveLeft", "moveRight", "jump"],
  checkpoint: ["moveLeft", "moveRight", "jump"],
  collectibles: ["moveLeft", "moveRight", "jump"],
  enemies: ["moveLeft", "moveRight", "jump", "dash"],
  goal: ["moveLeft", "moveRight", "jump", "dash"]
};

export const ONBOARDING_SEGMENT_METADATA: Readonly<Record<string, OnboardingSegmentMetadata>> = {
  first_steps: {
    id: "first_steps",
    mechanic: "movement",
    label: "Movimiento",
    hintType: "arrow",
    hintKeyboard: "Usa A / D o ← → para avanzar",
    hintTouch: "Desliza hacia la derecha para avanzar"
  },
  the_gap: {
    id: "the_gap",
    mechanic: "jump",
    label: "Salto",
    hintType: "key_pulse",
    hintKeyboard: "Pulsa Espacio o W para saltar el foso",
    hintTouch: "Pulsa JUMP para saltar el foso"
  },
  coyote_practice: {
    id: "coyote_practice",
    mechanic: "coyote_time",
    label: "Coyote Time",
    hintType: "timing",
    hintKeyboard: "Salta justo al borde para cruzar el salto largo",
    hintTouch: "Pulsa JUMP justo en el borde"
  },
  the_wall: {
    id: "the_wall",
    mechanic: "wall_jump",
    label: "Salto en Pared",
    hintType: "ghost_trail",
    hintKeyboard: "Salta contra la pared y rebota alternando lados",
    hintTouch: "Rebota entre las paredes pulsando JUMP"
  },
  the_dash: {
    id: "the_dash",
    mechanic: "dash",
    label: "Dash",
    hintType: "key_pulse",
    hintKeyboard: "Pulsa Shift o K en el aire para hacer Dash",
    hintTouch: "Pulsa DASH en el aire para cruzar"
  },
  stomp_practice: {
    id: "stomp_practice",
    mechanic: "stomp",
    label: "Pisotón (Stomp)",
    hintType: "ghost_trail",
    hintKeyboard: "Salta y cae sobre el enemigo para derrotarlo",
    hintTouch: "Salta y cae encima del enemigo"
  },
  checkpoint: {
    id: "checkpoint",
    mechanic: "checkpoint",
    label: "Checkpoint",
    hintType: "arrow",
    hintKeyboard: "Activa el nodo de control antes de cruzar",
    hintTouch: "Pasa por el nodo de control antes de saltar"
  },
  collectibles: {
    id: "collectibles",
    mechanic: "collectibles",
    label: "Coleccionables",
    hintType: "arrow",
    hintKeyboard: "Recoge el fragmento y salta a por la moneda",
    hintTouch: "Recoge el fragmento y la moneda superior"
  },
  enemies: {
    id: "enemies",
    mechanic: "enemies",
    label: "Enemigos",
    hintType: "timing",
    hintKeyboard: "Esquiva o pisa al saltador y al embestidor",
    hintTouch: "Pisa o usa DASH para superar a los enemigos"
  },
  goal: {
    id: "goal",
    mechanic: "goal",
    label: "Meta",
    hintType: "arrow",
    hintKeyboard: "Toca la bandera de meta para empezar el Nivel 1",
    hintTouch: "Toca la bandera de meta para continuar"
  }
};

/**
 * Builds deterministic pixel-space segment bounds from a generated onboarding LevelPlan.
 */
export function buildOnboardingSegmentBounds(
  levelPlan: LevelPlan,
  tileSize: number
): OnboardingSegmentBounds[] {
  const result: OnboardingSegmentBounds[] = [];
  for (let i = 0; i < levelPlan.segments.length; i++) {
    const seg = levelPlan.segments[i];
    const meta = ONBOARDING_SEGMENT_METADATA[seg.templateId];
    const startX = (seg.offsetX + seg.entry.x) * tileSize;
    const exitX = (seg.offsetX + seg.exit.x) * tileSize;
    const spawnX = (seg.offsetX + seg.entry.x + 2) * tileSize;
    const spawnY = (seg.offsetY + seg.entry.y - 1) * tileSize - 10;
    result.push({
      id: seg.templateId,
      index: i,
      mechanic: meta?.mechanic ?? seg.templateId,
      label: meta?.label ?? seg.templateId,
      startX,
      exitX,
      spawnX,
      spawnY
    });
  }
  return result;
}

/**
 * Computes clamped [0, 1] horizontal progress within a segment (GDD 4.3).
 */
export function computeOnboardingSegmentProgress(
  playerX: number,
  startX: number,
  exitX: number
): number {
  const span = exitX - startX;
  if (span <= 0) return 1;
  const raw = (playerX - startX) / span;
  if (raw < 0) return 0;
  if (raw > 1) return 1;
  return raw;
}

/**
 * Tracks player progression across onboarding segments, updates input gates and
 * segment respawn points, and triggers celebration feedback on segment completion.
 */
export class OnboardingSegmentSystem extends System<CoreComponentRegistry> {
  private juice: JuiceOrchestrator<CoreComponentRegistry> | undefined;

  public update(world: World<CoreComponentRegistry>, _deltaTime: number): void {
    if (world.getResource("IsPaused") === true) return;
    if (world.getResource("OnboardingMode") !== true) return;

    const segments = world.getResource<OnboardingSegmentBounds[]>("OnboardingSegments");
    if (!segments || segments.length === 0) return;

    const players = world.query("OnboardingState");
    if (players.length === 0) return;

    const runState = world.getResource<RunState>("RunState");
    const elapsedTime = runState?.elapsedTime ?? 0;
    const eventBus = world.getEventBus();
    const isReSimulating = world.isReSimulating === true;

    for (let i = 0; i < players.length; i++) {
      const player = players[i];
      const state = world.getComponent(player, "OnboardingState");
      if (!state || state.onboardingComplete) continue;

      const trans = world.getComponent(player, "Transform");
      if (!trans) continue;

      const segIdx = state.currentSegmentIndex;
      const currentSeg = segments[segIdx];
      if (!currentSeg) continue;

      // Update clamped progress resource for HUD
      const progress = computeOnboardingSegmentProgress(trans.x, currentSeg.startX, currentSeg.exitX);
      world.setResource("OnboardingSegmentProgress", progress);

      // Check if player crossed exit into a later segment (soft mastery gate per GDD 5)
      let nextIndex = segIdx;
      while (nextIndex + 1 < segments.length && trans.x >= segments[nextIndex].exitX) {
        nextIndex++;
      }

      if (nextIndex > segIdx) {
        const mutableState = world.getMutableComponent(player, "OnboardingState");
        if (!mutableState) continue;

        for (let completedIdx = segIdx; completedIdx < nextIndex; completedIdx++) {
          const completedSeg = segments[completedIdx];
          if (!mutableState.mechanicsLearned.includes(completedSeg.mechanic)) {
            mutableState.mechanicsLearned.push(completedSeg.mechanic);
          }
          if (eventBus) {
            eventBus.emitDeferred("onboarding:mechanic_learned", {
              mechanic: completedSeg.mechanic,
              segment: completedSeg.id,
              segmentIndex: completedIdx
            });
          }
        }

        const nextSeg = segments[nextIndex];
        mutableState.currentSegment = nextSeg.id;
        mutableState.currentSegmentIndex = nextIndex;
        mutableState.segmentAttempts = 0;
        mutableState.stuckTimer = 0;
        mutableState.lastProgressX = trans.x;
        mutableState.segmentStartTime = elapsedTime;

        // Update input gate and segment-start respawn point
        const gate = SEGMENT_INPUT_GATES[nextSeg.id] ?? SEGMENT_INPUT_GATES.goal;
        world.setResource("OnboardingAllowedInputs", gate);
        world.setResource("OnboardingRespawnPoint", { x: nextSeg.spawnX, y: nextSeg.spawnY });
        world.setResource("OnboardingSegmentProgress", 0);
        world.setResource("OnboardingActiveHint", null);

        if (eventBus) {
          eventBus.emitDeferred("onboarding:segment_entered", {
            segment: nextSeg.id,
            segmentIndex: nextIndex,
            mechanic: nextSeg.mechanic
          });
        }

        if (!isReSimulating) {
          this.juice ??= new JuiceOrchestrator(world);
          this.juice.spawn("pixelfx_pickup", {
            x: trans.x,
            y: trans.y - 12,
            scale: 1.1,
            tint: SUMI_E_SEMANTIC_TOKENS.player.trail,
            ttl: 0.45
          });
          this.juice.spawn("floating_text", {
            x: trans.x,
            y: trans.y - 28,
            text: `${segments[nextIndex - 1].label} ✓`,
            tint: SUMI_E_SEMANTIC_TOKENS.reward.primary,
            scale: 0.9,
            ttl: 0.9
          });

          const audio =
            world.getResource<IAudioPlayer>("AudioPlayer") ||
            world.getResource<IAudioPlayer>("Audio");
          if (audio) {
            audio.playSFX("onboarding_success");
          } else if (eventBus) {
            eventBus.emit("PlaySFX", { name: "onboarding_success" });
          }
        }
      }
    }
  }
}
