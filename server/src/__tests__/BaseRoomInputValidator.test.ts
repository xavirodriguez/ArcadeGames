import { Schema } from "@colyseus/schema";
import { type Client } from "@colyseus/core";
import { InputValidator } from "@arcadekernel/core";
import { BaseRoom } from "../BaseRoom";
import { type InputFrame } from "../NetTypes";

/**
 * Minimal room whose allowedActions is assigned in the subclass onCreate,
 * after `await super.onCreate(options)` — the same lifecycle pattern used by
 * the production rooms.
 */
class ConfiguredTestRoom extends BaseRoom<Schema> {
  protected setupSimulation(): void {}
  protected spawnPlayer(_client: Client, _validOptions: unknown): void {}
  protected despawnPlayer(_client: Client, _entity?: number): void {}
  protected syncWorldToSchema(): void {}

  public assignAllowedActionsAfterSuperCreate(actions: string[]): void {
    this.allowedActions = actions;
  }

  public getValidatorForTest(): InputValidator {
    return this.getInputValidator();
  }
}

function frameWithActions(actions: string[]): InputFrame {
  return { tick: 1, actions, axes: {} };
}

describe("BaseRoom per-room InputValidator", () => {
  it("reads late-assigned allowedActions and validates concurrent rooms independently", () => {
    const pongRoom = new ConfiguredTestRoom();
    const flappyRoom = new ConfiguredTestRoom();

    // Mirrors subclass onCreate: super.onCreate() runs first, then allowedActions.
    pongRoom.assignAllowedActionsAfterSuperCreate(["moveUp", "moveDown", "move"]);
    flappyRoom.assignAllowedActionsAfterSuperCreate(["jump"]);

    const pongValidator = pongRoom.getValidatorForTest();
    const flappyValidator = flappyRoom.getValidatorForTest();

    expect(pongValidator.validateFrame(frameWithActions(["moveUp"]), 0)).toBe(true);
    expect(pongValidator.validateFrame(frameWithActions(["jump"]), 0)).toBe(false);
    expect(flappyValidator.validateFrame(frameWithActions(["jump"]), 0)).toBe(true);
    expect(flappyValidator.validateFrame(frameWithActions(["moveUp"]), 0)).toBe(false);
  });

  it("uses the current allowedActions when a room reassigns its configuration", () => {
    const room = new ConfiguredTestRoom();
    expect(room.getValidatorForTest().validateFrame(frameWithActions(["jump"]), 0)).toBe(false);

    room.assignAllowedActionsAfterSuperCreate(["jump"]);
    expect(room.getValidatorForTest().validateFrame(frameWithActions(["jump"]), 0)).toBe(true);
  });
});
