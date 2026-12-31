import { InputEdgeTracker } from "../InputActionBuffer";

describe("InputEdgeTracker", () => {
  it("tracks held, justPressed, justReleased, and input buffering across fixed steps", () => {
    const tracker = new InputEdgeTracker<"attack" | "jump">(0.1);

    tracker.step({ attack: true, jump: false }, 1 / 60);
    expect(tracker.isHeld("attack")).toBe(true);
    expect(tracker.wasJustPressed("attack")).toBe(true);
    expect(tracker.wasJustReleased("attack")).toBe(false);
    expect(tracker.isBuffered("attack")).toBe(true);

    // Next tick still held -> not justPressed, buffer still alive briefly
    tracker.step({ attack: true, jump: false }, 0.05);
    expect(tracker.isHeld("attack")).toBe(true);
    expect(tracker.wasJustPressed("attack")).toBe(false);
    expect(tracker.consumeBuffered("attack")).toBe(true);
    expect(tracker.isBuffered("attack")).toBe(false);

    // Release -> justReleased
    tracker.step({ attack: false, jump: false }, 1 / 60);
    expect(tracker.isHeld("attack")).toBe(false);
    expect(tracker.wasJustReleased("attack")).toBe(true);
  });
});
