import Lenis from "lenis";
import { useEffect } from "react";

/** Makes the mouse wheel glide. Fingers already scroll smoothly, so touch is left to the phone. */
export const makeSmoothScroll = (options) =>
  new Lenis({
    lerp: 0.085,
    // Open windows and boxes with their own scroll bar keep their normal scroll
    prevent: (node) => node.tagName === "DIALOG" || node.tagName === "SELECT" || node.tagName === "TEXTAREA",
    allowNestedScroll: true,
    ...options,
  });

/** Smooth scroll for a whole page. Put it beside the page. */
export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const smooth = makeSmoothScroll({ autoRaf: true });
    return () => smooth.destroy();
  }, []);
  return null;
}
