import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateTenPercentTarget,
  REQUIRED_JSCPD_IGNORES,
  summarizeTypecastBaseline,
  validateAssetManifestConsistency,
  validateJscpdConfig,
  validateWorkspaceDependencies,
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

const MANIFEST_HEADER =
  "| Total | Needed | In Progress | Placeholder Created | Done |\n" +
  "|-------|--------|-------------|---------------------|------|\n";

test("accepts an asset manifest whose Progress Summary matches a recount of its rows", () => {
  const markdown =
    MANIFEST_HEADER +
    "| 3 | 1 | 0 | 1 | 1 |\n\n" +
    "| ASSET-001 | A | UI | Needed | spec.md | — |\n" +
    "| ASSET-002 | B | UI | Placeholder Created | spec.md | assets/source/b.aseprite |\n" +
    "| ASSET-003 | C | UI | Done | spec.md | assets/source/c.aseprite |\n";
  assert.deepEqual(validateAssetManifestConsistency(markdown), []);
});

test("reports duplicated Asset IDs and stale Progress Summary counts in the asset manifest", () => {
  const markdown =
    MANIFEST_HEADER +
    "| 90 | 76 | 0 | 14 | 0 |\n\n" +
    "| ASSET-052 | Hint Appear Pop SFX | Audio | Needed | spec.md | audio.wav |\n" +
    "| ASSET-052 | Hint Appear Pop SFX | Audio | Needed | spec.md | audio.wav |\n";
  const issues = validateAssetManifestConsistency(markdown);
  assert.ok(issues.some((issue) => issue.includes("ASSET-052") && issue.includes("single row")));
  assert.ok(issues.some((issue) => issue.includes("'Total' is stale")));
  assert.ok(issues.some((issue) => issue.includes("'Needed' is stale")));
  assert.ok(issues.some((issue) => issue.includes("'Placeholder Created' is stale")));
});

test("reports unknown asset manifest statuses", () => {
  const markdown =
    MANIFEST_HEADER +
    "| 1 | 0 | 0 | 0 | 1 |\n\n" +
    "| ASSET-001 | A | UI | Shipped-ish | spec.md | — |\n";
  const issues = validateAssetManifestConsistency(markdown);
  assert.ok(issues.some((issue) => issue.includes("unknown status 'Shipped-ish'")));
});

test("rejects malformed .jscpd.json configs without an ignore array", () => {
  assert.equal(validateJscpdConfig(null).length, 1);
  assert.equal(validateJscpdConfig({}).length, 1);
  assert.equal(validateJscpdConfig({ ignore: "**/generated/**" }).length, 1);
});

test("accepts workspace dependencies that match declared workspace package names", () => {
  const issues = validateWorkspaceDependencies([
    { path: "package.json", manifest: { name: "asteroides", dependencies: { "@arcadekernel/games": "workspace:*" } } },
    { path: "packages/core/package.json", manifest: { name: "@arcadekernel/core" } },
    { path: "packages/games/package.json", manifest: { name: "@arcadekernel/games", dependencies: { "@arcadekernel/core": "workspace:*" } } },
    { path: "packages/network/package.json", manifest: { name: "@arcadekernel/network", dependencies: { "@arcadekernel/core": "workspace:*" } } },
    { path: "server/package.json", manifest: { name: "asteroides-server", dependencies: { "@arcadekernel/network": "workspace:" } } },
  ]);
  assert.deepEqual(issues, []);
});

test("reports workspace dependencies referencing renamed or missing workspace packages", () => {
  const issues = validateWorkspaceDependencies([
    { path: "packages/core/package.json", manifest: { name: "@arcadekernel/core" } },
    {
      path: "packages/network/package.json",
      manifest: {
        name: "@arcadekernel/network",
        dependencies: { "@tiny-aster/core": "workspace:*" },
        devDependencies: { "@arcadekernel/missing": "workspace:^" },
      },
    },
  ]);
  assert.equal(issues.length, 2);
  assert.match(issues[0], /packages\/network\/package\.json.*@tiny-aster\/core/);
  assert.match(issues[1], /packages\/network\/package\.json.*@arcadekernel\/missing/);
});
