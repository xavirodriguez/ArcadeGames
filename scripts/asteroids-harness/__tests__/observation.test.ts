import { test } from "node:test";
import assert from "node:assert/strict";
import { toroidalDelta, normalizeAngle } from "../observation";

test("toroidalDelta: same point gives zero", () => {
  const d = toroidalDelta(400, 300, 400, 300, 800, 600);
  assert.strictEqual(d.dx, 0);
  assert.strictEqual(d.dy, 0);
  assert.strictEqual(d.dist, 0);
});

test("toroidalDelta: direct distance without wrap", () => {
  const d = toroidalDelta(0, 0, 3, 4, 800, 600);
  assert.strictEqual(d.dx, 3);
  assert.strictEqual(d.dy, 4);
  assert.strictEqual(d.dist, 5);
});

test("toroidalDelta: wraps horizontally", () => {
  // From x=790 to x=10: shortest path is +20 (wrap) not -780
  const d = toroidalDelta(790, 300, 10, 300, 800, 600);
  assert.strictEqual(d.dx, 20);
  assert.strictEqual(d.dy, 0);
  assert.strictEqual(d.dist, 20);
});

test("toroidalDelta: wraps vertically", () => {
  const d = toroidalDelta(400, 590, 400, 10, 800, 600);
  assert.strictEqual(d.dx, 0);
  assert.strictEqual(d.dy, 20);
  assert.strictEqual(d.dist, 20);
});

test("toroidalDelta: wraps both axes", () => {
  const d = toroidalDelta(790, 590, 10, 10, 800, 600);
  assert.strictEqual(d.dx, 20);
  assert.strictEqual(d.dy, 20);
  assert.strictEqual(d.dist, Math.hypot(20, 20));
});

test("normalizeAngle: within range unchanged", () => {
  assert.strictEqual(normalizeAngle(0), 0);
  assert.strictEqual(normalizeAngle(Math.PI / 2), Math.PI / 2);
  assert.strictEqual(normalizeAngle(-Math.PI / 2), -Math.PI / 2);
});

test("normalizeAngle: wraps PI to -PI", () => {
  const r = normalizeAngle(Math.PI);
  assert.ok(r === -Math.PI || r === Math.PI); // boundary case
});

test("normalizeAngle: wraps 3PI to PI", () => {
  const r = normalizeAngle(3 * Math.PI);
  assert.ok(Math.abs(r - Math.PI) < 1e-10 || Math.abs(r + Math.PI) < 1e-10);
});

test("normalizeAngle: wraps -3PI to -PI", () => {
  const r = normalizeAngle(-3 * Math.PI);
  assert.ok(Math.abs(r - Math.PI) < 1e-10 || Math.abs(r + Math.PI) < 1e-10);
});

test("normalizeAngle: large positive", () => {
  const r = normalizeAngle(100 * Math.PI + 0.5);
  assert.ok(Math.abs(r - 0.5) < 1e-10);
});

test("normalizeAngle: large negative", () => {
  const r = normalizeAngle(-100 * Math.PI - 0.5);
  assert.ok(Math.abs(r + 0.5) < 1e-10);
});