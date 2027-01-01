import assert from "node:assert/strict";
import { test } from "node:test";
import { FLY, SCENES, momentAt } from "./dotStory.ts";

const LEAF = FLY + SCENES[0].hold;

test("the dots fly first, then the leaf is scanned, then it is treated", () => {
  assert.equal(momentAt(0).fly, 0);
  assert.ok(momentAt(FLY).scan < 0);
  const during = momentAt(FLY + 1.5);
  assert.ok(during.scan > 0 && during.scan < 1);
  assert.equal(during.caption, "Scan a leaf");
  const after = momentAt(LEAF - 0.1);
  assert.ok(after.scan > 1);
  assert.equal(after.caption, "Treat it early");
});

test("every scene comes once, and then the story starts again", () => {
  let end = 0;
  SCENES.forEach((scene, i) => {
    assert.equal(momentAt(end + 0.01).scene, i);
    end += FLY + scene.hold;
  });
  assert.equal(momentAt(end + 0.01).scene, 0);
});
