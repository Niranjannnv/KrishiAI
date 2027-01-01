import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_GLIDE, glideAfter, leaveToBrowser } from "./smoothScroll.js";

const swipe = (more = {}, event = {}) => ({ deltaX: 0, deltaY: 20, ...more, event: { type: "touchmove", touches: [1], cancelable: true, ...event } });

test("one finger that moves up or down glides", () => {
  assert.equal(leaveToBrowser(swipe(), 300), false);
  assert.equal(leaveToBrowser(swipe({ deltaY: -20 }), 300), false);
  assert.equal(leaveToBrowser(swipe({}, { type: "touchend", touches: [] }), 300), false);
});

test("zoom, pull to refresh and swipes the browser already has stay with the browser", () => {
  assert.equal(leaveToBrowser(swipe({}, { touches: [1, 2] }), 300), true);
  assert.equal(leaveToBrowser(swipe({ deltaY: -20 }), 0), true);
  assert.equal(leaveToBrowser(swipe({}, { cancelable: false }), 300), true);
});

test("the mouse wheel always glides", () => {
  assert.equal(leaveToBrowser({ deltaX: 0, deltaY: -100, event: { type: "wheel", cancelable: true } }, 0), false);
});

const finger = (speed, until = 200) => Array.from({ length: until / 20 }, (_, i) => ({ time: i * 20, place: 500 + i * 20 * speed }));

test("the page glides on at the speed of the finger", () => {
  const slow = glideAfter(finger(0.5), 190);
  const fast = glideAfter(finger(2), 190);
  assert.ok(slow > 100 && fast > slow * 3, `${slow} and ${fast}`);
  assert.ok(glideAfter(finger(-2), 190) < -400, "and back up");
  assert.ok(glideAfter(finger(50), 190) <= MAX_GLIDE);
});

test("no glide when the finger rested first, or did not move the page", () => {
  assert.equal(glideAfter(finger(2), 400), 0);
  assert.equal(glideAfter(finger(0), 190), 0);
  assert.equal(glideAfter([], 190), 0);
});

test("slow phones, with an event every 66 ms, glide too", () => {
  const places = [0, 66, 132, 198].map((time) => ({ time, place: time * 0.5 }));
  assert.ok(glideAfter(places, 264) > 100);
});
