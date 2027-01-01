import assert from "node:assert/strict";
import { test } from "node:test";
import { FADE, SCENES, SHOW, sceneAt } from "./fieldScenes.ts";

test("a photo fades into the next one, and after the last the first comes again", () => {
  assert.deepEqual(sceneAt(0), { now: 0, next: 1, age: 0, fade: 0 });
  assert.equal(sceneAt(SHOW - FADE).fade, 0);
  assert.ok(Math.abs(sceneAt(SHOW - FADE / 2).fade - 0.5) < 1e-9);
  assert.equal(sceneAt(SHOW * SCENES.length).now, 0);
});

test("a photo goes on moving from the same place when its fade is over", () => {
  const before = sceneAt(SHOW - 0.0001);
  assert.ok(Math.abs(before.fade * FADE - sceneAt(SHOW).age) < 0.001);
  assert.equal(before.next, sceneAt(SHOW).now);
});
