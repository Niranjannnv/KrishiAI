import { useEffect, useRef } from "react";
import { content } from "./content";

const DROPS = 170;

/** Draws falling rain, and only while it is on the screen. */
function Rain() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const pen = canvas.getContext("2d");
    if (!pen || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const drops = Array.from({ length: DROPS }, () => ({ x: Math.random(), y: Math.random(), near: Math.random() }));
    let frame = 0;
    let last = 0;
    const draw = (now: number) => {
      const seconds = Math.min((now - last) / 1000, 0.05);
      last = now;
      const { width, height } = canvas;
      pen.clearRect(0, 0, width, height);
      for (const drop of drops) {
        drop.y += seconds * (0.9 + drop.near * 1.1);
        if (drop.y > 1.05) Object.assign(drop, { y: -0.05, x: Math.random() });
        const length = 12 + drop.near * 26;
        pen.strokeStyle = `rgb(235 232 255 / ${0.1 + drop.near * 0.3})`;
        pen.lineWidth = 0.6 + drop.near;
        pen.beginPath();
        pen.moveTo(drop.x * width, drop.y * height);
        pen.lineTo(drop.x * width - length * 0.14, drop.y * height + length);
        pen.stroke();
      }
      frame = requestAnimationFrame(draw);
    };

    const resize = new ResizeObserver(() => {
      canvas.width = canvas.clientWidth;
      canvas.height = canvas.clientHeight;
    });
    resize.observe(canvas);
    const seen = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) frame = requestAnimationFrame(draw);
    });
    seen.observe(canvas);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      seen.disconnect();
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className="absolute inset-0 size-full" />;
}

/** A framed photo grows until it fills the screen, then the words come in over the rain. */
export default function Weather() {
  const { title, text } = content.weather;
  return (
    <section id="weather" className="weather">
      <div className="weather-pin">
        <div className="weather-photo">
          <img src="/home/rain.webp" alt="Dark clouds over green tea hills" loading="lazy" className="size-full object-cover" />
          <div className="weather-shade" />
          <Rain />
        </div>
        <div className="weather-copy">
          <h2 className="display max-w-4xl">{title}</h2>
          <p className="mt-5 max-w-md text-body text-white/90">{text}</p>
        </div>
      </div>
    </section>
  );
}
