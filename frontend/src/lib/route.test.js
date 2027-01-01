import assert from "node:assert/strict";
import { test } from "node:test";
import { ADMIN, CODE, FARM, HOME, SIGN_IN, TITLES, pageOf, sendTo, stepsIn } from "./route.js";

test("every address opens its own page", () => {
  for (const path of [HOME, SIGN_IN, CODE, FARM, ADMIN]) assert.equal(pageOf({ pathname: path }), path);
  assert.equal(pageOf({ pathname: "/sign-in/" }), SIGN_IN);
  assert.equal(pageOf({ pathname: "/", hash: "#/admin" }), ADMIN);
  assert.equal(pageOf({ pathname: "/", hash: "#crops" }), HOME);
  assert.equal(pageOf({ pathname: "/nothing" }), HOME);
});

test("every page has its own title", () => {
  const titles = [HOME, SIGN_IN, CODE, FARM, ADMIN].map((path) => TITLES[path]);
  assert.ok(titles.every(Boolean));
  assert.equal(new Set(titles).size, titles.length);
});

test("the farm page needs a sign-in", () => {
  assert.equal(sendTo(FARM, false), SIGN_IN);
  assert.equal(sendTo(FARM, true), null);
});

test("a signed-in farmer opens the site on the farm page, but can go back to the front page", () => {
  assert.equal(sendTo(HOME, true, true), FARM);
  assert.equal(sendTo(HOME, true), null);
  assert.equal(sendTo(ADMIN, false, true), null);
});

test("sign-in counts its steps back to the page before it", () => {
  const first = stepsIn(HOME, 0, SIGN_IN);
  assert.equal(first, 1);
  assert.equal(stepsIn(SIGN_IN, first, CODE), 2);
  assert.equal(stepsIn(SIGN_IN, 0, CODE), 1); // sign-in was opened directly
  assert.equal(stepsIn(CODE, 2, HOME), 0);
});
