import assert from "node:assert/strict";
import { test } from "node:test";
import { headlineTiming } from "./lib/headline.js";
import { activeStep, dayAmount } from "./lib/scrollMath.js";

test("the background changes only while no text is on the screen", () => {
  const [textBottom, heroEnd, screen] = [620, 1800, 900];
  assert.equal(dayAmount(0, textBottom, heroEnd, screen), 0);
  assert.equal(dayAmount(textBottom, textBottom, heroEnd, screen), 0);
  assert.equal(dayAmount(760, textBottom, heroEnd, screen), 0.5);
  assert.equal(dayAmount(heroEnd - screen, textBottom, heroEnd, screen), 1);
});

test("the pinned section goes through every step, forward and back", () => {
  const at = (y) => activeStep(y, 1000, 800, 4);
  assert.deepEqual([900, 1000, 1200, 1400, 1600, 1800, 5000].map(at), [0, 0, 1, 2, 3, 3, 3]);
  assert.equal(activeStep(500, 1000, 0, 4), 0);
});

test("the headline is complete and in place before the sentence and button finish", () => {
  const text = "Protect your crops with instant AI care & local weather rules.";
  const words = headlineTiming(text);
  assert.equal(words.map((w) => w.map((l) => l.letter).join("")).join(" "), text);
  assert.equal(words[0][1].delay - words[0][0].delay, 30);
  assert.ok(Math.max(...words.flat().map((l) => l.delay)) + 360 <= 1200);
});
