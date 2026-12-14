import { strict as assert } from "node:assert";
import { test } from "node:test";
import { findCachedWorldViolations } from "./check-cached-world-references";

const VALUE_PROP_SCREEN = `
export function Screen() {
  return <CanvasRenderer world={game.getWorld()} gameLoop={loop} />;
}
`;

const DIRECT_FIELD_PROP_SCREEN = `
export function Screen() {
  return <CanvasRenderer world={activeGame.world} gameLoop={loop} />;
}
`;

const GETTER_PROP_SCREEN = `
export function Screen() {
  const getActiveWorld = useCallback(() => game.getWorld(), [game]);
  return <CanvasRenderer world={getActiveWorld} gameLoop={loop} />;
}
`;

const INLINE_TOUCH_SCREEN = `
export function Screen() {
  useEffect(() => {
    if (game && touchStateRef.current) {
      game.getWorld().setResource("TouchInputState", touchStateRef.current);
    }
  }, [game]);
  return null;
}
`;

const HOOK_TOUCH_SCREEN = `
export function Screen() {
  useTouchInputStateResource(game, touchStateRef);
  return null;
}
`;

test("flags a captured world value passed to a renderer prop", () => {
  const violations = findCachedWorldViolations([
    { file: "src/app/pong/index.tsx", text: VALUE_PROP_SCREEN },
  ]);
  assert.equal(violations.length, 1);
  assert.equal(violations[0].kind, "renderer-world-value");
  assert.equal(violations[0].file, "src/app/pong/index.tsx");
});

test("flags a direct .world field passed to a renderer prop", () => {
  const violations = findCachedWorldViolations([
    { file: "src/app/pong/index.tsx", text: DIRECT_FIELD_PROP_SCREEN },
  ]);
  assert.equal(violations.length, 1);
  assert.equal(violations[0].kind, "renderer-world-value");
});

test("allows the memoized getter pattern", () => {
  const violations = findCachedWorldViolations([
    { file: "src/app/pong/index.tsx", text: GETTER_PROP_SCREEN },
  ]);
  assert.equal(violations.length, 0);
});

test("allowlisted screens without a restart path keep the value prop", () => {
  const violations = findCachedWorldViolations([
    { file: "src/app/echorunner/index.tsx", text: VALUE_PROP_SCREEN },
    { file: "src/app/outrun/index.tsx", text: VALUE_PROP_SCREEN },
    { file: "src/app/space-invaders/index.tsx", text: VALUE_PROP_SCREEN },
  ]);
  assert.equal(violations.length, 0);
});

test("flags inline TouchInputState registration in a screen", () => {
  const violations = findCachedWorldViolations([
    { file: "src/app/pong/index.tsx", text: INLINE_TOUCH_SCREEN },
  ]);
  assert.equal(violations.length, 1);
  assert.equal(violations[0].kind, "touch-input-inline");
});

test("allows the useTouchInputStateResource hook", () => {
  const violations = findCachedWorldViolations([
    { file: "src/app/pong/index.tsx", text: HOOK_TOUCH_SCREEN },
  ]);
  assert.equal(violations.length, 0);
});

test("does not flag unrelated world reads or other resources", () => {
  const source = `
export function Screen() {
  const skin = getRacingSkin(game.getWorld());
  game.getWorld().setResource("ScreenConfig", size);
  return <CanvasRenderer world={getActiveWorld} gameLoop={loop} />;
}
`;
  const violations = findCachedWorldViolations([{ file: "src/app/racing/index.tsx", text: source }]);
  assert.equal(violations.length, 0);
});
