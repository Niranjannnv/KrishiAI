import assert from "node:assert/strict";
import test from "node:test";
import { coverCrop } from "./coverCrop.js";

test("a tall screen cuts the sides of a wide camera picture", () => {
  assert.deepEqual(coverCrop(1920, 1080, 390, 780), { x: 690, y: 0, width: 540, height: 1080 });
});

test("a wide screen cuts the top and bottom of a tall camera picture", () => {
  assert.deepEqual(coverCrop(1080, 1920, 1000, 500), { x: 0, y: 690, width: 1080, height: 540 });
});

test("the same shape keeps the whole picture", () => {
  assert.deepEqual(coverCrop(1280, 720, 640, 360), { x: 0, y: 0, width: 1280, height: 720 });
});
