import { useEffect, useRef, useState } from "react";

const SHOW_RESULT_MS = 1600;

/**
 * Runs a task that takes time and tells its button what to show: idle, loading, success or error.
 * The task reports a failure by throwing, or by returning false when it shows its own message.
 */
export function useAction(task) {
  const [state, setState] = useState("idle");
  const timer = useRef(0);
  const busy = useRef(false);

  useEffect(() => () => clearTimeout(timer.current), []);

  async function run(...args) {
    if (busy.current) return;
    busy.current = true;
    clearTimeout(timer.current);
    setState("loading");
    let ok = false;
    try {
      ok = (await task(...args)) !== false;
    } catch (err) {
      console.error(err);
    }
    busy.current = false;
    setState(ok ? "success" : "error");
    timer.current = setTimeout(() => setState("idle"), SHOW_RESULT_MS);
  }

  return [state, run];
}
