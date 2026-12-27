import { NullAudioPlayer } from "@arcadekernel/core";
import {
  createRaceAudioState,
  updateRaceAudioPhase,
  updateRaceEngineAudio
} from "../RaceAudio";

describe("RaceAudio shared helpers", () => {
  it("handles countdown -> racing -> finished transitions", () => {
    const state = createRaceAudioState();
    const sfx: string[] = [];
    const audio = {
      playSFX: (id: string) => {
        sfx.push(id);
      }
    };
    const stopAllLoops = jest.fn();

    expect(updateRaceAudioPhase(state, "countdown", audio, stopAllLoops, () => sfx.push("race_countdown"))).toBe("countdown");
    expect(state.countdownPlayed).toBe(true);
    expect(sfx).toEqual(["race_countdown"]);

    expect(updateRaceAudioPhase(state, "racing", audio, stopAllLoops)).toBe("racing");
    expect(state.goPlayed).toBe(true);
    expect(sfx).toEqual(["race_countdown", "race_go"]);

    state.engineRunning = true;
    expect(updateRaceAudioPhase(state, "finished", audio, stopAllLoops)).toBe("finished");
    expect(stopAllLoops).toHaveBeenCalled();
  });

  it("updates engine playback and gear shifts from speed ratio", () => {
    const state = createRaceAudioState();
    const audio = new NullAudioPlayer();
    const updateLoop = jest.spyOn(audio, "updateLoop").mockImplementation(() => undefined);
    const playSFX = jest.spyOn(audio, "playSFX").mockImplementation(() => undefined);

    updateRaceEngineAudio(state, audio, 0.5);

    expect(updateLoop).toHaveBeenCalledWith("engine_idle", { playbackRate: 1.4, volume: 0.4 });
    expect(playSFX).toHaveBeenCalledWith("gear_shift");
    expect(state.lastGearIndex).toBe(2);

    updateRaceEngineAudio(state, audio, 0);
    expect(state.lastGearIndex).toBe(0);
  });
});
