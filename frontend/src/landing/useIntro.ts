import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useCallback, useRef, type RefObject } from "react";

const LETTER_GAP = 0.035;
const LETTER_TIME = 0.35;

/** Pixel letters come in one by one, each finished line turns into the white sans, then the rest fades in. Returns a start function, which resolves when the letters are done. */
export function useIntro(root: RefObject<HTMLElement | null>) {
  const timeline = useRef<gsap.core.Timeline | null>(null);
  const lettersDone = useRef<(() => void) | null>(null);
  useGSAP(
    () => {
      if (!document.documentElement.classList.contains("moving")) return;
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
      intro.call(() => lettersDone.current?.(), [], start + LETTER_TIME + 0.1);
      timeline.current = intro;
    },
    { scope: root }
  );
  return useCallback(
    () =>
      new Promise<void>((done) => {
        if (!timeline.current) return done();
        lettersDone.current = done;
        timeline.current.play();
      }),
    []
  );
}
