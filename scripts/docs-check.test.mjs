import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateTenPercentTarget,
  REQUIRED_JSCPD_IGNORES,
  summarizeTypecastBaseline,
  validateJscpdConfig,
} from "./docs-check-metrics.mjs";

test("summarizes the three independent typecast categories without merging them", () => {
  const result = summarizeTypecastBaseline({
    "src/first.ts": { anyCount: 2, unknownCount: 1, neverCount: 3, total: 6 },
    "src/second.ts": { anyCount: 0, unknownCount: 4, neverCount: 0, total: 4 },
    "src/third.ts": { anyCount: 0, unknownCount: 0, neverCount: 2, total: 2 },
  });
  assert.deepEqual(result, { any: 2, unknown: 5, never: 5, anyUnknown: 7, all: 12, filesWithAnyUnknown: 2, filesWithNever: 2 });
});

test("rejects baseline files whose recorded total does not equal all categories", () => {
  assert.throws(() => summarizeTypecastBaseline({
    "src/regression.ts": { anyCount: 2, unknownCount: 1, neverCount: 3, total: 3 },
  }), /total mismatch/);
});

test("rejects negative category counts", () => {
  assert.throws(() => summarizeTypecastBaseline({
    "src/invalid.ts": { anyCount: -1, unknownCount: 0, neverCount: 0, total: -1 },
  }), /Invalid anyCount/);
});

test("calculates historical 10% reduction targets by flooring the permitted maximum", () => {
  assert.equal(calculateTenPercentTarget(832), 748);
  assert.equal(calculateTenPercentTarget(1545), 1390);
  assert.equal(calculateTenPercentTarget(461), 414);
  assert.equal(calculateTenPercentTarget(0), 0);
});

test("accepts a .jscpd.json config containing all required exclusions", () => {
  assert.deepEqual(validateJscpdConfig({ ignore: [...REQUIRED_JSCPD_IGNORES, "**/node_modules/**"] }), []);
});

test("reports missing generated-file exclusions in .jscpd.json", () => {
  const issues = validateJscpdConfig({
    ignore: ["**/dist/**", "**/__tests__/**", "**/*.test.ts"],
  });
  assert.equal(issues.length, 2);
  assert.match(issues[0], /\*\*\/generated\/\*\*/);
  assert.match(issues[1], /\*\*\/\*\.generated\.ts/);
});

test("rejects malformed .jscpd.json configs without an ignore array", () => {
  assert.equal(validateJscpdConfig(null).length, 1);
  assert.equal(validateJscpdConfig({}).length, 1);
  assert.equal(validateJscpdConfig({ ignore: "**/generated/**" }).length, 1);
});
