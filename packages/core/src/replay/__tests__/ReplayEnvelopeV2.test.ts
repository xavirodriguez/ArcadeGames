import {
  computeReplayChecksum,
  decodeReplayEnvelope,
  encodeReplayEnvelope,
  type ReplayEnvelopeV2,
} from "../DeterministicReplay";
import { encodeBase64Url, encodeUtf8 } from "../../utils/encoding";
import {
  decodeInputFramesDelta,
  encodeInputFramesDelta,
  type CompactInputFrame,
} from "../../input/InputFrame";
import { CanonicalHasher64 } from "../../snapshots/CanonicalHash64";
import { SeededRandom } from "../../random/SeededRandom";
import { GhostRecorder, sampleGhostAtTick, type GhostSampleOutput } from "../GhostRecorder";
import { DivergenceDetector } from "../DivergenceDetector";
import type { Simulation } from "../../runtime/Simulation";

interface TestSnapshot {
  readonly tick: number;
  readonly score: number;
}

function makeValidEnvelopeBody(): Omit<ReplayEnvelopeV2<TestSnapshot, CompactInputFrame>, "checksum"> {
  return {
    formatVersion: 2,
    game: "asteroids",
    rulesVersion: "1.0.0",
    contentVersion: "1.0.0",
    seed: 2026,
    tickRate: 60,
    initialSnapshot: { tick: 0, score: 0 },
    inputs: [
      { t: 0, b: 1, a: [0.5, 0] },
      { t: 1, b: 0, a: [0, 0] },
    ],
    discreteEvents: {
      "1": { waveStarted: 1, mode: "arcade" },
    },
    checkpoints: [
      { tick: 0, hash: "0000000000000001" },
      { tick: 1, hash: "0000000000000002" },
    ],
    finalHash: "0000000000000002",
    createdAt: "2026-12-30T10:00:00.000Z",
  };
}

function signArbitraryPayload(payload: Record<string, unknown>, prefix = "AKR2"): string {
  const checksum = computeReplayChecksum(
    payload as Omit<ReplayEnvelopeV2<unknown, unknown>, "checksum">
  );
  const full = { ...payload, checksum };
  const b64 = encodeBase64Url(encodeUtf8(JSON.stringify(full)));
  return `${prefix}-${b64}-${checksum.slice(0, 8)}`;
}

describe("ReplayEnvelopeV2 hardening and structural validation", () => {
  it("encodes and decodes a full ReplayEnvelopeV2 with checkpoints and discreteEvents", () => {
    const body = makeValidEnvelopeBody();
    const encoded = encodeReplayEnvelope(body);
    const decoded = decodeReplayEnvelope<TestSnapshot, CompactInputFrame>(encoded);

    expect(decoded.formatVersion).toBe(2);
    expect(decoded.game).toBe("asteroids");
    expect(decoded.checkpoints).toEqual(body.checkpoints);
    expect(decoded.discreteEvents).toEqual(body.discreteEvents);
    expect(decoded.checksum).toHaveLength(16);
  });

  it("rejects empty, oversized, malformed headers, invalid Base64URL, and corrupt JSON", () => {
    expect(() => decodeReplayEnvelope("")).toThrow(/non-empty string/);
    expect(() => decodeReplayEnvelope("AKR2-abc-123", { maxLength: 5 })).toThrow(/maximum allowed length/);
    expect(() => decodeReplayEnvelope("BAD-abc-123")).toThrow(/Invalid replay envelope header/);
    expect(() => decodeReplayEnvelope("AKR2--12345678")).toThrow(/Invalid replay envelope header/);
    expect(() => decodeReplayEnvelope("AKR2-!!!-12345678")).toThrow(/Base64URL/);

    const badJsonB64 = encodeBase64Url(encodeUtf8("{not-json"));
    expect(() => decodeReplayEnvelope(`AKR2-${badJsonB64}-12345678`)).toThrow(/Invalid replay JSON payload/);

    const arrayB64 = encodeBase64Url(encodeUtf8("[1,2,3]"));
    expect(() => decodeReplayEnvelope(`AKR2-${arrayB64}-12345678`)).toThrow(/does not match ReplayEnvelopeV2/);
  });

  it("rejects structurally invalid signed payloads even when checksum matches", () => {
    const valid = makeValidEnvelopeBody();

    const invalidCases: Array<{ label: string; mutate: (p: Record<string, unknown>) => void; error: RegExp }> = [
      { label: "empty game", mutate: (p) => { p.game = "  "; }, error: /"game"/ },
      { label: "missing rulesVersion", mutate: (p) => { delete p.rulesVersion; }, error: /"rulesVersion"/ },
      { label: "missing contentVersion", mutate: (p) => { delete p.contentVersion; }, error: /"contentVersion"/ },
      { label: "non-finite seed", mutate: (p) => { p.seed = "2026"; }, error: /"seed"/ },
      { label: "non-positive tickRate", mutate: (p) => { p.tickRate = 0; }, error: /"tickRate"/ },
      { label: "null initialSnapshot", mutate: (p) => { p.initialSnapshot = null; }, error: /"initialSnapshot"/ },
      { label: "non-array inputs", mutate: (p) => { p.inputs = "bad"; }, error: /"inputs" must be an array/ },
      { label: "non-object input frame", mutate: (p) => { p.inputs = [42]; }, error: /input frame at index 0/ },
      { label: "negative input tick", mutate: (p) => { p.inputs = [{ t: -1, b: 0 }]; }, error: /non-negative finite number/ },
      { label: "non-monotonic input ticks", mutate: (p) => { p.inputs = [{ t: 5, b: 0 }, { t: 5, b: 1 }]; }, error: /strictly monotonic/ },
      { label: "non-array checkpoints", mutate: (p) => { p.checkpoints = {}; }, error: /"checkpoints" must be an array/ },
      { label: "float checkpoint tick", mutate: (p) => { p.checkpoints = [{ tick: 1.5, hash: "abc" }]; }, error: /non-negative integer/ },
      { label: "non-monotonic checkpoint ticks", mutate: (p) => { p.checkpoints = [{ tick: 3, hash: "a" }, { tick: 2, hash: "b" }]; }, error: /strictly monotonic/ },
      { label: "empty checkpoint hash", mutate: (p) => { p.checkpoints = [{ tick: 0, hash: "" }]; }, error: /checkpoints\[0\]\.hash/ },
      { label: "non-object discreteEvents", mutate: (p) => { p.discreteEvents = []; }, error: /"discreteEvents" must be an object/ },
      { label: "invalid discreteEvents entry", mutate: (p) => { p.discreteEvents = { "1": { bad: true } }; }, error: /finite number or string/ },
      { label: "empty finalHash", mutate: (p) => { p.finalHash = ""; }, error: /"finalHash"/ },
      { label: "empty createdAt", mutate: (p) => { p.createdAt = ""; }, error: /"createdAt"/ },
    ];

    for (const testCase of invalidCases) {
      const candidate: Record<string, unknown> = { ...valid };
      testCase.mutate(candidate);
      const signed = signArbitraryPayload(candidate);
      expect(() => decodeReplayEnvelope(signed)).toThrow(testCase.error);
    }
  });

  it("validates checksum and short tag mismatches", () => {
    const encoded = encodeReplayEnvelope(makeValidEnvelopeBody());
    const parts = encoded.split("-");
    const badTag = `${parts[0]}-${parts[1]}-00000000`;
    expect(() => decodeReplayEnvelope(badTag)).toThrow(/checksum/i);
  });

  it("migrates legacy v1 payloads and rejects invalid migration outputs", () => {
    const targetBody = makeValidEnvelopeBody();
    const expectedChecksum = computeReplayChecksum(targetBody);
    const legacyV1 = {
      version: 1,
      game: "asteroids",
      seed: 2026,
      initialSnapshot: targetBody.initialSnapshot,
      inputs: targetBody.inputs,
      finalHash: targetBody.finalHash,
      legacyChecksum: expectedChecksum,
    };
    const legacyEncoded = `AKR2-${encodeBase64Url(encodeUtf8(JSON.stringify(legacyV1)))}-${expectedChecksum.slice(0, 8)}`;

    const migrated = decodeReplayEnvelope<TestSnapshot, CompactInputFrame>(legacyEncoded, {
      migrations: {
        1: (raw) => {
          const rec = raw as { legacyChecksum: string };
          return { ...targetBody, checksum: rec.legacyChecksum };
        },
      },
    });
    expect(migrated.formatVersion).toBe(2);
    expect(migrated.checksum).toBe(expectedChecksum);

    expect(() =>
      decodeReplayEnvelope(legacyEncoded, {
        migrations: {
          1: () => ({ formatVersion: 2 } as ReplayEnvelopeV2<unknown, unknown>),
        },
      })
    ).toThrow(/Invalid ReplayEnvelopeV2/);
  });

  it("rejects malformed envelopes on encodeReplayEnvelope before signing", () => {
    const badBody = { ...makeValidEnvelopeBody(), tickRate: -1 };
    expect(() => encodeReplayEnvelope(badBody)).toThrow(/"tickRate"/);
  });

  it("validates totalTicks, snapshotMode, inputEncoding, integrity, and delta round-trips", () => {
    const denseFrames: CompactInputFrame[] = [
      { t: 0, b: 1, a: [100, 0], axes: [10, -20, 30] },
      { t: 1, b: 1, a: [100, 0], axes: [10, -20, 30] },
      { t: 2, b: 1, a: [100, 0], axes: [10, -20, 30] },
      { t: 3, b: 3, a: [100, 50], axes: [10, -20, 30], d: { route: "north" } },
      { t: 4, b: 3, a: [100, 50], axes: [10, -20, 30], d: { route: "north" } },
    ];
    const delta = encodeInputFramesDelta(denseFrames);
    expect(delta).toHaveLength(2);
    expect(decodeInputFramesDelta(delta, 5)).toEqual(denseFrames);

    const deltaEnv = encodeReplayEnvelope({
      ...makeValidEnvelopeBody(),
      snapshotMode: "bootstrap-only",
      inputEncoding: "delta",
      integrity: "checksum-only",
      totalTicks: 5,
      inputs: delta,
    });
    const decodedDelta = decodeReplayEnvelope<TestSnapshot, CompactInputFrame>(deltaEnv);
    expect(decodedDelta.totalTicks).toBe(5);
    expect(decodedDelta.snapshotMode).toBe("bootstrap-only");
    expect(decodedDelta.integrity).toBe("checksum-only");

    // Raw mode rejects totalTicks !== inputs.length
    expect(() =>
      encodeReplayEnvelope({
        ...makeValidEnvelopeBody(),
        inputEncoding: "raw",
        totalTicks: 99,
      })
    ).toThrow(/totalTicks/);

    // Delta mode rejects totalTicks <= last input tick
    expect(() =>
      encodeReplayEnvelope({
        ...makeValidEnvelopeBody(),
        inputEncoding: "delta",
        totalTicks: 1,
      })
    ).toThrow(/totalTicks/);
  });

  it("supports zero-alloc CanonicalHasher64 with SeededRandom, generic DivergenceDetector, and twin-stick GhostRecorder", () => {
    const rngA = new SeededRandom(12345);
    const rngB = new SeededRandom(12345);
    rngA.next();
    rngB.next();

    const hasher = new CanonicalHasher64();
    const h1 = hasher
      .reset()
      .pushInt32(-42)
      .pushFloatQuantized(12.3456, 1000)
      .pushBool(true)
      .pushString("ab")
      .pushString("c")
      .pushRngState(rngA.getState())
      .digest();

    const h2 = hasher
      .reset()
      .pushInt32(-42)
      .pushFloatQuantized(12.3456, 1000)
      .pushBool(true)
      .pushString("a")
      .pushString("bc")
      .pushRngState(rngB.getState())
      .digest();

    expect(h1).toHaveLength(16);
    expect(h1).not.toBe(h2);

    // GhostRecorder with aimRotation interpolation
    const ghost = new GhostRecorder(2);
    ghost.record(0, 0, 0, 0, 1, true, 0, { chassis: "interceptor" });
    ghost.record(2, 10, 20, Math.PI / 2, 2, false, Math.PI / 2);
    const out: GhostSampleOutput = { x: 0, y: 0, rotation: 0, aimRotation: 0, flags: 0 };
    expect(sampleGhostAtTick(ghost.compile(), 1, out)).toBe(true);
    expect(out.x).toBeCloseTo(5, 5);
    expect(out.y).toBeCloseTo(10, 5);
    expect(out.aimRotation).toBeCloseTo(Math.PI / 4, 5);

    // Generic DivergenceDetector works with non-ECS domain snapshots without casts
    let val = 0;
    const sim: Simulation<{ val: number }, CompactInputFrame> = {
      snapshotMode: "bootstrap-only",
      get tick() { return val; },
      get state() { return { val }; },
      step(input) { val += input.b; },
      snapshot() { return { val }; },
      restore(s) { val = s.val; },
      hash() { return hasher.reset().pushInt32(val).digest(); },
    };

    const hStep0 = hasher.reset().pushInt32(1).digest();
    const hBad = "0000000000000000";
    const divTick = DivergenceDetector.findDivergenceTick(
      sim,
      {
        version: 2,
        game: "test",
        seed: 1,
        initialSnapshot: { val: 0 },
        inputs: [{ t: 0, b: 1 }, { t: 1, b: 2 }],
      },
      [hStep0, hBad]
    );
    expect(divTick).toBe(1);
  });
});
