import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { decodePng, diffPngBuffers, encodePngRgba } from "../e2e/helpers/pngDiff";

test("encodePngRgba and decodePng round-trip pixels identically", () => {
  const rgba = new Uint8Array([
    10, 20, 30, 255,
    40, 50, 60, 255,
    70, 80, 90, 255,
    100, 110, 120, 255,
  ]);
  const png = encodePngRgba(2, 2, rgba);
  const decoded = decodePng(png);
  assert.equal(decoded.width, 2);
  assert.equal(decoded.height, 2);
  assert.deepEqual(Array.from(decoded.data), Array.from(rgba));
});

test("diffPngBuffers detects exact matches and changed pixel bounding boxes with diff image", () => {
  const baseRgba = new Uint8Array(4 * 4 * 4).fill(255);
  const changedRgba = new Uint8Array(baseRgba);
  // Mutate pixel (2, 1)
  const idx = (1 * 4 + 2) * 4;
  changedRgba[idx] = 0;
  changedRgba[idx + 1] = 100;

  const basePng = encodePngRgba(4, 4, baseRgba);
  const changedPng = encodePngRgba(4, 4, changedRgba);

  const same = diffPngBuffers(basePng, basePng);
  assert.equal(same.dimensionMismatch, false);
  assert.equal(same.changedPixels, 0);
  assert.equal(same.diffPng, null);
  assert.equal(same.boundingBox, null);

  const diff = diffPngBuffers(basePng, changedPng);
  assert.equal(diff.dimensionMismatch, false);
  assert.equal(diff.changedPixels, 1);
  assert.equal(diff.maxChannelDelta, 255);
  assert.deepEqual(diff.boundingBox, { minX: 2, minY: 1, maxX: 2, maxY: 1 });
  assert.ok(diff.diffPng !== null);

  const decodedDiff = decodePng(diff.diffPng!);
  assert.equal(decodedDiff.width, 4);
  assert.equal(decodedDiff.height, 4);
  assert.equal(decodedDiff.data[idx], 255);
  assert.equal(decodedDiff.data[idx + 1], 42);
  assert.equal(decodedDiff.data[idx + 2], 109);
});

test("diffPngBuffers reports dimension mismatches and decodes committed OutRun baseline PNGs", () => {
  const straightPath = path.resolve("docs/outrun-baseline/straight.png");
  const afterWrapPath = path.resolve("docs/outrun-baseline/after-wrap-start.png");
  const straight = fs.readFileSync(straightPath);
  const afterWrap = fs.readFileSync(afterWrapPath);

  const selfDiff = diffPngBuffers(straight, straight);
  assert.equal(selfDiff.changedPixels, 0);
  assert.equal(selfDiff.expectedWidth, 1280);

  const mismatch = diffPngBuffers(straight, afterWrap);
  assert.equal(mismatch.dimensionMismatch, true);
  assert.equal(mismatch.diffPng, null);
});
