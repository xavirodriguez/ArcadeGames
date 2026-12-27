import test from "node:test";
import assert from "node:assert/strict";
import {
  buildBaseline,
  evaluateRatchet,
  keyOf,
  scanContent,
} from "./color-literals-ratchet.mjs";

test("allows existing color literals to shift lines when imports or code change above them", () => {
  const original = scanContent(
    "src/games/example/View.ts",
    ["const a = '#ff5252';", "const b = '#FFFFFF';"].join("\n"),
  );
  const baseline = buildBaseline(original, "2026-12-27T00:00:00.000Z");

  const shifted = scanContent(
    "src/games/example/View.ts",
    [
      "import { something } from './something';",
      "import { other } from './other';",
      "// comment #123456 ignored",
      "const a = '#FF5252';",
      "const b = '#ffffff';",
    ].join("\n"),
  );

  const result = evaluateRatchet(shifted, baseline);
  assert.equal(result.ok, true);
  assert.deepEqual(result.newHits, []);
  assert.deepEqual(result.fileRegressions, []);
});

test("flags a new color literal even when another literal in the same file was removed", () => {
  const original = scanContent(
    "src/games/example/View.ts",
    ["const a = '#ff5252';", "const b = '#ffffff';"].join("\n"),
  );
  const baseline = buildBaseline(original, "2026-12-27T00:00:00.000Z");

  const swapped = scanContent(
    "src/games/example/View.ts",
    ["const a = '#ff5252';", "const b = '#00ff00';"].join("\n"),
  );

  const result = evaluateRatchet(swapped, baseline);
  assert.equal(result.ok, false);
  assert.equal(result.newHits.length, 1);
  assert.equal(result.newHits[0].raw, "#00ff00");
  assert.equal(result.fileRegressions.length, 0);
});

test("flags an increase in per-file occurrences when an existing literal is duplicated", () => {
  const original = scanContent("src/games/example/View.ts", "const a = '#ff5252';");
  const baseline = buildBaseline(original, "2026-12-27T00:00:00.000Z");

  const duplicated = scanContent(
    "src/games/example/View.ts",
    ["const a = '#ff5252';", "const b = '#ff5252';"].join("\n"),
  );

  const result = evaluateRatchet(duplicated, baseline);
  assert.equal(result.ok, false);
  assert.equal(result.newHits.length, 0);
  assert.deepEqual(result.fileRegressions, [["src/games/example/View.ts", 2]]);
});

test("flags literals introduced in a previously clean file", () => {
  const baseline = buildBaseline([], "2026-12-27T00:00:00.000Z");
  const introduced = scanContent("src/games/example/New.tsx", "const glow = 'rgba(255, 0, 0, 0.5)';");

  const result = evaluateRatchet(introduced, baseline);
  assert.equal(result.ok, false);
  assert.equal(result.newHits.length, 1);
  assert.deepEqual(result.fileRegressions, [["src/games/example/New.tsx", 1]]);
});

test("keyOf normalizes hex casing without embedding line numbers", () => {
  assert.equal(
    keyOf({ file: "src/games/a.ts", line: 42, raw: "#AABBCC" }),
    "src/games/a.ts:#aabbcc",
  );
});
