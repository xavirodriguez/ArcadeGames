import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  findCoreBarrelViolations,
  findInternalEntryViolations,
  findPublicBarrelViolations
} from "./check-core-barrel";

const INDEX_FILE = "packages/core/src/index.ts";
const INTERNAL_FILE = "packages/core/src/internal.ts";

test("accepts explicit public exports for EntityBuilder and GamePresentationShell", () => {
  const violations = findPublicBarrelViolations({
    file: INDEX_FILE,
    text: `
export { EntityBuilder, createEntityBuilder } from "./ecs/EntityBuilder";
export { GamePresentationShell, calculateScreenConfig } from "./runtime/GamePresentationShell";
export type { GamePresentationShellOptions } from "./runtime/GamePresentationShell";
export * from "./ecs/World";
export * from "./physics/collision/BroadPhase";
`
  });
  assert.deepEqual(violations, []);
});

test("flags wildcard re-export from internal ComponentCloner module", () => {
  const violations = findPublicBarrelViolations({
    file: INDEX_FILE,
    text: `export * from "./ecs/ComponentCloner";`
  });
  assert.equal(violations.length, 1);
  assert.match(violations[0].detail, /internal module '\.\/ecs\/ComponentCloner'/);
});

test("flags wildcard re-export from storage barrel and storage submodule", () => {
  const violations = findPublicBarrelViolations({
    file: INDEX_FILE,
    text: `
export * from "./ecs/storage";
export * from "./ecs/storage/MapStorage.ts";
`
  });
  assert.equal(violations.length, 2);
  assert.ok(violations.every((violation) => /internal module/.test(violation.detail)));
});

test("flags named re-export of SnapshotInternalAccess", () => {
  const violations = findPublicBarrelViolations({
    file: INDEX_FILE,
    text: `export { InternalWorldAccess } from "./snapshots/SnapshotInternalAccess";`
  });
  assert.ok(violations.length >= 1);
  assert.ok(violations.some((violation) => /SnapshotInternalAccess/.test(violation.detail)));
});

test("flags named re-exports of every forbidden internal identifier", () => {
  const identifiers = [
    "ComponentCloner",
    "ComponentStorage",
    "MapStorage",
    "SparseSetStorage",
    "createBuilderInstance",
    "bindWindowResizeListener",
    "unbindWindowResizeListener",
    "InternalWorldAccess"
  ];
  for (const identifier of identifiers) {
    const violations = findPublicBarrelViolations({
      file: INDEX_FILE,
      text: `export { ${identifier} } from "./some/other/module";`
    });
    assert.equal(violations.length, 1, `expected ${identifier} to be flagged`);
    assert.match(violations[0].detail, new RegExp(identifier));
  }
});

test("flags aliasing an internal symbol under a public-looking name", () => {
  const violations = findPublicBarrelViolations({
    file: INDEX_FILE,
    text: `export { createBuilderInstance as makeBuilder } from "./ecs/EntityBuilder";`
  });
  assert.equal(violations.length, 1);
  assert.match(violations[0].detail, /createBuilderInstance/);
});

test("flags wildcard and namespace re-exports from mixed public/internal modules", () => {
  const wildcard = findPublicBarrelViolations({
    file: INDEX_FILE,
    text: `export * from "./ecs/EntityBuilder";`
  });
  assert.equal(wildcard.length, 1);
  assert.match(wildcard[0].detail, /Wildcard re-export 'export \* from "\.\/ecs\/EntityBuilder"'/);

  const namespace = findPublicBarrelViolations({
    file: INDEX_FILE,
    text: `export * as shell from "./runtime/GamePresentationShell";`
  });
  assert.equal(namespace.length, 1);
  assert.match(namespace[0].detail, /Namespace re-export from '\.\/runtime\/GamePresentationShell'/);
});

test("accepts the allowlisted internal entry", () => {
  const violations = findInternalEntryViolations({
    file: INTERNAL_FILE,
    text: `export { createBuilderInstance } from "./ecs/EntityBuilder";`
  });
  assert.deepEqual(violations, []);
});

test("flags wildcard and namespace exports in the internal entry", () => {
  const wildcard = findInternalEntryViolations({
    file: INTERNAL_FILE,
    text: `export * from "./ecs/EntityBuilder";`
  });
  assert.equal(wildcard.length, 1);
  assert.match(wildcard[0].detail, /wildcard export/);

  const namespace = findInternalEntryViolations({
    file: INTERNAL_FILE,
    text: `export * as builders from "./ecs/EntityBuilder";`
  });
  assert.equal(namespace.length, 1);
  assert.match(namespace[0].detail, /namespace export/);
});

test("flags any symbol outside the internal allowlist", () => {
  const violations = findInternalEntryViolations({
    file: INTERNAL_FILE,
    text: `
export { createBuilderInstance, EntityBuilder } from "./ecs/EntityBuilder";
`
  });
  assert.equal(violations.length, 1);
  assert.match(violations[0].detail, /'EntityBuilder'.*allowlist/);
});

test("flags exported declarations and aliases outside the allowlist", () => {
  const declared = findInternalEntryViolations({
    file: INTERNAL_FILE,
    text: `export function helper(): void {}`
  });
  assert.equal(declared.length, 1);
  assert.match(declared[0].detail, /'helper'.*allowlist/);

  const aliased = findInternalEntryViolations({
    file: INTERNAL_FILE,
    text: `export { createBuilderInstance as other } from "./ecs/EntityBuilder";`
  });
  assert.equal(aliased.length, 1);
  assert.match(aliased[0].detail, /'other'.*allowlist/);
});

test("combines public barrel and internal entry checks", () => {
  const violations = findCoreBarrelViolations(
    {
      file: INDEX_FILE,
      text: `export * from "./ecs/ComponentCloner";`
    },
    {
      file: INTERNAL_FILE,
      text: `export { createBuilderInstance, MapStorage } from "./ecs/EntityBuilder";`
    }
  );
  assert.equal(violations.length, 2);
});
