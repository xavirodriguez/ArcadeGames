import {
  DeterministicReplayPlayer,
  DeterministicReplayRecorder,
  DeterministicSimulationBase,
  GameLoop,
  GhostRecorder,
  SeededRandom,
  canonicalSerialize,
  decodeBase64Url,
  decodeReplayEnvelope,
  decodeUtf8,
  dequantizeAxisInt16,
  encodeBase64Url,
  encodeReplayEnvelope,
  encodeUtf8,
  hashCanonicalString64,
  hashCanonicalValue64,
  quantizeAxisInt16,
  sampleGhostAtTick,
  type CompactInputFrame,
  type Simulation,
} from "../src/simulation";

class TestDomainSim extends DeterministicSimulationBase implements Simulation<{ x: number; y: number }, CompactInputFrame> {
  public x = 0;
  public y = 0;
  public get tick(): number {
    return this.simulationTick;
  }
  public get state(): unknown {
    return { x: this.x, y: this.y };
  }
  public step(input: CompactInputFrame): void {
    this.advanceApplicationClock();
    this.advanceSimulationClock();
    this.x += input.a?.[0] ?? 0;
    this.y += input.a2?.[1] ?? 0;
  }
  public snapshot(): { x: number; y: number } {
    return { x: this.x, y: this.y };
  }
  public restore(snapshot: { x: number; y: number }): void {
    this.x = snapshot.x;
    this.y = snapshot.y;
  }
  public hash(): string {
    return hashCanonicalValue64(this.snapshot(), { rngState: this.gameplayRng.getState() });
  }
}

describe("Block 2 (P1) deterministic simulation, encoding, hash64, replay v2, ghost, loop", () => {
  it("round-trips UTF-8 and Base64URL including surrogate pairs (emoji)", () => {
    const sample = "FRACTURE 🚀 ñ á ß 日本語";
    const bytes = encodeUtf8(sample);
    expect(decodeUtf8(bytes)).toBe(sample);
    expect(decodeUtf8(decodeBase64Url(encodeBase64Url(bytes)))).toBe(sample);
  });

  it("produces deterministic 64-bit canonical hashes sensitive to key-order-invariance and RNG state", () => {
    expect(hashCanonicalString64("abc")).toHaveLength(16);
    expect(canonicalSerialize({ b: 2, a: 1 })).toBe(canonicalSerialize({ a: 1, b: 2 }));

    const r1 = new SeededRandom(123);
    const r2 = new SeededRandom(123);
    const h1 = hashCanonicalValue64({ a: 1, b: 2 }, { rngState: r1.getState() });
    const h2 = hashCanonicalValue64({ b: 2, a: 1 }, { rngState: r2.getState() });
    expect(h1).toBe(h2);

    r2.next();
    expect(hashCanonicalValue64({ a: 1, b: 2 }, { rngState: r2.getState() })).not.toBe(h1);
  });

  it("quantizes and dequantizes analog axes deterministically", () => {
    expect(quantizeAxisInt16(0)).toBe(0);
    expect(quantizeAxisInt16(1)).toBe(32767);
    expect(quantizeAxisInt16(-1)).toBe(-32767);
    expect(quantizeAxisInt16(Number.NaN)).toBe(0);
    expect(dequantizeAxisInt16(quantizeAxisInt16(0.42))).toBeCloseTo(0.42, 4);
  });

  it("records/replays generic non-ECS simulations with a/a2/d and validates ReplayEnvelopeV2", () => {
    const sim = new TestDomainSim(77);
    const recorder = new DeterministicReplayRecorder<{ x: number; y: number }, CompactInputFrame>("fracture", 77);
    recorder.captureInitialState(sim);

    const frames: CompactInputFrame[] = [
      { t: 1, b: 1, a: [2, 0], a2: [0, 3], d: { route: 1 } },
      { t: 2, b: 0, a: [1, 0], a2: [0, -1] },
    ];
    for (const frame of frames) {
      recorder.recordFrame(frame);
      sim.step(frame);
    }

    const replay = recorder.compileReplay();
    const replayed = new TestDomainSim(77);
    const player = new DeterministicReplayPlayer(replay);
    player.prepareSimulation(replayed);
    while (player.playNextTick(replayed)) {
      // advance
    }
    expect(replayed.snapshot()).toEqual(sim.snapshot());
    expect(sim.getClocks()).toEqual({ applicationStep: 2, presentationTick: 0, simulationTick: 2 });

    const encoded = encodeReplayEnvelope({
      formatVersion: 2,
      game: "fracture",
      rulesVersion: "r1",
      contentVersion: "c1",
      seed: 77,
      tickRate: 60,
      initialSnapshot: replay.initialSnapshot,
      inputs: replay.inputs,
      finalHash: sim.hash(),
    });
    const decoded = decodeReplayEnvelope<{ x: number; y: number }, CompactInputFrame>(encoded);
    expect(decoded.formatVersion).toBe(2);
    expect(decoded.inputs).toHaveLength(2);

    // Tamper detection
    const tampered = encoded.slice(0, -1) + (encoded.endsWith("0") ? "1" : "0");
    expect(() => decodeReplayEnvelope(tampered)).toThrow(/checksum/i);

    // Migration support
    const legacyRaw = encodeUtf8(JSON.stringify({ version: 1, game: "old", seed: 1 }));
    const legacyEncoded = `AKR2-${encodeBase64Url(legacyRaw)}-deadbeef`;
    expect(() => decodeReplayEnvelope(legacyEncoded)).toThrow(/Unsupported replay format version/);
  });

  it("records and interpolates ghosts across angle wrap without allocations", () => {
    const recorder = new GhostRecorder(3);
    expect(recorder.record(0, 0, 0, Math.PI - 0.1)).toBe(true);
    expect(recorder.record(1, 5, 0, 0)).toBe(false);
    expect(recorder.record(3, 30, 60, -Math.PI + 0.1)).toBe(true);

    const out = { x: 0, y: 0, rotation: 0, flags: 0 };
    expect(sampleGhostAtTick(recorder.compile(), 1.5, out)).toBe(true);
    expect(out.x).toBeCloseTo(15, 5);
    expect(out.y).toBeCloseTo(30, 5);
    expect(Math.abs(out.rotation)).toBeCloseTo(Math.PI, 4);
  });

  it("supports rawDt, HUD throttling, attach/detachRenderer, and error isolation in GameLoop", () => {
    const now = 0;
    const loop = new GameLoop({
      manual: true,
      step: 1 / 60,
      isolateStageErrors: true,
      scheduler: {
        now: () => now,
        requestFrame: () => 0,
        cancelFrame: () => undefined,
      },
    });

    const stageErrors: string[] = [];
    const renderDeltas: number[] = [];
    let hudCalls = 0;
    loop.subscribeHud(50, () => {
      hudCalls++;
    });
    loop.attachRenderer((_alpha, rawDt) => {
      renderDeltas.push(rawDt);
      throw new Error("transient render failure");
    });

    const isolatedLoop = new GameLoop({
      manual: true,
      step: 1 / 60,
      isolateStageErrors: true,
      onStageError: (stage) => stageErrors.push(stage),
      scheduler: {
        now: () => 0,
        requestFrame: () => 0,
        cancelFrame: () => undefined,
      },
    });
    let hudCount = 0;
    let lastRawDt = 0;
    isolatedLoop.subscribeHud(50, () => {
      hudCount++;
    });
    isolatedLoop.attachRenderer((_alpha, rawDt) => {
      lastRawDt = rawDt;
      throw new Error("render boom");
    });
    isolatedLoop.start();
    isolatedLoop.tick(30);
    expect(lastRawDt).toBeCloseTo(0.03, 5);
    expect(stageErrors).toEqual(["render"]);
    expect(hudCount).toBe(0);
    isolatedLoop.tick(60);
    expect(hudCount).toBe(1);
    expect(stageErrors).toEqual(["render", "render"]);
    isolatedLoop.detachRenderer();
    isolatedLoop.tick(120);
    expect(stageErrors).toEqual(["render", "render"]); // detached renderer not invoked
    isolatedLoop.stop();
    loop.stop();
    expect(renderDeltas).toEqual([]);
    expect(hudCalls).toBe(0);
  });
});
