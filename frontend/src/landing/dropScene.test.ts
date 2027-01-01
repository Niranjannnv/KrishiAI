import assert from "node:assert/strict";
import { test } from "node:test";
import { FADE, HALF, PHOTOS, SHOW, photoAt, placeDrop } from "./dropScene.ts";

test("the photos follow each other without a jump", () => {
  assert.deepEqual(photoAt(0), { now: 0, next: 1, fade: 0 });
  assert.ok(Math.abs(photoAt(SHOW - FADE / 2).fade - 0.5) < 1e-9);
  assert.ok(photoAt(SHOW - 0.001).fade > 0.99);
  assert.deepEqual(photoAt(SHOW), { now: 1, next: 2, fade: 0 });
  assert.equal(photoAt(SHOW * PHOTOS.length).now, 0);
});

test("the drop stays on the screen and beside the card on laptops", () => {
  const radius = 1.45;
  for (const [width, height] of [[1024, 600], [1366, 670], [1920, 1080], [2560, 1080]]) {
    const { x, scale } = placeDrop(width, height);
    const px = height / (2 * HALF);
    const middle = width / 2 + x * px;
    assert.ok(middle - radius * scale * px > Math.max(0, (width - 1600) / 2) + 440, `${width}: over the card`);
    assert.ok(middle + radius * scale * px < width, `${width}: off the screen`);
  }
  for (const [width, height] of [[320, 504], [390, 780], [820, 1180]]) {
    const { x, y, scale } = placeDrop(width, height);
    assert.equal(x, 0);
    assert.ok(y + radius * scale < HALF, `${width}: cut off at the top`);
    assert.ok(radius * scale < (HALF * width) / height, `${width}: wider than the screen`);
  }
});
