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

describe("InputRingBuffer", () => {
  it("stores and retrieves frames by tick", () => {
    const buffer = new InputRingBuffer(256);
    const frame = makeFrame(10);
    buffer.set(frame);

    expect(buffer.get(10)).toBe(frame);
    expect(buffer.get(11)).toBeUndefined();
  });

  it("returns undefined for empty slots", () => {
    const buffer = new InputRingBuffer(256);
    expect(buffer.get(0)).toBeUndefined();
  });

  it("handles circular wrapping with tick identity validation", () => {
    const buffer = new InputRingBuffer(8); // small capacity to force wrap quickly
    buffer.set(makeFrame(0));
    buffer.set(makeFrame(8)); // wraps to same slot as 0 (8 & 7 = 0)

    // Frame at tick 0 was overwritten by tick 8 at the same slot
    expect(buffer.get(0)).toBeUndefined();
    expect(buffer.get(8)).toBeDefined();
    expect(buffer.get(8)?.tick).toBe(8);
  });

  it("deletes a specific tick without affecting others", () => {
    const buffer = new InputRingBuffer(256);
    buffer.set(makeFrame(10));
    buffer.set(makeFrame(20));

    buffer.delete(10);
    expect(buffer.get(10)).toBeUndefined();
    expect(buffer.get(20)).toBeDefined();
  });

  it("delete on non-existent tick is a no-op", () => {
    const buffer = new InputRingBuffer(256);
    buffer.set(makeFrame(10));
    buffer.delete(99);
    expect(buffer.get(10)).toBeDefined();
  });

  it("clear empties the entire buffer", () => {
    const buffer = new InputRingBuffer(256);
    buffer.set(makeFrame(10));
    buffer.set(makeFrame(20));
    buffer.clear();
    expect(buffer.get(10)).toBeUndefined();
    expect(buffer.get(20)).toBeUndefined();
  });

  it("getCapacity returns configured capacity", () => {
    const buffer = new InputRingBuffer(2048);
    expect(buffer.getCapacity()).toBe(2048);
  });

  it("defaults to capacity 256", () => {
    const buffer = new InputRingBuffer();
    expect(buffer.getCapacity()).toBe(256);
  });

  it("adjusts non-power-of-2 capacity to next power of 2", () => {
    const buffer = new InputRingBuffer(100);
    expect(buffer.getCapacity()).toBe(128);
  });
});
