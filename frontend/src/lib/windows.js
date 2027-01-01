import { useEffect, useRef } from "react";

/**
 * While a window (camera, report, checking) is open, the browser's history has one more step.
 * So Back closes the window and does not leave the page.
 */
export function makeWindows(history) {
  const open = [];
  const sync = () => {
    const marked = Boolean(history.state?.window);
    if (open.length && !marked) history.pushState({ ...history.state, window: true }, "");
    if (!open.length && marked) history.back();
  };
  // Later, because one window often opens in the same moment as another one closes
  const later = () => setTimeout(sync, 0);
  return {
    add(close) {
      open.push(close);
      later();
      return () => {
        const at = open.indexOf(close);
        if (at >= 0) open.splice(at, 1);
        later();
      };
    },
    /** Call it on popstate. */
    back() {
      if (open.length && !history.state?.window) open.pop()();
      later();
    },
  };
}

let windows = null;
function shared() {
  if (!windows) {
    windows = makeWindows(window.history);
    window.addEventListener("popstate", () => windows.back());
  }
  return windows;
}

/** Back closes this window while `open` is true. */
export function useBackCloses(open, onClose) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => (open ? shared().add(() => close.current()) : undefined), [open]);
}
