import { useEffect, useRef, useState } from "react";
import "./landing.css";
import { GRID, makeShapes, type Dot } from "./dotShapes";
import { SCENES, momentAt } from "./dotStory";

const LAVENDER = [185, 167, 255];
const STILL = 7; // seconds into the story: the leaf is treated

type Spark = {
  /** One target for each scene. Dots that a shape does not need float around it. */
  spots: (Dot & { free?: boolean })[];
  late: number; // 0 to 1, when it leaves
  bend: number; // how far its way is curved
  beat: number;
  pushX: number;
  pushY: number;
};

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

function makeSparks(): Spark[] {
  const shapes = makeShapes();
  // Near dots stay near each other on the way, which looks like a flock
  const lists = SCENES.map(({ shape }) => [...shapes[shape]].sort((a, b) => a.x + a.y * 0.35 - b.x - b.y * 0.35));
  const count = Math.max(...lists.map((list) => list.length)) + 60;
  return Array.from({ length: count }, (_, i) => ({
    spots: lists.map((list) => {
      // Spread the dots that are left over evenly, so they come from everywhere
      const at = Math.floor((i * list.length) / count);
      const first = i === 0 || Math.floor(((i - 1) * list.length) / count) !== at;
      if (first) return list[at];
      const angle = Math.random() * 7;
      const far = 0.5 + Math.random() * 0.28;
      return { x: Math.cos(angle) * far, y: Math.sin(angle) * far, color: [185, 167, 255], free: true };
    }),
    late: Math.random(),
    bend: (Math.random() - 0.5) * 0.5,
    beat: Math.random() * 7,
    pushX: 0,
    pushY: 0,
  }));
}

/** A picture of square dots beside the sign-in card. It is decoration only. */
export default function DotScene() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [caption, setCaption] = useState<string>(SCENES[0].captions[0]);

  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext("2d")!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const sparks = makeSparks();
    const pointer = { x: -999, y: -999 };
    let [width, height, frame] = [0, 0, 0];
    const begin = performance.now();

    function draw(now: number) {
      const seconds = still ? STILL : (now - begin) / 1000;
      const { scene, fly, scan, caption } = momentAt(seconds);
      setCaption(caption);
      const before = (scene + SCENES.length - 1) % SCENES.length;
      const opening = seconds < 8 && scene === 0; // the very first time, the dots come from all around
      const size = Math.min(width, height) * 0.84;
      const cell = size / GRID;
      // A slow turn to the left and right, and a small lean to the pointer
      const turn = still ? 0 : Math.sin(seconds * 0.55) * 0.32;
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
      const scanY = mix(-0.5, 0.5, scan);
      const scanning = scan > 0 && scan < 1;

      ctx.clearRect(0, 0, width, height);
      for (const s of sparks) {
        const to = s.spots[scene];
        const from = s.spots[before];
        const t = ease(Math.min(1, Math.max(0, fly * 1.6 - s.late * 0.6)));
        const wide = opening ? 1 + s.late * 2.2 : 1;
        const arc = Math.sin(t * Math.PI) * s.bend;
        let x = mix(from.x * wide, to.x, t) - (to.y - from.y) * arc;
        let y = mix(from.y * wide, to.y, t) + (to.x - from.x) * arc - Math.sin(t * Math.PI) * 0.05;
        if (to.free) y += Math.sin(seconds * 0.5 + s.beat) * 0.02;

        // Bent like a real leaf, so the turn shows depth
        const z = 0.22 - x * x * 1.1 + Math.sin(t * Math.PI) * s.bend;
        const near = 1 + (z * cos - x * sin) * 0.35;
        x = (x * cos + z * sin * 0.8) * near;
        y *= near;
        let px = width / 2 + x * size;
        let py = height / 2 + y * size;

        // Dots step aside for the pointer and come back
        const [dx, dy] = [px - pointer.x, py - pointer.y];
        const close = Math.max(0, 1 - Math.hypot(dx, dy) / 90);
        const angle = Math.atan2(dy, dx);
        s.pushX += (Math.cos(angle) * close * 46 - s.pushX) * 0.12;
        s.pushY += (Math.sin(angle) * close * 46 - s.pushY) * 0.12;
        px += s.pushX;
        py += s.pushY;

        const last = from.color;
        let goal = to.color as readonly number[];
        let glow = 0;
        if (to.sick && scan < 1) {
          const treated = Math.min(1, Math.max(0, (scanY - to.y) * 9));
          goal = to.sick.map((c, i) => mix(c, to.color[i], treated));
        }
        if (scanning) glow = Math.max(0, 1 - Math.abs(to.y - scanY) * 14);
        const twinkle = still ? 0 : Math.sin(seconds * 2.2 + s.beat) * 0.09;
        let alpha = mix(from.free ? 0.28 : 0.92, to.free ? 0.28 : 0.92, t) + twinkle;
        if (to.rain && t === 1) alpha = 0.3 + 0.7 * Math.max(0, Math.sin(to.y * 16 - seconds * 7));
        if (opening) alpha *= Math.min(1, fly * 3);

        const rgb = goal.map((c, i) => Math.round(mix(mix(last[i], c, t), LAVENDER[i] + 40, glow * 0.8)));
        ctx.fillStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
        const side = cell * near * (to.free ? 0.45 : 0.74 + glow * 0.3);
        ctx.fillRect(px - side / 2, py - side / 2, side, side);
      }

      if (scanning) {
        const y = height / 2 + scanY * size;
        const reach = size * 0.56;
        const light = ctx.createLinearGradient(width / 2 - reach, 0, width / 2 + reach, 0);
        light.addColorStop(0, "rgba(185, 167, 255, 0)");
        light.addColorStop(0.5, "rgba(225, 216, 255, 1)");
        light.addColorStop(1, "rgba(185, 167, 255, 0)");
        ctx.fillStyle = light;
        ctx.fillRect(width / 2 - reach, y - 1, reach * 2, 2);
        ctx.globalAlpha = 0.16;
        ctx.fillRect(width / 2 - reach, y - cell * 5, reach * 2, cell * 5);
        ctx.globalAlpha = 1;
      }
      if (!still) frame = requestAnimationFrame(draw);
    }

    const resize = new ResizeObserver(() => {
      const sharp = Math.min(2, window.devicePixelRatio);
      [width, height] = [el.clientWidth, el.clientHeight];
      el.width = width * sharp;
      el.height = height * sharp;
      ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
      cancelAnimationFrame(frame);
      draw(performance.now());
    });
    resize.observe(el);

    const follow = (e: PointerEvent) => {
      const box = el.getBoundingClientRect();
      pointer.x = e.clientX - box.left;
      pointer.y = e.clientY - box.top;
    };
    if (!still) window.addEventListener("pointermove", follow, { passive: true });
    return () => {
      resize.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", follow);
    };
  }, []);

  return (
    <>
      <div className="glow" />
      <div className="absolute inset-y-0 right-0 left-[30rem] flex flex-col items-center pb-10 pt-6" aria-hidden="true">
        <canvas ref={canvas} className="min-h-0 w-full flex-1" />
        <p key={caption} className="dot-caption font-pixel text-title">
          {caption}
        </p>
      </div>
    </>
  );
}
