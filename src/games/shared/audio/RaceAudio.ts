import type { IAudioPlayer } from "@arcadekernel/core";

export interface RaceAudioState {
  engineRunning: boolean;
  countdownPlayed: boolean;
  goPlayed: boolean;
  lastPhase: string | null;
  lastGearIndex: number;
}

export function createRaceAudioState(): RaceAudioState {
  return {
    engineRunning: false,
    countdownPlayed: false,
    goPlayed: false,
    lastPhase: null,
    lastGearIndex: 0
  };
}

export type RacePhaseAction = "countdown" | "finished" | "racing";

/**
 * Handles shared race-phase transitions (countdown -> racing -> finished) and
 * engine stop side effects for both Racing and Out Run audio systems.
 */
export function updateRaceAudioPhase(
  state: RaceAudioState,
  phase: string,
  audio: Pick<IAudioPlayer, "playSFX">,
  stopAllLoops: () => void,
  onCountdown?: () => void
): RacePhaseAction {
  if (phase !== state.lastPhase) {
    if (phase === "countdown" && !state.countdownPlayed) {
      onCountdown?.();
      state.countdownPlayed = true;
    }
    if (phase === "racing" && state.lastPhase === "countdown" && !state.goPlayed) {
      audio.playSFX?.("race_go");
      state.goPlayed = true;
    }
    if (phase === "finished" && state.engineRunning) {
      stopAllLoops();
    }
  }
  state.lastPhase = phase;

  if (phase === "countdown") return "countdown";
  if (phase === "finished") {
    stopAllLoops();
    return "finished";
  }
  return "racing";
}

/**
 * Updates engine loop pitch/volume and gear-shift SFX from the speed ratio.
 */
export function updateRaceEngineAudio(
  state: RaceAudioState,
  audio: Pick<IAudioPlayer, "updateLoop" | "playSFX">,
  speedRatio: number
): void {
  const playbackRate = 0.8 + speedRatio * 1.2;
  audio.updateLoop?.("engine_idle", { playbackRate, volume: 0.3 + speedRatio * 0.2 });

  const gearIndex = Math.floor(speedRatio * 5);
  if (gearIndex > state.lastGearIndex && speedRatio > 0.1) {
    audio.playSFX?.("gear_shift");
    state.lastGearIndex = gearIndex;
  }
  if (speedRatio < 0.05) {
    state.lastGearIndex = 0;
  }
}
