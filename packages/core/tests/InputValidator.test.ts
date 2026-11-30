import { InputValidator } from "../src/network/InputValidator";
import { InputFrame } from "../src/network/NetTypes";

describe("Server-side InputValidator security layer", () => {
  it("should validate and sanitise progressive, sequential, and safe input frames", () => {
    const lastTick = 10;

    // 1. Sequential tick is valid
    const validFrame: InputFrame = {
      tick: 11,
      actions: [],
      axes: {}
    };
    expect(InputValidator.validateFrame(validFrame, lastTick)).toBe(true);

    // 2. Out-of-order or duplicate tick is rejected
    const oldFrame: InputFrame = {
      tick: 9,
      actions: [],
      axes: {}
    };
    expect(InputValidator.validateFrame(oldFrame, lastTick)).toBe(false);

    const dupFrame: InputFrame = {
      tick: 10,
      actions: [],
      axes: {}
    };
    expect(InputValidator.validateFrame(dupFrame, lastTick)).toBe(false);

    // 3. Tick skipping (speed hack limit) is rejected
    const leapFrame: InputFrame = {
      tick: 25,
      actions: [],
      axes: {}
    };
    expect(InputValidator.validateFrame(leapFrame, lastTick, 10)).toBe(false); // Exceeds delta limit of 10

    // 4. Malformed axes are rejected (NaN)
    const nanFrame: InputFrame = {
      tick: 11,
      actions: [],
      axes: { x: NaN, y: 0.5 }
    };
    expect(InputValidator.validateFrame(nanFrame, lastTick)).toBe(false);

    // 5. Malformed axes are rejected (Infinity)
    const infFrame: InputFrame = {
      tick: 11,
      actions: [],
      axes: { x: 0.5, y: Infinity }
    };
    expect(InputValidator.validateFrame(infFrame, lastTick)).toBe(false);

    // 6. Malformed axes are rejected (overflow)
    const overflowFrame: InputFrame = {
      tick: 11,
      actions: [],
      axes: { x: 5.0, y: 0.5 }
    };
    expect(InputValidator.validateFrame(overflowFrame, lastTick)).toBe(false); // X exceeds limit of 1.1

    // 7. Unknown action name is rejected
    InputValidator.validActions = new Set(["shoot", "thrust"]);
    const unknownActionFrame: InputFrame = {
      tick: 11,
      actions: ["unknown"],
      axes: {}
    };
    expect(InputValidator.validateFrame(unknownActionFrame, lastTick)).toBe(false);

    // 8. Too many actions are rejected
    const manyActionsFrame: InputFrame = {
      tick: 11,
      actions: ["shoot", "thrust", "jump", "dash", "reload", "menu", "pause", "inventory", "map", "score"],
      axes: {}
    };
    expect(InputValidator.validateFrame(manyActionsFrame, lastTick)).toBe(false); // Exceeds MAX_INPUT_ACTIONS=16

    // 9. Valid actions pass
    const validActionsFrame: InputFrame = {
      tick: 11,
      actions: ["shoot", "thrust"],
      axes: {}
    };
    expect(InputValidator.validateFrame(validActionsFrame, lastTick)).toBe(true);

    // 10. Axes within valid range pass
    const validAxesFrame: InputFrame = {
      tick: 11,
      actions: [],
      axes: { x: 0.5, y: -0.3 }
    };
    expect(InputValidator.validateFrame(validAxesFrame, lastTick)).toBe(true);

    // 11. Axes with NaN are rejected
    const nanAxesFrame: InputFrame = {
      tick: 11,
      actions: [],
      axes: { x: NaN, y: 0.5 }
    };
    expect(InputValidator.validateFrame(nanAxesFrame, lastTick)).toBe(false);

    // 12. Axes with Infinity are rejected
    const infAxesFrame: InputFrame = {
      tick: 11,
      actions: [],
      axes: { x: 0.5, y: Infinity }
    };
    expect(InputValidator.validateFrame(infAxesFrame, lastTick)).toBe(false);

    // 13. Axes overflow are rejected
    const overflowAxesFrame: InputFrame = {
      tick: 11,
      actions: [],
      axes: { x: 2.0, y: 0.5 }
    };
    expect(InputValidator.validateFrame(overflowAxesFrame, lastTick)).toBe(false); // X exceeds limit of 1.1
  });
});