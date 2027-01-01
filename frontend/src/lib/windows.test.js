import assert from "node:assert/strict";
import { test } from "node:test";
import { makeWindows } from "./windows.js";

const wait = () => new Promise((done) => setTimeout(done, 5));

/** A small copy of the browser's history. */
function makeHistory() {
  const steps = [null];
  let at = 0;
  const history = {
    onpop: () => {},
    get state() { return steps[at]; },
    get length() { return at + 1; },
    pushState(state) { steps.splice(++at, Infinity, state); },
    back() { setTimeout(() => { at--; history.onpop(); }, 0); },
  };
  return history;
}

test("Back closes the window and stays on the page", async () => {
  const history = makeHistory();
  const windows = makeWindows(history);
  history.onpop = () => windows.back();
  let closed = 0;
  windows.add(() => closed++);
  await wait();
  assert.equal(history.length, 2);
  history.back();
  await wait();
  assert.deepEqual([closed, history.length], [1, 1]);
});

test("closing with the button leaves no extra step", async () => {
  const history = makeHistory();
  const windows = makeWindows(history);
  history.onpop = () => windows.back();
  const remove = windows.add(() => assert.fail("it is closed already"));
  await wait();
  remove();
  await wait();
  assert.equal(history.length, 1);
});

test("one window after another needs only one step", async () => {
  const history = makeHistory();
  const windows = makeWindows(history);
  history.onpop = () => windows.back();
  const remove = windows.add(() => {});
  await wait();
  remove();
  let closed = 0;
  windows.add(() => closed++);
  await wait();
  assert.equal(history.length, 2);
  history.back();
  await wait();
  assert.deepEqual([closed, history.length], [1, 1]);
});
