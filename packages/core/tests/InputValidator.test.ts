import { InputValidator } from "../src/network/InputValidator";
import { InputFrame, MAX_INPUT_ACTIONS } from "../src/network/NetTypes";

describe("Server-side InputValidator security layer", () => {
  it("should validate and sanitise progressive, sequential, and safe input frames", () => {
    const lastTick = 10;
    const validator = new InputValidator(new Set(["shoot", "thrust"]));

    // 1. Sequential tick is valid
    const validFrame: InputFrame = {
      tick: 11,
      actions: [],
      axes: {}
    };
    expect(validator.validateFrame(validFrame, lastTick)).toBe(true);

    // 2. Out-of-order or duplicate tick is rejected
    const oldFrame: InputFrame = {
      tick: 9,
      actions: [],
      axes: {}
    };
    expect(validator.validateFrame(oldFrame, lastTick)).toBe(false);

    const dupFrame: InputFrame = {
      tick: 10,
      actions: [],
      axes: {}
    };
    expect(validator.validateFrame(dupFrame, lastTick)).toBe(false);

    // 3. Tick skipping (speed hack limit) is rejected
    const leapFrame: InputFrame = {
      tick: 25,
      actions: [],
      axes: {}
    };
    expect(validator.validateFrame(leapFrame, lastTick, 10)).toBe(false); // Exceeds delta limit of 10

    // 4. Malformed axes are rejected (NaN)
    const nanFrame: InputFrame = {
      tick: 11,
      actions: [],
      axes: { x: NaN, y: 0.5 }
    };
    expect(validator.validateFrame(nanFrame, lastTick)).toBe(false);

    // 5. Malformed axes are rejected (Infinity)
    const infFrame: InputFrame = {
      tick: 11,
      actions: [],
      axes: { x: 0.5, y: Infinity }
    };
    expect(validator.validateFrame(infFrame, lastTick)).toBe(false);

    // 6. Malformed axes are rejected (overflow)
    const overflowFrame: InputFrame = {
      tick: 11,
      actions: [],
      axes: { x: 5.0, y: 0.5 }
    };
    expect(validator.validateFrame(overflowFrame, lastTick)).toBe(false); // X exceeds limit of 1.1

    // 7. Unknown action name is rejected
    const unknownActionFrame: InputFrame = {
      tick: 11,
      actions: ["unknown"],
      axes: {}
    };
    expect(validator.validateFrame(unknownActionFrame, lastTick)).toBe(false);

    // 8. Too many actions are rejected
    const manyActionsFrame: InputFrame = {
      tick: 11,
      actions: Array.from({ length: MAX_INPUT_ACTIONS + 1 }, () => "shoot"),
      axes: {}
    };
    expect(validator.validateFrame(manyActionsFrame, lastTick)).toBe(false); // Exceeds MAX_INPUT_ACTIONS

    // 9. Valid actions pass
    const validActionsFrame: InputFrame = {
      tick: 11,
      actions: ["shoot", "thrust"],
      axes: {}
    };
    expect(validator.validateFrame(validActionsFrame, lastTick)).toBe(true);

    // 10. Axes within valid range pass
    const validAxesFrame: InputFrame = {
      tick: 11,
      actions: [],
      axes: { x: 0.5, y: -0.3 }
    };
    expect(validator.validateFrame(validAxesFrame, lastTick)).toBe(true);

    // 11. Axes with NaN are rejected
    const nanAxesFrame: InputFrame = {
      tick: 11,
      actions: [],
      axes: { x: NaN, y: 0.5 }
    };
    expect(validator.validateFrame(nanAxesFrame, lastTick)).toBe(false);

    // 12. Axes with Infinity are rejected
    const infAxesFrame: InputFrame = {
      tick: 11,
      actions: [],
      axes: { x: 0.5, y: Infinity }
    };
    expect(validator.validateFrame(infAxesFrame, lastTick)).toBe(false);

    // 13. Axes overflow are rejected
    const overflowAxesFrame: InputFrame = {
      tick: 11,
      actions: [],
      axes: { x: 2.0, y: 0.5 }
    };
    expect(validator.validateFrame(overflowAxesFrame, lastTick)).toBe(false); // X exceeds limit of 1.1
  });

  it("rejects every action when the allowed-action set is empty", () => {
    const validator = new InputValidator(new Set());
    const lastTick = 10;

    expect(validator.validateFrame({ tick: 11, actions: [], axes: {} }, lastTick)).toBe(true);
    expect(validator.validateFrame({ tick: 11, actions: ["shoot"], axes: {} }, lastTick)).toBe(false);
    expect(validator.validateFrame({ tick: 11, actions: ["jump"], axes: {} }, lastTick)).toBe(false);
  });

  it("keeps concurrent room validators isolated when allowed actions differ (ADR-006)", () => {
    const asteroidsValidator = new InputValidator(new Set(["thrust", "rotateLeft", "rotateRight", "shoot", "hyperspace"]));
    const flappyValidator = new InputValidator(new Set(["jump"]));
    const flare: InputFrame = { tick: 11, actions: ["thrust"], axes: {} };
    const jump: InputFrame = { tick: 11, actions: ["jump"], axes: {} };

    // Interleave validation in both orders: neither instance may read or mutate
    // the other's configured actions.
    expect(asteroidsValidator.validateFrame(flare, 10)).toBe(true);
    expect(flappyValidator.validateFrame(flare, 10)).toBe(false);
    expect(asteroidsValidator.validateFrame(jump, 10)).toBe(false);
    expect(flappyValidator.validateFrame(jump, 10)).toBe(true);

    // Re-checking after constructing another validator proves no shared state
    // was overwritten by construction order.
    const spaceInvadersValidator = new InputValidator(new Set(["shoot"]));
    expect(spaceInvadersValidator.validateFrame(flare, 10)).toBe(false);
    expect(asteroidsValidator.validateFrame(flare, 10)).toBe(true);
    expect(flappyValidator.validateFrame(jump, 10)).toBe(true);
    expect(spaceInvadersValidator.validateFrame(jump, 10)).toBe(false);
  });

  it("copies the allowed-action set defensively", () => {
    const allowed = new Set(["shoot"]);
    const validator = new InputValidator(allowed);
    allowed.add("jump");

    expect(validator.validateFrame({ tick: 11, actions: ["shoot"], axes: {} }, 10)).toBe(true);
    expect(validator.validateFrame({ tick: 11, actions: ["jump"], axes: {} }, 10)).toBe(false);
  });

  it("validateFrameSemantics accepts valid content at any tick, enforcing no temporal ordering", () => {
    const validator = new InputValidator(new Set(["shoot", "thrust"]));

    expect(validator.validateFrameSemantics({ tick: 0, actions: ["thrust"], axes: {} })).toBe(true);
    expect(validator.validateFrameSemantics({ tick: 999999, actions: [], axes: {} })).toBe(true);
    expect(validator.validateFrameSemantics({ tick: 3, actions: [], axes: { x: -1, y: 1 } })).toBe(true);
  });

  it("validateFrameSemantics rejects NaN, infinite and overflowing axes", () => {
    const validator = new InputValidator(new Set(["shoot"]));

    expect(validator.validateFrameSemantics({ tick: 1, actions: [], axes: { x: NaN } })).toBe(false);
    expect(validator.validateFrameSemantics({ tick: 1, actions: [], axes: { x: Infinity } })).toBe(false);
    expect(validator.validateFrameSemantics({ tick: 1, actions: [], axes: { x: 1.2 } })).toBe(false);
  });

  it("validateFrameSemantics rejects unknown actions and action list overflow", () => {
    const validator = new InputValidator(new Set(["shoot"]));

    expect(validator.validateFrameSemantics({ tick: 1, actions: ["jump"], axes: {} })).toBe(false);
    expect(
      validator.validateFrameSemantics({
        tick: 1,
        actions: Array.from({ length: MAX_INPUT_ACTIONS + 1 }, () => "shoot"),
        axes: {}
      })
    ).toBe(false);
  });

  it("validateFrameSemantics rejects every action when the allowed-action set is empty", () => {
    const validator = new InputValidator(new Set());

    expect(validator.validateFrameSemantics({ tick: 1, actions: [], axes: {} })).toBe(true);
    expect(validator.validateFrameSemantics({ tick: 1, actions: ["shoot"], axes: {} })).toBe(false);
  });

  it("validateFrame stays content-equivalent to validateFrameSemantics once tick rules pass", () => {
    const validator = new InputValidator(new Set(["shoot"]));

    const validFrame: InputFrame = { tick: 11, actions: ["shoot"], axes: { x: 0.5 } };
    expect(validator.validateFrame(validFrame, 10)).toBe(validator.validateFrameSemantics(validFrame));

    const badAxesFrame: InputFrame = { tick: 11, actions: ["shoot"], axes: { x: NaN } };
    expect(validator.validateFrame(badAxesFrame, 10)).toBe(false);
    expect(validator.validateFrameSemantics(badAxesFrame)).toBe(false);

    const unknownActionFrame: InputFrame = { tick: 11, actions: ["jump"], axes: {} };
    expect(validator.validateFrame(unknownActionFrame, 10)).toBe(false);
    expect(validator.validateFrameSemantics(unknownActionFrame)).toBe(false);
  });

  it("sanitizes axes by clamping finite values and dropping non-finite entries", () => {
    const validator = new InputValidator(new Set());
    const frame: InputFrame = {
      tick: 11,
      actions: [],
      axes: { x: 2.5, y: -3, z: NaN, w: Infinity, ok: 0.4 }
    };

    expect(validator.sanitizeFrame(frame)).toEqual({
      ...frame,
      axes: { x: 1, y: -1, ok: 0.4 }
    });
  });
});
