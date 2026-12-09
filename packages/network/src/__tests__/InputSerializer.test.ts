import { InputSerializer } from "../InputSerializer";
import { InputRingBuffer } from "../InputRingBuffer";
import { InputFrame } from "../NetTypes";

function makeFrame(tick: number, action = "shoot"): InputFrame {
  return {
    tick,
    timestamp: Date.now(),
    actions: [action],
    axes: { moveX: 0.5 }
  };
}

describe("InputSerializer", () => {
  it("packs frames from a ring buffer into a payload", () => {
    const buffer = new InputRingBuffer(256);
    buffer.set(makeFrame(10));
    buffer.set(makeFrame(11));
    buffer.set(makeFrame(12));

    const payload = InputSerializer.pack(buffer, 12, 3, "client_1");

    expect(payload.latestTick).toBe(12);
    expect(payload.sessionId).toBe("client_1");
    expect(payload.frames.length).toBe(3);
    expect(payload.frames[0].tick).toBe(12);
    expect(payload.frames[1].tick).toBe(11);
    expect(payload.frames[2].tick).toBe(10);
  });

  it("packs fewer frames than requested when buffer has gaps", () => {
    const buffer = new InputRingBuffer(256);
    buffer.set(makeFrame(10));
    buffer.set(makeFrame(12)); // 11 is missing

    const payload = InputSerializer.pack(buffer, 12, 3, "client_1");

    expect(payload.frames.length).toBe(2);
    expect(payload.frames[0].tick).toBe(12);
    expect(payload.frames[1].tick).toBe(10);
  });

  it("packs with target payload reuse", () => {
    const buffer = new InputRingBuffer(256);
    buffer.set(makeFrame(5));

    const target = { latestTick: 0, frames: [], sessionId: "" };
    const payload = InputSerializer.pack(buffer, 5, 1, "client_1", target);

    expect(payload).toBe(target);
    expect(payload.latestTick).toBe(5);
    expect(payload.sessionId).toBe("client_1");
  });

  it("unpacks payload frames into a target ring buffer", () => {
    const targetBuffer = new InputRingBuffer(256);
    const sourceBuffer = new InputRingBuffer(256);
    sourceBuffer.set(makeFrame(10));
    sourceBuffer.set(makeFrame(11));

    const payload = InputSerializer.pack(sourceBuffer, 11, 2, "client_1");
    const newCount = InputSerializer.unpack(payload, targetBuffer);

    expect(newCount).toBe(2);
    expect(targetBuffer.get(10)).toBeDefined();
    expect(targetBuffer.get(11)).toBeDefined();
  });

  it("unpacks does not duplicate existing frames", () => {
    const targetBuffer = new InputRingBuffer(256);
    targetBuffer.set(makeFrame(10));

    const sourceBuffer = new InputRingBuffer(256);
    sourceBuffer.set(makeFrame(10));
    sourceBuffer.set(makeFrame(11));

    const payload = InputSerializer.pack(sourceBuffer, 11, 2, "client_1");
    const newCount = InputSerializer.unpack(payload, targetBuffer);

    expect(newCount).toBe(1); // only frame 11 is new
    expect(targetBuffer.get(10)).toBeDefined();
    expect(targetBuffer.get(11)).toBeDefined();
  });
});
