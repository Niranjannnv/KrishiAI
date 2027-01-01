import Lenis from "lenis";
import { useEffect } from "react";

/** Zoom with two fingers, pull to refresh, and sideways swipes that have begun are the browser's work. */
export function leaveToBrowser({ deltaY, event }, scrolled) {
  if (!event.type.startsWith("touch")) return false;
  if (event.touches.length > 1) return true;
  if (event.type !== "touchmove") return false;
  return !event.cancelable || (deltaY < 0 && scrolled <= 0);
}

const GLIDE = 0.045; // the part of the way left that one frame takes, so smaller is longer
export const MAX_GLIDE = 2400;

/**
 * How far the page glides on, in px, when the finger leaves. `places` says where the page was during the swipe.
 * The distance is chosen so that the glide starts at exactly the speed of the finger.
 */
export function glideAfter(places, now) {
  const recent = places.filter(({ time }) => now - time < 160); // slow phones send few events
  if (recent.length < 2 || now - recent.at(-1).time > 100) return 0; // the finger rested before it left
  const [first, last] = [recent[0], recent.at(-1)];
  const speed = (last.place - first.place) / (last.time - first.time || 1); // px in one millisecond
  if (Math.abs(speed) < 0.08) return 0;
  return Math.max(-MAX_GLIDE, Math.min(MAX_GLIDE, (speed * 1000) / (60 * GLIDE)));
}

/** Makes the page glide after the mouse wheel and after a finger. */
export function makeSmoothScroll(options) {
  let places = [];
  let before = 0; // the time of the last touch event: its move is done by the time of the next one
  const smooth = new Lenis({
    lerp: 0.085,
    syncTouch: true, // the page stays under the finger
    // Open windows and boxes with their own scroll bar keep their normal scroll
    prevent: (node) => node.tagName === "DIALOG" || node.tagName === "SELECT" || node.tagName === "TEXTAREA",
    allowNestedScroll: true,
    virtualScroll(data) {
      const { type, timeStamp } = data.event;
      if (type === "touchstart") places = [];
      else if (type.startsWith("touch")) places.push({ time: before, place: smooth.targetScroll });
      before = timeStamp;
      if (type === "touchend") {
        // Lenis reads the speed from the last frame only, which is often zero, so the glide is made here
        const far = glideAfter(places, timeStamp);
        places = [];
        if (far) smooth.scrollTo(smooth.targetScroll + far, { programmatic: false, lerp: GLIDE });
        return false;
      }
      return !leaveToBrowser(data, window.scrollY);
    },
    ...options,
  });
  return smooth;
}

/** Smooth scroll for a whole page. Put it beside the page. */
export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const smooth = makeSmoothScroll({ autoRaf: true });
    return () => smooth.destroy();
  }, []);
  return null;
}
