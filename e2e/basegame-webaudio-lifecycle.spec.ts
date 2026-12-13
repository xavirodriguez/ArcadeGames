import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/**
 * ST-013 — browser-level verification of the WebAudioPlayer/BaseGame
 * lifecycle contract that Jest doubles cannot prove:
 *
 *   load SFX (real fetch + decode) → play → restart() → play again
 *   (same AudioContext, cached buffer reused, no re-fetch/re-decode)
 *   → destroy() (context closed, later playback attempts stay silent)
 *
 * Observability is purely platform-level (AC-02/AC-03): an init-script probe
 * wraps AudioContext construction, decodeAudioData and BufferSource
 * start/ended; the SFX bytes are served by route interception with a fetch
 * counter. No product code is modified for this test.
 *
 * Note: this spec intentionally does NOT augment the global Window interface
 * for `__webaudioHarness` — the harness route declares its own API type and
 * the two declarations would collide. Page-context callbacks below use the
 * local `ProbeWindow` assertion instead (types are erased at runtime).
 */

test.use({
  launchOptions: {
    args: ["--autoplay-policy=no-user-gesture-required"],
  },
});

interface AudioProbe {
  contexts: AudioContext[];
  decodeAudioDataCalls: number;
  bufferSourceStarts: number;
  bufferSourceEnds: number;
  targetCtx: AudioContext | null;
}

interface HarnessPlayerLike {
  ctx: AudioContext | null;
}

interface HarnessApiLike {
  ready: boolean;
  player: HarnessPlayerLike;
  loadSfx: (id: string, url: string) => Promise<void>;
  playSfx: (id: string) => void;
  unlockAudio: () => void;
  restart: () => Promise<void>;
  destroy: () => void;
}

// Cast target only (via unknown): intersecting with the app's global Window
// augmentation would merge WebAudioHarnessApi with HarnessApiLike and reduce
// `player` to never (private `ctx` conflict).
type ProbeWindow = {
  __audioProbe?: AudioProbe;
  __webaudioHarness?: HarnessApiLike;
};

const SFX_ID = "st013-blip";
const SFX_PATH = "/st013-blip.wav";

async function installAudioProbe(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const probe: AudioProbe = {
      contexts: [],
      decodeAudioDataCalls: 0,
      bufferSourceStarts: 0,
      bufferSourceEnds: 0,
      targetCtx: null,
    };
    (window as unknown as ProbeWindow).__audioProbe = probe;

    const NativeAudioContext = window.AudioContext;
    class ProbedAudioContext extends NativeAudioContext {
      constructor() {
        super();
        probe.contexts.push(this);
      }
    }
    window.AudioContext = ProbedAudioContext;

    const proto = NativeAudioContext.prototype as AudioContext;
    const originalDecode = proto.decodeAudioData;
    proto.decodeAudioData = function (this: AudioContext, ...args: unknown[]) {
      probe.decodeAudioDataCalls++;
      return (originalDecode as (...a: unknown[]) => unknown).apply(this, args);
    } as typeof proto.decodeAudioData;

    const originalCreateBufferSource = proto.createBufferSource;
    proto.createBufferSource = function (this: AudioContext) {
      const source = originalCreateBufferSource.call(this);
      const originalStart = source.start.bind(source);
      (source as { start: (...a: unknown[]) => void }).start = (...args: unknown[]) => {
        probe.bufferSourceStarts++;
        source.addEventListener("ended", () => {
          probe.bufferSourceEnds++;
        });
        (originalStart as (...a: unknown[]) => void)(...args);
      };
      return source;
    } as typeof proto.createBufferSource;
  });
}

function makeWavBuffer(durationSec = 0.3, frequencyHz = 880, sampleRate = 22050): Buffer {
  const frames = Math.floor(durationSec * sampleRate);
  const dataSize = frames * 2;
  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(1, 22); // mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < frames; i++) {
    const sample = Math.round(Math.sin((2 * Math.PI * frequencyHz * i) / sampleRate) * 0.5 * 32767);
    buffer.writeInt16LE(sample, 44 + i * 2);
  }
  return buffer;
}

async function probeSnapshot(page: Page): Promise<{
  contexts: number;
  decodeAudioDataCalls: number;
  bufferSourceStarts: number;
  bufferSourceEnds: number;
}> {
  return page.evaluate(() => {
    const probe = (window as unknown as ProbeWindow).__audioProbe;
    return {
      contexts: probe?.contexts.length ?? -1,
      decodeAudioDataCalls: probe?.decodeAudioDataCalls ?? -1,
      bufferSourceStarts: probe?.bufferSourceStarts ?? -1,
      bufferSourceEnds: probe?.bufferSourceEnds ?? -1,
    };
  });
}

test("WebAudioPlayer survives restart() and closes on destroy() (ST-013)", async ({ page }) => {
  test.setTimeout(120_000);

  const audioWarnings: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "warning" && message.text().includes("[WebAudioPlayer]")) {
      audioWarnings.push(message.text());
    }
  });

  let fetchCount = 0;
  await installAudioProbe(page);
  await page.route(`**${SFX_PATH}`, async (route) => {
    fetchCount++;
    await route.fulfill({
      status: 200,
      contentType: "audio/wav",
      body: makeWavBuffer(),
    });
  });

  await page.goto("/webaudio-harness");
  await page.waitForFunction(
    () => (window as unknown as ProbeWindow).__webaudioHarness?.ready === true,
    undefined,
    { timeout: 45_000 },
  );

  // Real user gesture so the AudioContext autoplay unlock path is exercised
  // exactly as in production (the launch flag above is only a backstop).
  await page.getByTestId("webaudio-enable").click();

  // Load + decode a real SFX through the real WebAudioPlayer.
  await page.evaluate(
    async ({ id, url }) => {
      await (window as unknown as ProbeWindow).__webaudioHarness?.loadSfx(id, url);
    },
    { id: SFX_ID, url: SFX_PATH },
  );
  await page.waitForFunction(
    () => ((window as unknown as ProbeWindow).__audioProbe?.decodeAudioDataCalls ?? 0) >= 1,
    undefined,
    { timeout: 15_000 },
  );

  expect(fetchCount).toBe(1);
  const afterLoad = await probeSnapshot(page);
  expect(afterLoad.decodeAudioDataCalls).toBe(1);

  // AC-02 signal 1: the live AudioContext is running.
  await page.waitForFunction(
    () => (window as unknown as ProbeWindow).__webaudioHarness?.player.ctx?.state === "running",
    undefined,
    { timeout: 10_000 },
  );

  // AC-02 signal 3: effective reproduction (source started AND ended).
  await page.evaluate((id) => {
    (window as unknown as ProbeWindow).__webaudioHarness?.playSfx(id);
  }, SFX_ID);
  await page.waitForFunction(
    () =>
      ((window as unknown as ProbeWindow).__audioProbe?.bufferSourceStarts ?? 0) >= 1 &&
      ((window as unknown as ProbeWindow).__audioProbe?.bufferSourceEnds ?? 0) >= 1,
    undefined,
    { timeout: 10_000 },
  );

  // restart(): the ownership contract says audio is NOT disposed.
  await page.evaluate(async () => {
    await (window as unknown as ProbeWindow).__webaudioHarness?.restart();
  });

  await page.evaluate((id) => {
    (window as unknown as ProbeWindow).__webaudioHarness?.playSfx(id);
  }, SFX_ID);
  await page.waitForFunction(
    () =>
      ((window as unknown as ProbeWindow).__audioProbe?.bufferSourceStarts ?? 0) >= 2 &&
      ((window as unknown as ProbeWindow).__audioProbe?.bufferSourceEnds ?? 0) >= 2,
    undefined,
    { timeout: 10_000 },
  );

  // AC-03: cache survived restart — no re-fetch, no re-decode.
  expect(fetchCount).toBe(1);
  const afterRestart = await probeSnapshot(page);
  expect(afterRestart.decodeAudioDataCalls).toBe(1);
  expect(afterRestart.bufferSourceStarts).toBeGreaterThanOrEqual(2);

  // Capture the live context, then destroy definitively.
  await page.evaluate(() => {
    const win = window as ProbeWindow;
    if (win.__audioProbe) {
      win.__audioProbe.targetCtx = win.__webaudioHarness?.player.ctx ?? null;
    }
  });
  await page.evaluate(() => {
    (window as unknown as ProbeWindow).__webaudioHarness?.destroy();
  });

  // AC-04: the AudioContext is closed after destroy().
  await page.waitForFunction(
    () => (window as unknown as ProbeWindow).__audioProbe?.targetCtx?.state === "closed",
    undefined,
    { timeout: 10_000 },
  );

  // AC-04: a later playback attempt must not sound (no buffer source starts).
  const startsBeforePostDestroyPlay = (await probeSnapshot(page)).bufferSourceStarts;
  await page.evaluate((id) => {
    (window as unknown as ProbeWindow).__webaudioHarness?.playSfx(id);
  }, SFX_ID);
  await page.waitForTimeout(700);
  const startsAfterPostDestroyPlay = (await probeSnapshot(page)).bufferSourceStarts;
  expect(startsAfterPostDestroyPlay).toBe(startsBeforePostDestroyPlay);

  // No load/decode/playback failure warnings from the real player.
  expect(audioWarnings).toEqual([]);
});
