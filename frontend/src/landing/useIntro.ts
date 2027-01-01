import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { isLoaderOpen } from "../lib/loader.js";
import { useCallback, useRef, type RefObject } from "react";

const LETTER_GAP = 0.035;
const LETTER_TIME = 0.35;

/** Pixel letters come in one by one, each finished line turns into the white sans, then the rest fades in. Returns the start function. */
export function useIntro(root: RefObject<HTMLElement | null>) {
  const timeline = useRef<gsap.core.Timeline | null>(null);
  useGSAP(
    () => {
      if (!document.documentElement.classList.contains("moving")) return;
      // Only when the site opens. Coming back from sign-in, the text is simply there.
      if (!isLoaderOpen()) return void gsap.set(".letters", { autoAlpha: 0 });
      gsap.set("[data-intro]", { opacity: 0 });

      const intro = gsap.timeline({ paused: true });
      let start = 0;
      for (const line of gsap.utils.toArray<HTMLElement>(".line")) {
        const letters = line.querySelectorAll(".letters > span");
        intro.from(
          letters,
          { y: 12, scale: 0.6, opacity: 0, duration: LETTER_TIME, stagger: LETTER_GAP, ease: "power3.out" },
          start
        );
        start += letters.length * LETTER_GAP;
        intro.to(line.querySelector(".letters"), { autoAlpha: 0, duration: 0.15 }, start + LETTER_TIME - 0.1);
        intro.to(line.querySelector(".line-text"), { opacity: 1, duration: 0.15 }, "<");
      }
      intro.to("[data-intro='late']", { opacity: 1, duration: 0.5, stagger: 0.06, ease: "power1.out" }, start + 0.15);
      timeline.current = intro;
    },
    { scope: root }
  );
  return useCallback(() => void timeline.current?.play(), []);
}
