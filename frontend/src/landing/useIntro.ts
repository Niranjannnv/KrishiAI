import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { isLoaderOpen } from "../lib/loader.js";
import { useCallback, useRef, type RefObject } from "react";

const LETTER_GAP = 0.035;
const LETTER_TIME = 0.6;

/** The letters rise in one by one, then the rest fades in. Returns the start function. */
export function useIntro(root: RefObject<HTMLElement | null>) {
  const timeline = useRef<gsap.core.Timeline | null>(null);
  useGSAP(
    () => {
      if (!document.documentElement.classList.contains("moving")) return;
      // Only when the site opens. Coming back from sign-in, the text is simply there.
      if (!isLoaderOpen()) return;
      gsap.set("[data-intro]", { opacity: 0 });

      const letters = gsap.utils.toArray<HTMLElement>(".letter");
      gsap.set(letters, { opacity: 0 });
      const intro = gsap.timeline({ paused: true });
      intro.fromTo(
        letters,
        { yPercent: 45, opacity: 0 },
        { yPercent: 0, opacity: 1, duration: LETTER_TIME, stagger: LETTER_GAP, ease: "power3.out" }
      );
      const start = letters.length * LETTER_GAP;
      intro.to("[data-intro='late']", { opacity: 1, duration: 0.5, stagger: 0.06, ease: "power1.out" }, start + 0.15);
      timeline.current = intro;
    },
    { scope: root }
  );
  return useCallback(() => void timeline.current?.play(), []);
}
