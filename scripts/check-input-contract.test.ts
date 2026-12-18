import { strict as assert } from "node:assert";
import { test } from "node:test";
import { findInputValidatorViolations } from "./check-input-contract";

const SOURCE_FILE = "packages/core/src/network/InputValidator.ts";

test("flags the legacy static validActions mutable set", () => {
  const violations = findInputValidatorViolations([
    {
      file: SOURCE_FILE,
      text: `
export class InputValidator {
  public static validActions: Set<string> = new Set();
}
`,
    },
  ]);
  assert.equal(violations.length, 1);
  assert.match(violations[0].detail, /static member 'validActions'/);
});

test("flags any other static action state on InputValidator", () => {
  const violations = findInputValidatorViolations([
    {
      file: SOURCE_FILE,
      text: `
export class InputValidator {
  public static allowedActions: ReadonlySet<string> = new Set();
}
`,
    },
  ]);
  assert.equal(violations.length, 1);
  assert.match(violations[0].detail, /static member 'allowedActions'/);
});

test("flags static validation entry points", () => {
  const violations = findInputValidatorViolations([
    {
      file: SOURCE_FILE,
      text: `
export class InputValidator {
  public static validateFrame(): boolean { return true; }
}
`,
    },
  ]);
  assert.equal(violations.length, 1);
  assert.match(violations[0].detail, /static method 'validateFrame'/);
});

test("allows the instance-scoped per-room validator", () => {
  const violations = findInputValidatorViolations([
    {
      file: SOURCE_FILE,
      text: `
export class InputValidator {
  private readonly allowedActions: ReadonlySet<string>;
  constructor(allowedActions: ReadonlySet<string>) {
    this.allowedActions = new Set(allowedActions);
  }
  public validateFrame(): boolean { return true; }
}
`,
    },
  ]);
  assert.equal(violations.length, 0);
});

test("flags consumers assigning or reading the legacy static action set", () => {
  const violations = findInputValidatorViolations([
    {
      file: "server/src/PongRoom.ts",
      text: `
this.allowedActions = ["move"];
InputValidator.validActions = new Set(this.allowedActions);
if (!InputValidator.validActions.has("move")) {}
const read = InputValidator["validActions"];
`,
    },
  ]);
  assert.equal(violations.length, 3);
  assert.ok(violations.every((violation) => /Static access 'InputValidator/.test(violation.detail)));
});
