import { WebAudioPlayer } from "../WebAudioPlayer";
import { preloadSharedAudioManifest } from "../AudioEventMap";

// Mock targets
const mockGainSetValueAtTime = jest.fn();
const mockGainNode = {
  gain: { setValueAtTime: mockGainSetValueAtTime },
  connect: jest.fn()
};

const mockSourceStart = jest.fn();
const mockPlaybackRateSetValueAtTime = jest.fn();
const mockSourceNode = {
  buffer: null,
  playbackRate: { setValueAtTime: mockPlaybackRateSetValueAtTime },
  connect: jest.fn(),
  start: mockSourceStart
};

const mockStereoPannerSetValueAtTime = jest.fn();
const mockStereoPannerNode = {
  pan: { setValueAtTime: mockStereoPannerSetValueAtTime },
  connect: jest.fn()
};

const mockCreateBuffer = jest.fn().mockImplementation((channels, length, sampleRate) => ({
  duration: length / sampleRate,
  length,
  sampleRate,
  numberOfChannels: channels
}));

class MockAudioContext {
  public static customCreateBufferSource: (() => unknown) | null = null;
  public state = "suspended";
  public currentTime = 10;
  public sampleRate = 44100;
  public destination = {};
  public onstatechange: (() => void) | null = null;

  public resume = jest.fn().mockImplementation(async () => {
    this.state = "running";
  });

  public decodeAudioData = jest.fn().mockImplementation(async (_arrayBuffer: ArrayBuffer) => {
    return { duration: 1.0, length: 44100, sampleRate: 44100, numberOfChannels: 2 } as AudioBuffer;
  });

  public createGain = jest.fn().mockReturnValue(mockGainNode);
  public createBufferSource = jest.fn().mockImplementation(() => {
    return MockAudioContext.customCreateBufferSource ? MockAudioContext.customCreateBufferSource() : mockSourceNode;
  });
  public createStereoPanner = jest.fn().mockReturnValue(mockStereoPannerNode);
  public createBuffer = mockCreateBuffer;
}

const mockAudioSources: string[] = [];
const mockPlay = jest.fn().mockResolvedValue(undefined);
const mockPause = jest.fn();

class MockAudio {
  public loop = false;
  public volume = 1.0;
  public currentTime = 0;
  public play = mockPlay;
  public pause = mockPause;

  constructor(public src: string) {
    mockAudioSources.push(src);
  }
}

describe("WebAudioPlayer", () => {
  let originalWindow: any;
  let originalAudioContext: any;
  let originalAudio: any;
  let originalFetch: any;
  const mockFetch = jest.fn();

  beforeAll(() => {
    originalWindow = (global as any).window;
    originalAudioContext = (global as any).AudioContext;
    originalAudio = (global as any).Audio;
    originalFetch = (global as any).fetch;

    (global as any).window = global;
    (global as any).AudioContext = MockAudioContext;
    (global as any).Audio = MockAudio;
    (global as any).fetch = mockFetch;
  });

  afterAll(() => {
    (global as any).window = originalWindow;
    (global as any).AudioContext = originalAudioContext;
    (global as any).Audio = originalAudio;
    (global as any).fetch = originalFetch;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockAudioSources.length = 0;
    MockAudioContext.customCreateBufferSource = null;
  });

  test("initializes AudioContext and GainNodes correctly", () => {
    const player = new WebAudioPlayer();
    expect(player).toBeDefined();
  });

  test("loadSFX fetches, decodes and caches the AudioBuffer", async () => {
    const mockArrayBuffer = new ArrayBuffer(8);
    ((global as any).fetch as jest.Mock).mockResolvedValue({
      ok: true,
      headers: { get: () => "audio/mpeg" },
      arrayBuffer: async () => mockArrayBuffer
    });

    const player = new WebAudioPlayer();
    await player.loadSFX("flap", "/audio/flap.mp3");

    expect((global as any).fetch).toHaveBeenCalledWith("/audio/flap.mp3");
  });

  test("loadSFX handles HTML 404 fallback responses safely with dummy buffer", async () => {
    ((global as any).fetch as jest.Mock).mockResolvedValue({
      ok: true,
      headers: { get: (h: string) => (h === "content-type" ? "text/html; charset=utf-8" : null) },
      arrayBuffer: async () => new ArrayBuffer(100)
    });

    const player = new WebAudioPlayer();
    await expect(player.loadSFX("pulse", "/audio/shoot.mp3")).resolves.not.toThrow();

    // Verify playSFX works with fallback dummy buffer without throwing
    player.playSFX("pulse");
    expect(mockSourceStart).toHaveBeenCalled();
  });

  test("loadSFX handles decoding failure safely with dummy buffer", async () => {
    const mockArrayBuffer = new ArrayBuffer(8);
    ((global as any).fetch as jest.Mock).mockResolvedValue({
      ok: true,
      headers: { get: () => "audio/mpeg" },
      arrayBuffer: async () => mockArrayBuffer
    });

    const player = new WebAudioPlayer();
    // Simulate decodeAudioData rejecting/throwing
    const ctx = (player as any).ctx;
    ctx.decodeAudioData.mockRejectedValueOnce(new Error("WebAudio decode error"));

    await expect(player.loadSFX("bad_sound", "/audio/corrupt.mp3")).resolves.not.toThrow();

    player.playSFX("bad_sound");
    expect(mockSourceStart).toHaveBeenCalled();
  });

  test("playSFX resumes context and starts buffer source play", async () => {
    const mockArrayBuffer = new ArrayBuffer(8);
    ((global as any).fetch as jest.Mock).mockResolvedValue({
      ok: true,
      headers: { get: () => "audio/mpeg" },
      arrayBuffer: async () => mockArrayBuffer
    });

    const player = new WebAudioPlayer();
    await player.loadSFX("flap", "/audio/flap.mp3");

    player.playSFX("flap");
    expect(mockSourceStart).toHaveBeenCalled();
  });

  test("playBGM initializes HTMLAudioElement and plays", () => {
    const player = new WebAudioPlayer();
    player.playBGM("music", "/audio/music.mp3");

    expect(mockPlay).toHaveBeenCalled();
  });

  test("playBGM resolves shared manifest IDs to their asset paths", () => {
    const player = new WebAudioPlayer();
    player.playBGM("dark_atmosphere");

    expect(mockAudioSources).toContain("/assets/audio/dark-atmosphere.wav");
    expect(mockPlay).toHaveBeenCalled();
  });

  test("stopBGM pauses background music", () => {
    const player = new WebAudioPlayer();
    player.playBGM("music", "/audio/music.mp3");
    player.stopBGM();

    expect(mockPause).toHaveBeenCalled();
  });

  test("sets volumes correctly", () => {
    const player = new WebAudioPlayer();
    player.setMasterVolume(0.5);
    player.setSFXVolume(0.8);
    player.setBGMVolume(0.2);

    expect(mockGainSetValueAtTime).toHaveBeenCalled();
  });

  test("plays spatial audio with panning and attenuation", async () => {
    const mockArrayBuffer = new ArrayBuffer(8);
    ((global as any).fetch as jest.Mock).mockResolvedValue({
      ok: true,
      headers: { get: () => "audio/mpeg" },
      arrayBuffer: async () => mockArrayBuffer
    });

    const player = new WebAudioPlayer();
    await player.loadSFX("hit", "/audio/hit.mp3");

    player.playSpatialSFX("hit", 10, 0, 0, 0, 100);
    expect(mockStereoPannerSetValueAtTime).toHaveBeenCalled();
    expect(mockSourceStart).toHaveBeenCalled();
  });

  test("preloadSharedAudioManifest preloads all manifest assets in parallel safely", async () => {
    const mockLoadSFX = jest.fn().mockResolvedValue(undefined);
    const mockAudioPlayer: any = {
      loadSFX: mockLoadSFX
    };

    await expect(preloadSharedAudioManifest(mockAudioPlayer)).resolves.not.toThrow();
    expect(mockLoadSFX).toHaveBeenCalled();
    expect(mockLoadSFX.mock.calls.length).toBeGreaterThan(10);
  });

  test("stopSFX stops individual voice handles or all voices of a cue", async () => {
    const mockArrayBuffer = new ArrayBuffer(8);
    mockFetch.mockResolvedValue({
      ok: true,
      headers: { get: () => "audio/mpeg" },
      arrayBuffer: async () => mockArrayBuffer
    });

    const sources: Array<{ stop: jest.Mock; start: jest.Mock; connect: jest.Mock; playbackRate: { setValueAtTime: jest.Mock }; buffer: null }> = [];
    MockAudioContext.customCreateBufferSource = () => {
      const node = {
        buffer: null,
        playbackRate: { setValueAtTime: jest.fn() },
        connect: jest.fn(),
        start: jest.fn(),
        stop: jest.fn(),
      };
      sources.push(node);
      return node;
    };

    const player = new WebAudioPlayer();
    await player.loadSFX("laser", "/audio/laser.mp3");

    const handle1 = player.playSFX("laser");
    const handle2 = player.playSFX("laser");
    const handle3 = player.playSFX("laser");
    expect(typeof handle1).toBe("number");
    expect(handle1).not.toBe(handle2);

    player.stopSFX("laser", handle1 ?? undefined);
    expect(sources[0].stop).toHaveBeenCalledTimes(1);
    expect(sources[1].stop).not.toHaveBeenCalled();
    expect(sources[2].stop).not.toHaveBeenCalled();

    // Stop remaining voices for "laser"
    player.stopSFX("laser");
    expect(sources[1].stop).toHaveBeenCalledTimes(1);
    expect(sources[2].stop).toHaveBeenCalledTimes(1);
  });
});
