import React, { useEffect, useRef, useState } from "react";

const PICTURES = ["history", "weather", "remedies", "scan", "answer"].map((name) => `/work/${name}.webp`);
const ALT =
  "Five KrishiAI screens: past checks, the weather advice, the simple steps to try, a leaf photo to check, and its result in Malayalam";

/** The fan of app screens. The 3D code loads after the headline is in. Without 3D it is a still image. */
export default function HeroCards({ after }) {
  const host = useRef(null);
  const [still, setStill] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    if (still) return;
    let stop = null;
    let gone = false;
    const timer = setTimeout(async () => {
      try {
        const { startFan } = await import("../hero3d");
        if (gone) return;
        stop = await startFan(host.current, PICTURES, () => setStill(true));
        if (gone) stop();
      } catch {
        if (!gone) setStill(true);
      }
    }, after);
    return () => {
      gone = true;
      clearTimeout(timer);
      stop?.();
    };
  }, [still]);

  return still ? (
    <img src="/work/fan.webp" alt={ALT} className="hero-still" />
  ) : (
    <div ref={host} role="img" aria-label={ALT} className="w-full h-full" />
  );
}
