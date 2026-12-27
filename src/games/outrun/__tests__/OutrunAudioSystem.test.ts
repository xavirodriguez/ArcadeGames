import { World } from "@arcadekernel/core";
import { OutrunAudioSystem, type OutrunAudioPlayer } from "../systems/OutrunAudioSystem";
import type { OutrunComponentRegistry, OutrunEventRegistry, RaceStateComponent } from "../types/OutrunTypes";

function createFakeAudio(): jest.Mocked<OutrunAudioPlayer> {
  return {
    playSFX: jest.fn(),
    playLoop: jest.fn(),
    updateLoop: jest.fn(),
    stopLoop: jest.fn(),
  };
}

function makeRaceState(overrides: Partial<RaceStateComponent> = {}): RaceStateComponent {
  return {
    type: "RaceState",
    playerZ: 0,
    playerX: 0,
    speed: 0,
    lapTime: 0,
    isGameOver: false,
    position: 1,
    currentSegment: 0,
    racePhase: "countdown",
    countdownTime: 3,
    timeLeft: 60,
    checkpointsPassed: 0,
    checkpointsTotal: 5,
    ...overrides,
  };
}

function setRaceState(
  world: World<OutrunComponentRegistry, OutrunEventRegistry>,
  entity: number,
  overrides: Partial<RaceStateComponent> = {}
): void {
  world.addComponent(entity, makeRaceState(overrides));
}

describe("OutrunAudioSystem (TD-015 / TD-016)", () => {
  it("replays countdown cue when restarted during countdown phase", () => {
    const audio = createFakeAudio();
    const system = new OutrunAudioSystem(audio);
    const world = new World<OutrunComponentRegistry, OutrunEventRegistry>();
    const stateEntity = world.createEntity();
    setRaceState(world, stateEntity, { racePhase: "countdown" });

    system.update(world, 1 / 60);
    expect(audio.playSFX).toHaveBeenCalledWith("race_countdown");
    expect(audio.playSFX).toHaveBeenCalledTimes(1);

    // Restart while still in countdown — lastPhase must reset so countdown replays.
    system.onRestart();
    system.update(world, 1 / 60);
    expect(audio.playSFX).toHaveBeenCalledTimes(2);
    expect(audio.playSFX).toHaveBeenLastCalledWith("race_countdown");

    // Transitioning to racing after restart still plays race_go.
    setRaceState(world, stateEntity, { racePhase: "racing" });
    system.update(world, 1 / 60);
    expect(audio.playSFX).toHaveBeenCalledWith("race_go");
    expect(audio.playLoop).toHaveBeenCalledWith("engine_idle", { volume: 0.4, playbackRate: 1.0 });
  });

  it("uses configured scrapeSpeed and maxSpeed thresholds", () => {
    const audio = createFakeAudio();
    const system = new OutrunAudioSystem(audio, { maxSpeed: 1000, scrapeSpeed: 500 });
    const world = new World<OutrunComponentRegistry, OutrunEventRegistry>();
    const stateEntity = world.createEntity();
    setRaceState(world, stateEntity, { racePhase: "racing", playerX: 1.5, speed: 600 });

    system.update(world, 1 / 60);
    expect(audio.playLoop).toHaveBeenCalledWith("skid_loop", { volume: 0.5 });
    expect(audio.playSFX).toHaveBeenCalledWith("car_scrape");
    expect(audio.updateLoop).toHaveBeenCalledWith("engine_idle", {
      playbackRate: 0.8 + 0.6 * 1.2,
      volume: 0.3 + 0.6 * 0.2,
    });
  });

  it("handles undefined audio player safely across lifecycle hooks", () => {
    const system = new OutrunAudioSystem(undefined);
    const world = new World<OutrunComponentRegistry, OutrunEventRegistry>();
    const stateEntity = world.createEntity();
    setRaceState(world, stateEntity, { racePhase: "racing" });

    expect(() => {
      system.update(world, 1 / 60);
      system.onPause();
      system.onResume(makeRaceState({ racePhase: "racing" }));
      system.onRestart();
    }).not.toThrow();
  });
});
