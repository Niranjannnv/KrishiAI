import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { RefObject } from "react";

/** The scroll movement below the first screen. Call it after useScrollScene, which makes the page longer. */
export function useMoreScenes(root: RefObject<HTMLElement | null>) {
  useGSAP(
    () => {
      if (!document.documentElement.classList.contains("moving")) return;
      const scrub = (trigger: string, more: ScrollTrigger.Vars = {}) =>
        gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: { trigger, start: "top top", end: "bottom bottom", scrub: 0.6, ...more },
        });

      // The leaf: the beam goes down once, the spots pop, the answers light up one by one
      const scan = scrub(".scan-story");
      scan
        .from(".scan-photo", { clipPath: "inset(14% 14% 14% 14% round 32px)", duration: 12 }, 0)
        .from(".scan-photo img", { scale: 1.3, duration: 90 }, 0)
        .fromTo(".scan-beam", { yPercent: -100 }, { yPercent: 0, duration: 32 }, 8)
        .to(".scan-beam", { opacity: 0, duration: 4 }, 40)
        .from(".scan-spot", { scale: 2.2, opacity: 0, duration: 7, stagger: 3, ease: "power2.out" }, 24);
      gsap.utils.toArray<HTMLElement>(".scan-answer").forEach((answer, i) => {
        scan.from(answer, { opacity: 0.2, y: 24, duration: 9, ease: "power2.out" }, 38 + i * 18);
      });
      scan.set({}, {}, 100);

      // The crops: as many pixels down as the row is wide
      const section = document.querySelector<HTMLElement>(".crops")!;
      const track = document.querySelector<HTMLElement>(".crops-track")!;
      const extra = () => track.scrollWidth - window.innerWidth;
      const size = () => void (section.style.height = `${window.innerHeight * 1.25 + extra()}px`);
      size();
      ScrollTrigger.addEventListener("refreshInit", size);
      scrub(".crops", { invalidateOnRefresh: true })
        .to(track, { x: () => -extra(), duration: 0.92 }, 0.06) // The title stands still for a moment
        .fromTo(".crop-image", { xPercent: -7 }, { xPercent: 7, duration: 1 }, 0);

      // A finger that moves sideways over the photos moves the page too
      const pin = document.querySelector<HTMLElement>(".crops-pin")!;
      let finger: { x: number; y: number } | null = null;
      const touch = (e: TouchEvent) => void (finger = { x: e.touches[0].clientX, y: e.touches[0].clientY });
      const drag = (e: TouchEvent) => {
        if (!finger) return;
        const { clientX: x, clientY: y } = e.touches[0];
        if (Math.abs(finger.x - x) > Math.abs(finger.y - y)) window.scrollBy(0, (finger.x - x) * 1.6);
        finger = { x, y };
      };
      pin.addEventListener("touchstart", touch, { passive: true });
      pin.addEventListener("touchmove", drag, { passive: true });

      // The promise: one word after the other
      scrub(".promise", { start: "top 75%", end: "bottom 60%" }).from(".promise-word", { opacity: 0.16, stagger: 1, duration: 3 });

      // The weather: the frame opens, then the words
      scrub(".weather")
        .from(".weather-photo", { clipPath: "inset(20% 26% 20% 26% round 40px)", duration: 50, ease: "power1.inOut" }, 0)
        .from(".weather-photo img", { scale: 1.35, duration: 100 }, 0)
        .from(".weather-shade", { opacity: 0, duration: 20 }, 38)
        .from(".weather-copy > *", { y: 70, opacity: 0, duration: 18, stagger: 8, ease: "power2.out" }, 48);

      scrub(".about-photos", { start: "top bottom", end: "bottom top" }).fromTo(".about-front", { yPercent: 22 }, { yPercent: -22 }, 0);

      scrub(".ending", { start: "top bottom" })
        .fromTo(".wordmark", { backgroundPosition: "50% 0%" }, { backgroundPosition: "50% 100%", duration: 1 }, 0)
        .from(".wordmark", { yPercent: 30, duration: 1 }, 0);

      for (const sketches of gsap.utils.toArray<HTMLElement>(".sketches")) {
        if (sketches.closest(".scene-steps")) continue; // useScrollScene draws those
        gsap.from(sketches.querySelectorAll(".sketch-line"), {
          strokeDashoffset: 1,
          duration: 1.4,
          stagger: 0.05,
          ease: "power1.inOut",
          scrollTrigger: { trigger: sketches, start: "top 65%" },
        });
      }

      for (const el of gsap.utils.toArray<HTMLElement>("[data-rise]")) {
        gsap.from(el, { y: 48, opacity: 0, duration: 1, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 88%" } });
      }

      // The real fonts change the heights
      let gone = false;
      document.fonts.ready.then(() => gone || ScrollTrigger.refresh());
      return () => {
        gone = true;
        ScrollTrigger.removeEventListener("refreshInit", size);
        pin.removeEventListener("touchstart", touch);
        pin.removeEventListener("touchmove", drag);
        section.style.height = "";
      };
    },
    { scope: root }
  );
}
