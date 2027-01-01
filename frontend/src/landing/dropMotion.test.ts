import assert from "node:assert/strict";
import { test } from "node:test";
import { makeMotion, move, touchWater } from "./dropMotion.ts";

const run = (m: ReturnType<typeof makeMotion>, seconds: number, each = () => {}) => {
  for (let t = 0; t < seconds; t += 1 / 60) {
    move(m, 1 / 60);
    each();
  }
};

test("the big drop falls in fast, goes flat, and swings back", () => {
  const m = makeMotion();
  run(m, 0.75);
  assert.ok(m.landed, "it lands within 0.75 seconds");
  let low = 1;
  run(m, 0.5, () => (low = Math.min(low, m.stretch)));
  assert.ok(low < 0.88, `it must go flat: ${low}`);
  m.drip.wait = 99;
  run(m, 5);
  assert.ok(Math.abs(m.y) < 0.02 && Math.abs(m.stretch - 1) < 0.03 && Math.abs(m.spread - 1) < 0.02, "it comes to rest");
});

test("drips hit the top and make a ripple, again and again", () => {
  const m = makeMotion();
  let hits = 0;
  let before = 99;
  run(m, 12, () => {
    if (m.age < before && before > 0.2 && m.landed) {
      hits++;
      if (hits > 1) assert.ok(m.hit[1] > 0.8 && m.ripple > 0.5);
    }
    before = m.age;
  });
  assert.ok(hits >= 3, `${hits} hits`);
});

test("long pauses and hard presses never break the shape", () => {
  const m = makeMotion();
  for (let i = 0; i < 200; i++) {
    touchWater(m, Math.sin(i) * 3, Math.cos(i), 1);
    move(m, 5, { x: 0.4, y: -0.4 });
    assert.ok([m.x, m.y, m.stretch, m.spread, ...m.hit].every(Number.isFinite));
    assert.ok(m.stretch >= 0.72 && m.stretch <= 1.35 && m.ripple <= 1);
  }
});
