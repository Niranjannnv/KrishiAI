import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type Lenis from "lenis";
import { useRef, useState, type RefObject } from "react";
import { makeSmoothScroll } from "../lib/smoothScroll.js";
import { motion } from "./motion";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/** The timeline is 100 long, so every time in it is a percentage of the scroll. */
const CARDS_GONE = 46;
const PILL = { width: 336, edge: 8, gap: 4 };

/** How far an element must move so that its left side is at `left`. */
function distanceTo(el: Element, left: number) {
  return left - (el.getBoundingClientRect().left - Number(gsap.getProperty(el, "x")));
}

/** Pins the first screen and turns night into day as the page scrolls. Every step also runs backward. */
export function useScrollScene(root: RefObject<HTMLElement | null>) {
  const [drawing, setDrawing] = useState(true);
  const trigger = useRef<ScrollTrigger | null>(null);
  const lenis = useRef<Lenis | null>(null);

  useGSAP(
    () => {
      if (!document.documentElement.classList.contains("moving")) return;

      const smooth = makeSmoothScroll({});
      const tick = (seconds: number) => smooth.raf(seconds * 1000);
      smooth.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
      lenis.current = smooth;

      const pillLeft = () => (window.innerWidth - Math.min(PILL.width, window.innerWidth - 24)) / 2;
      const pillRight = () => window.innerWidth - pillLeft();
      const width = (selector: string) => document.querySelector<HTMLElement>(selector)!.offsetWidth;
      const menuLeft = () => pillRight() - PILL.edge - width(".nav-menu");
      const nav = () => document.querySelector(".nav")!.getBoundingClientRect();

      const scene = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: ".stage",
          start: "top top",
          // Short on phones: with a long scene, the first swipes seem to do nothing
          end: () => (window.innerWidth < 768 ? "+=110%" : "+=250%"),
          pin: true,
          scrub: 1,
          invalidateOnRefresh: true,
        },
        onUpdate: () => setDrawing(scene.time() < CARDS_GONE),
      });
      trigger.current = scene.scrollTrigger!;

      // 0-15: the bar shrinks into the pill
      scene
        .to(".nav-links, .nav-login", { autoAlpha: 0, duration: 7 }, 0)
        .fromTo(
          ".nav-pill",
          { opacity: 0, clipPath: "inset(0px 0px round 30px)" },
          {
            opacity: 1,
            clipPath: () => `inset(0px ${nav().right - pillRight()}px 0px ${pillLeft() - nav().left}px round 30px)`,
            duration: 15,
            ease: "power2.inOut",
          },
          0
        )
        .to(".nav-logo", { x: (_, el) => distanceTo(el, pillLeft() + 20), duration: 15, ease: "power2.inOut" }, 0)
        .to(
          ".nav-button",
          {
            x: (_, el) => distanceTo(el, menuLeft() - PILL.gap - el.offsetWidth),
            duration: 15,
            ease: "power2.inOut",
          },
          0
        )
        .to(".nav-menu", { x: (_, el) => distanceTo(el, menuLeft()), duration: 15, ease: "power2.inOut" }, 0)
        .to(".nav-menu", { autoAlpha: 1, duration: 5 }, 10);

      // 10-50: the glow rises. The text goes first, then the cards.
      scene
        .to(motion, { scrollTravel: 0.9, duration: 50, ease: "power1.in" }, 0)
        .to(".hero-copy", { autoAlpha: 0, duration: 13 }, 10)
        .to(".rise", { yPercent: -100, duration: 40, ease: "sine.inOut" }, 10)
        .to(".canvas", { autoAlpha: 0, duration: 20 }, CARDS_GONE - 20);

      // 45-70: three huge copies slide in and line up
      const phrases = gsap.utils.toArray<HTMLElement>(".phrase");
      const [top, middle, bottom] = phrases;
      scene
        .set(".scene-steps", { visibility: "visible" }, 45)
        .fromTo([top, bottom], { x: "-100vw" }, { x: 0, duration: 25, ease: "power2.out" }, 45)
        .fromTo(middle, { x: "100vw" }, { x: 0, duration: 25, ease: "power2.out" }, 45);

      // 70-85: the outer copies fold into the middle one, which moves to the top
      const small = () => (window.innerWidth < 768 ? 0.75 : 0.4);
      scene
        .to(top, { y: () => middle.offsetTop - top.offsetTop, opacity: 0, duration: 9, ease: "power2.in" }, 70)
        .to(bottom, { y: () => middle.offsetTop - bottom.offsetTop, opacity: 0, duration: 9, ease: "power2.in" }, 70)
        .to(
          middle,
          {
            scale: small,
            y: () => window.innerHeight * 0.17 - (middle.offsetTop + middle.offsetHeight / 2),
            duration: 15,
            ease: "power2.inOut",
          },
          70
        );

      // 76-98: the pencil sketches draw themselves
      scene.from(".scene-steps .sketch-line", { strokeDashoffset: 1, duration: 10, stagger: { amount: 12 } }, 76);

      // 85-100: the step cards rise, the middle one first
      scene.fromTo(
        ".step-mover",
        { y: () => window.innerHeight * 0.8 },
        { y: 0, duration: 10, stagger: { each: 2.5, from: "center" }, ease: "power3.out" },
        85
      );

      return () => {
        gsap.ticker.remove(tick);
        smooth.destroy();
        lenis.current = null;
        trigger.current = null;
      };
    },
    { scope: root }
  );

  /** Returns false when nothing is pinned. Then the browser follows the link by itself. */
  const scrollTo = (place: number | string) => {
    if (!lenis.current || !trigger.current) return false;
    lenis.current.scrollTo(place, { duration: 2.5 });
    return true;
  };
  return { drawing, scrollTo, scrollToSteps: () => scrollTo(trigger.current?.end ?? 0) };
}
