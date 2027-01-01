import assert from "node:assert/strict";
import { test } from "node:test";
import { cardPose, makePose, wrap } from "./spiral.ts";

test("a place on the loop always stays between 0 and 1", () => {
  assert.equal(wrap(1.25), 0.25);
  assert.equal(wrap(-0.25), 0.75);
  assert.equal(wrap(3), 0);
});

test("the jump from the end of the loop to its start cannot be seen", () => {
  const start = cardPose(0, 1, makePose());
  assert.equal(start.scale, 0);
  assert.equal(start.light, 0);
  // The camera sees about 2.2 units below the middle there, and a card is 2.4 tall
  assert.ok(cardPose(0.999, 1, makePose()).position.y < -5);
  assert.ok(cardPose(0.999, 0, makePose()).scale < 0.01);
});

test("cards get closer and brighter along the whole curve", () => {
  let last = cardPose(0, 1, makePose());
  for (let u = 0.05; u <= 1; u += 0.05) {
    const pose = cardPose(u, 1, makePose());
    assert.ok(pose.position.z > last.position.z);
    assert.ok(pose.light >= last.light);
    last = pose;
  }
});
