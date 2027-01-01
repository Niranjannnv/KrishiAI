import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { SAMPLES, answerCheck, createCheck, explain } from "./demo.js";

const brownSpot = SAMPLES.find((s) => s.id === "brown-spot");

test("every sample has its photo", () => {
  for (const s of SAMPLES) assert.ok(existsSync(new URL(`../public${s.image}`, import.meta.url)), s.image);
});

test("a new photo is not confirmed and waits for an officer", () => {
  for (const s of SAMPLES) {
    const check = createCheck(s);
    assert.equal(check.status, "pending_officer");
    assert.match(check.problem, /not confirmed yet/);
    assert.ok(check.choices.includes(s.expertLabel));
  }
});

test("the officer's different answer replaces the AI's guess and its advice", () => {
  const done = answerCheck(createCheck(brownSpot), "Brown Spot");
  assert.equal(done.status, "officer_resolved");
  assert.equal(done.problem, "Brown Spot");
  assert.equal(done.reason, "");
  assert.deepEqual(done.remedies, []);
  assert.match(explain(brownSpot, "Brown Spot"), /AI was wrong/);
});

test("the same answer keeps the advice", () => {
  const sample = SAMPLES.find((s) => s.id === "blast");
  const done = answerCheck(createCheck(sample), "Blast");
  assert.ok(done.remedies.length > 0);
  assert.match(explain(sample, "Blast"), /agreed with the AI/);
});

test("a visitor who picks another answer is told the experts' label", () => {
  assert.match(explain(brownSpot, "Blast"), /labelled this leaf Brown Spot/);
});

test("the demo never shows a medicine or names an AI product", () => {
  const all = JSON.stringify(SAMPLES.flatMap((s) => [createCheck(s), answerCheck(createCheck(s), s.expertLabel)]));
  assert.doesNotMatch(all, /tricyclazole|mancozeb|approved_medicine|gemini-/i);
});
