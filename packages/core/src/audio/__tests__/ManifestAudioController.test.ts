import { ManifestAudioController } from "../ManifestAudioController";
import type { IAudioPlayer } from "../IAudioPlayer";
import { EventBus } from "../../events/EventBus";

function createMockAudioPlayer() {
  const loaded: Array<{ id: string; source: unknown }> = [];
  const playedSfx: Array<{ id: string; options?: unknown }> = [];
  const playedBgm: Array<{ id: string; source?: unknown }> = [];
  const volumes = { master: 1, sfx: 1, bgm: 1 };

  const player: IAudioPlayer = {
    async loadSFX(id, source) {
      loaded.push({ id, source });
    },
    playSFX(id, options) {
      playedSfx.push({ id, options });
      return playedSfx.length;
    },
    stopSFX() {},
    playBGM(id, source) {
      playedBgm.push({ id, source });
    },
    stopBGM() {},
    pauseBGM() {},
    setMasterVolume(v) {
      volumes.master = v;
    },
    setSFXVolume(v) {
      volumes.sfx = v;
    },
    setBGMVolume(v) {
      volumes.bgm = v;
    },
    playSpatialSFX() {},
    playLoop() {},
    stopLoop() {},
    updateLoop() {},
    releaseAll() {},
    dispose() {},
  };

  return { player, loaded, playedSfx, playedBgm, volumes };
}

describe("ManifestAudioController", () => {
  it("defers BGM until both gesture unlock and manifest load complete", async () => {
    const { player, loaded, playedBgm } = createMockAudioPlayer();
    const controller = new ManifestAudioController(player, { baseUrl: "/audio" });

    controller.playBGM("uruk_theme");
    expect(playedBgm).toHaveLength(0);

    await controller.loadManifest({
      sounds: [{ name: "hit", file: "combat/hit.wav", cooldownMs: 50, volume: 0.9 }],
      bgm: [{ name: "uruk_theme", file: "music/uruk_theme.wav", loop: true }],
    });
    expect(loaded).toEqual([{ id: "hit", source: "/audio/combat/hit.wav" }]);
    expect(playedBgm).toHaveLength(0);

    controller.unlock();
    expect(playedBgm).toEqual([{ id: "uruk_theme", source: "/audio/music/uruk_theme.wav" }]);

    controller.dispose();
  });

  it("bridges EventBus cues with manifest policies and skips during rollback resimulation", async () => {
    const { player, playedSfx } = createMockAudioPlayer();
    let nowMs = 1000;
    let reSimulating = false;
    const controller = new ManifestAudioController(player, {
      startUnlocked: true,
      now: () => nowMs,
    });

    await controller.loadManifest({
      sounds: [{ name: "punch", file: "combat/punch.wav", cooldownMs: 100, volume: 0.8 }],
    });

    const bus = new EventBus<{ combatHit: { heavy: boolean } }>();
    controller.bindEventBus(
      bus as unknown as { on(event: string, listener: (payload: unknown) => void): () => void },
      {
        combatHit: {
          resolve: (payload) => {
            const p = payload as { heavy?: boolean };
            return { cueId: "punch", options: { volume: p?.heavy ? 1.0 : 0.6 } };
          },
        },
      },
      { isReSimulating: () => reSimulating }
    );

    bus.emit("combatHit", { heavy: false });
    expect(playedSfx).toHaveLength(1);

    // Within cooldown window -> throttled
    nowMs += 40;
    bus.emit("combatHit", { heavy: true });
    expect(playedSfx).toHaveLength(1);

    // During rollback resimulation -> skipped
    nowMs += 200;
    reSimulating = true;
    bus.emit("combatHit", { heavy: true });
    expect(playedSfx).toHaveLength(1);

    // Normal simulation after cooldown -> plays
    reSimulating = false;
    bus.emit("combatHit", { heavy: true });
    expect(playedSfx).toHaveLength(2);
    expect((playedSfx[1].options as { volume?: number }).volume).toBe(1.0);

    controller.dispose();
  });
});
