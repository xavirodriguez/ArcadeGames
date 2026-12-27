import { strict as assert } from "node:assert";
import { test } from "node:test";
import { findDestroyOverrides } from "./check-basegame-lifecycle";

const VALID_SUBCLASS = `
import { BaseGame } from "@arcadekernel/core";
export class MyGame extends BaseGame<unknown, Record<string, unknown>> {
  protected override onTeardown(): void {
    this.pool?.clear();
  }
  private pool: { clear(): void } | undefined;
  public update(): void {}
  public getGameState(): unknown { return {}; }
  public isGameOver(): boolean { return false; }
}
`;

const DESTROY_OVERRIDE = `
import { BaseGame } from "@arcadekernel/core";
export class MyGame extends BaseGame<unknown, Record<string, unknown>> {
  public override destroy(): void {
    super.destroy();
    this.pool?.clear();
  }
  private pool: { clear(): void } | undefined;
  public update(): void {}
  public getGameState(): unknown { return {}; }
  public isGameOver(): boolean { return false; }
}
`;

const DESTROY_PROPERTY = `
import { BaseGame } from "@arcadekernel/core";
export class MyGame extends BaseGame<unknown, Record<string, unknown>> {
  public override destroy = (): void => {
    this.pool?.clear();
  };
  private pool: { clear(): void } | undefined;
  public update(): void {}
  public getGameState(): unknown { return {}; }
  public isGameOver(): boolean { return false; }
}
`;

const INTERMEDIATE_BASE = `
import { BaseGame } from "@arcadekernel/core";
export abstract class PlatformerArcadeGame extends BaseGame<unknown, Record<string, unknown>> {}
`;

const TRANSITIVE_SUBCLASS = `
import { PlatformerArcadeGame } from "../shared/PlatformerArcadeGame";
export class PlatformerGame extends PlatformerArcadeGame {
  public override destroy(): void {
    super.destroy();
  }
}
`;

const UNRELATED_CLASS = `
export class SceneManager {
  public destroy(): void {}
}
`;

const DEFINING_BASE = `
export abstract class BaseGame {
  public destroy(): void {}
}
`;

const IMPLEMENTS_ONLY = `
export interface IGame { destroy(): void; }
export class NullGame implements IGame {
  public destroy(): void {}
}
`;

test("subclass using onTeardown() passes", () => {
  const violations = findDestroyOverrides([{ file: "src/games/my/MyGame.ts", text: VALID_SUBCLASS }]);
  assert.deepEqual(violations, []);
});

test("subclass overriding destroy() fails with file, class and line", () => {
  const violations = findDestroyOverrides([{ file: "src/games/my/MyGame.ts", text: DESTROY_OVERRIDE }]);
  assert.equal(violations.length, 1);
  assert.equal(violations[0].file, "src/games/my/MyGame.ts");
  assert.equal(violations[0].className, "MyGame");
  assert.equal(violations[0].kind, "method");
  assert.ok(violations[0].line > 1);
});

test("subclass defining destroy as a property fails as property", () => {
  const violations = findDestroyOverrides([{ file: "src/games/my/MyGame.ts", text: DESTROY_PROPERTY }]);
  assert.equal(violations.length, 1);
  assert.equal(violations[0].kind, "property");
});

test("transitive subclass via an intermediate base class fails across files", () => {
  const violations = findDestroyOverrides([
    { file: "packages/core/src/runtime/BaseGame.ts", text: DEFINING_BASE },
    { file: "src/games/shared/PlatformerArcadeGame.ts", text: INTERMEDIATE_BASE },
    { file: "src/games/platformer/PlatformerGame.ts", text: TRANSITIVE_SUBCLASS }
  ]);
  assert.equal(violations.length, 1);
  assert.equal(violations[0].className, "PlatformerGame");
  assert.equal(violations[0].file, "src/games/platformer/PlatformerGame.ts");
});

test("unrelated classes that define destroy() pass", () => {
  const violations = findDestroyOverrides([{ file: "packages/core/src/scenes/SceneManager.ts", text: UNRELATED_CLASS }]);
  assert.deepEqual(violations, []);
});

test("the defining BaseGame class itself passes", () => {
  const violations = findDestroyOverrides([{ file: "packages/core/src/runtime/BaseGame.ts", text: DEFINING_BASE }]);
  assert.deepEqual(violations, []);
});

test("classes that only implement an interface with destroy() pass", () => {
  const violations = findDestroyOverrides([{ file: "packages/core/src/runtime/NullGame.ts", text: IMPLEMENTS_ONLY }]);
  assert.deepEqual(violations, []);
});
