import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import type { RefObject } from "react";
import { motion } from "@/lib/motion";

const LETTER_GAP = 0.035;
const LETTER_TIME = 0.35;

/** The cards open from a deck into the fan. Runs once the pictures are ready. */
export function openFan() {
  gsap.fromTo(motion, { spread: 0 }, { spread: 1, duration: 2, ease: "expo.out" });
  gsap.fromTo(motion, { speed: 28 }, { speed: 1, duration: 2.4, ease: "expo.out" });
}

/** Pixel letters come in one by one, each finished line turns into the white sans, then the rest fades in. */
export function useIntro(root: RefObject<HTMLElement | null>) {
  useGSAP(
    () => {
      const html = document.documentElement;
      if (!html.classList.contains("moving")) return;
      gsap.set("[data-intro]", { opacity: 0 });
      html.classList.remove("waiting");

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
      // Play with the real fonts, but never wait long for them
      Promise.race([document.fonts.ready, new Promise((done) => setTimeout(done, 800))]).then(() => intro.play());
    },
    { scope: root }
  );
}
