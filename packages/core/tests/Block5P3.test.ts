import { NullAudioPlayer } from "../src";
import {
  ContinuousAudioLoopController,
  appendSeedQueryParams,
  createWebClipboardAdapter,
  createWebDeepLinkSeedAdapter,
  createWebHapticsAdapter,
  parseSeedParam,
} from "../src/platform";

class LoopSpyPlayer extends NullAudioPlayer {
  public started = 0;
  public stopped = 0;
  public lastUpdate?: { volume?: number; playbackRate?: number };
  public override playLoop(): void {
    this.started++;
  }
  public override stopLoop(): void {
    this.stopped++;
  }
  public override updateLoop(_id: string, options?: { volume?: number; playbackRate?: number }): void {
    this.lastUpdate = options;
  }
}

describe("Block 5 (P3) continuous audio loop, clipboard, deep-links, and granular haptics", () => {
  it("starts, smoothly modulates, mutes on pause, and stops a continuous loop", () => {
    const spy = new LoopSpyPlayer();
    const ctrl = new ContinuousAudioLoopController(spy, { cueId: "engine", smoothingRate: 100 });
    ctrl.start();
    expect(spy.started).toBe(1);

    const fast = ctrl.update({ speedRatio: 1, isTurbo: true, isDrifting: true }, 0.2);
    expect(fast.volume).toBeGreaterThan(0.7);
    expect(fast.playbackRate).toBeGreaterThan(1.8);
    expect(spy.lastUpdate?.playbackRate).toBeCloseTo(fast.playbackRate, 5);

    const paused = ctrl.update({ speedRatio: 1, isPaused: true }, 0.5);
    expect(paused.volume).toBeCloseTo(0, 3);

    ctrl.stop();
    expect(spy.stopped).toBe(1);
  });

  it("handles clipboard copy/read and seed deep-link parsing/formatting safely", async () => {
    const clip = createWebClipboardAdapter({
      writeText: async () => undefined,
      readText: async () => "FR5-code",
    });
    expect(await clip.copyText("FR5-code")).toBe(true);
    expect(await clip.readText?.()).toBe("FR5-code");
    expect(await createWebClipboardAdapter(null).copyText("x")).toBe(false);

    expect(parseSeedParam("12345")).toBe(12345);
    expect(parseSeedParam("not-a-number")).toBeNull();
    expect(appendSeedQueryParams("https://play.local/game", 42, { mode: "daily" })).toBe(
      "https://play.local/game?seed=42&mode=daily"
    );

    const links = createWebDeepLinkSeedAdapter({
      origin: "https://play.local",
      pathname: "/fracture",
      search: "?foo=bar&seed=999",
    });
    expect(links.getInitialSeedParam()).toBe(999);
    expect(links.buildShareUrl(7)).toBe("https://play.local/fracture?seed=7");
  });

  it("supports granular SemanticHapticCue values", () => {
    const vibrate = jest.fn(() => true);
    const haptics = createWebHapticsAdapter({ navigator: { vibrate } });
    haptics.trigger("ui_select");
    haptics.trigger("pickup");
    haptics.trigger("turbo");
    haptics.trigger("impact_light");
    haptics.trigger("impact_medium");
    haptics.trigger("impact_heavy");
    expect(vibrate).toHaveBeenCalledTimes(6);
  });
});
