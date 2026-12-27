import assert from "node:assert/strict";
import test from "node:test";
import { resolveAffectedTargets, type WorkspacePackage } from "./affected-targets";
import { selectTests } from "./test-selection";

const workspaces: WorkspacePackage[] = [
  { directory: "packages/core", name: "@arcadekernel/core", dependencies: [] },
  { directory: "packages/gameplay-kit", name: "@arcadekernel/gameplay-kit", dependencies: ["@arcadekernel/core"] },
  { directory: "packages/network", name: "@arcadekernel/network", dependencies: [] },
  { directory: "server", name: "asteroides-server", dependencies: ["@arcadekernel/core", "@arcadekernel/network"] },
];
const games = ["asteroids", "hitandrun", "platformer"];

test("package changes include transitive reverse workspace dependants", () => {
  const targets = resolveAffectedTargets(["packages/core/src/World.ts"], workspaces, games);
  assert.deepEqual(targets.packages, [
    "@arcadekernel/core",
    "@arcadekernel/gameplay-kit",
    "asteroides-server",
  ]);
  assert.equal(targets.fullRegression, false);
});

test("a game-local change selects only that game", () => {
  const targets = resolveAffectedTargets(
    ["src/games/asteroids/systems/MovementSystem.ts"],
    workspaces,
    games,
  );
  const selection = selectTests(targets);
  assert.deepEqual(targets.games, ["asteroids"]);
  assert.equal(selection.mode, "targeted");
  assert.deepEqual(selection.commands, [
    "pnpm exec jest --runInBand src/games/asteroids",
  ]);
});

test("shared game code selects every game", () => {
  const targets = resolveAffectedTargets(["src/games/shared/motion.ts"], workspaces, games);
  assert.deepEqual(targets.games, games);
  assert.equal(targets.fullRegression, false);
});

test("root, workflow, and tooling changes force full regression", () => {
  for (const changedPath of ["pnpm-lock.yaml", ".github/workflows/ci.yml", "scripts/check.ts"]) {
    const targets = resolveAffectedTargets([changedPath], workspaces, games);
    assert.equal(targets.fullRegression, true, changedPath);
    assert.equal(selectTests(targets).mode, "full", changedPath);
  }
});

test("unknown packages, games, and file classes fail closed", () => {
  for (const changedPath of [
    "packages/not-a-workspace/src/index.ts",
    "src/games/not-a-game/file.ts",
    "assets/new-format/file.bin",
  ]) {
    const targets = resolveAffectedTargets([changedPath], workspaces, games);
    assert.equal(targets.fullRegression, true, changedPath);
    assert.ok(targets.unknownPaths.length > 0, changedPath);
  }
});

test("documentation changes retain the documentation quality gate", () => {
  const targets = resolveAffectedTargets(["docs/architecture/ci.md"], workspaces, games);
  assert.deepEqual(selectTests(targets).commands, ["pnpm run docs:check"]);
});

test("empty selection can never produce a zero-test green result", () => {
  const targets = resolveAffectedTargets([], workspaces, games);
  const selection = selectTests(targets);
  assert.equal(selection.mode, "full");
  assert.ok(selection.commands.length > 0);
});

test("dependency graph traversal is cycle-safe", () => {
  const cyclic: WorkspacePackage[] = [
    { directory: "packages/a", name: "a", dependencies: ["b"] },
    { directory: "packages/b", name: "b", dependencies: ["a"] },
  ];
  const targets = resolveAffectedTargets(["packages/a/src/index.ts"], cyclic, []);
  assert.deepEqual(targets.packages, ["a", "b"]);
});
