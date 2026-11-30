import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const [rootManifest, coreManifest, networkManifest, ciWorkflow, sentinelWorkflow] =
  await Promise.all([
    readJson("package.json"),
    readJson("packages/core/package.json"),
    readJson("packages/network/package.json"),
    readText(".github/workflows/ci.yml"),
    readText(".github/workflows/ecs-sentinel.yml"),
  ]);

async function readJson(relativePath) {
  return JSON.parse(await readFile(path.join(rootDir, relativePath), "utf8"));
}

async function readText(relativePath) {
  return readFile(path.join(rootDir, relativePath), "utf8");
}

function blockBetween(source, start, end) {
  const startIndex = source.indexOf(start);
  assert.notEqual(startIndex, -1, `Missing section: ${start}`);
  const endIndex = source.indexOf(end, startIndex + start.length);
  assert.notEqual(endIndex, -1, `Missing section boundary: ${end}`);
  return source.slice(startIndex, endIndex);
}

test("sprites:ci validates artifacts/catalog and lints root-owned files without rerunning Jest", () => {
  const command = rootManifest.scripts["sprites:ci"];

  assert.match(command, /sprites:build -- --check/);
  assert.match(command, /sprites:validate/);
  assert.match(command, /pnpm exec eslint/);
  assert.doesNotMatch(command, /\bjest\b/i);
  assert.doesNotMatch(command, /packages\/core\//);
});

test("CI owns workspace build, Core tests and the complete game test suite", () => {
  assert.match(ciWorkflow, /pnpm run check:ci-ownership/);
  assert.match(ciWorkflow, /pnpm run sprites:ci/);
  assert.match(ciWorkflow, /pnpm exec turbo run build/);
  assert.match(ciWorkflow, /pnpm exec turbo run test --continue/);
  assert.match(ciWorkflow, /pnpm run test:games:ci/);
  assert.equal(coreManifest.scripts.test, "pnpm exec jest");
  assert.equal(typeof coreManifest.scripts.build, "string");
  assert.equal(typeof networkManifest.scripts.build, "string");
  assert.match(rootManifest.scripts["test:games:ci"], /jest --runInBand src\/games/);
});

test("Sentinel keeps determinism and structural-mutation AST checks on PRs", () => {
  const scopeTest = blockBetween(
    sentinelWorkflow,
    "      - name: Test AST determinism-linter scope",
    "      - name: 3. Run AST Determinism Linter (ts-morph)",
  );
  const astLinter = blockBetween(
    sentinelWorkflow,
    "      - name: 3. Run AST Determinism Linter (ts-morph)",
    "      - name: 4. Run StoryGraph & Semantic Linter",
  );

  assert.doesNotMatch(scopeTest, /^\s*if:/m);
  assert.doesNotMatch(astLinter, /^\s*if:/m);
  assert.match(astLinter, /scripts\/ast-determinism-linter\.ts/);
});

test("Sentinel delegates duplicate Core tests/build on PRs but retains both for full runs", () => {
  const mutationTests = blockBetween(
    sentinelWorkflow,
    "      - name: 4. Run Core Mutation Guard Unit Tests (scheduled/manual only)",
    "      - name: Upload JSCPD clone report",
  );
  const coreNetworkBuild = blockBetween(
    sentinelWorkflow,
    "  core-network-build:",
    "  sentinel-report:",
  );

  assert.match(mutationTests, /if: github\.event_name != 'pull_request'/);
  assert.match(mutationTests, /pnpm --filter @tiny-aster\/core test/);
  assert.match(coreNetworkBuild, /if: github\.event_name != 'pull_request'/);
  assert.match(coreNetworkBuild, /pnpm --filter @tiny-aster\/core --filter @tiny-aster\/network build/);
  assert.match(sentinelWorkflow, /schedule:/);
  assert.match(sentinelWorkflow, /workflow_dispatch:/);
  assert.match(sentinelWorkflow, /Delegado a CI \(suite Jest completa de Core\)/);
  assert.match(sentinelWorkflow, /Delegado a CI \(build completo de Turborepo\)/);
}
