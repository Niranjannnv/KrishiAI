import type { CSSProperties } from "react";

/** Pencil drawings in a 100 x 100 box. */
const DRAWINGS = {
  leaf: ["M18 84C14 42 40 16 84 16C84 60 60 86 18 84Z", "M18 84C36 62 52 46 72 30", "M36 64l-2-18M48 52l-1-18M40 62l20 2M52 49l20 1"],
  sprout: ["M50 92C50 70 49 58 50 44", "M50 48C30 50 18 38 16 20C36 20 49 30 50 48Z", "M50 42C52 24 66 14 86 16C84 36 70 44 50 42Z", "M24 92c16-5 36-5 52 0"],
  sun: ["M50 32a18 18 0 1 0 .1 0Z", "M50 8v12M50 80v12M8 50h12M80 50h12M20 20l9 9M71 71l9 9M80 20l-9 9M29 71l-9 9"],
  rain: ["M28 58C10 58 10 34 28 34C32 14 60 12 66 30C88 26 92 58 70 58Z", "M30 70l-5 14M48 70l-5 14M66 70l-5 14"],
  paddy: ["M30 96C34 66 44 40 66 14", "M66 14c8 2 10 10 4 16-8-2-10-10-4-16Z", "M58 26c10 1 12 10 7 16-9-2-12-10-7-16Z", "M50 24c-8 2-9 11-2 15 7-4 8-11 2-15Z", "M50 40c10 1 12 10 7 16-9-2-12-10-7-16Z", "M43 38c-9 2-10 11-3 15 8-4 9-11 3-15Z", "M32 84C22 74 14 72 6 74M34 76c10-8 20-8 30-4"],
  can: ["M28 44h40l4 42H24Z", "M70 58l20-20M84 32l12 11", "M32 44C30 20 66 20 64 44", "M94 52v8M88 56v10M99 58v8"],
  tractor: ["M34 54a19 19 0 1 0 .1 0Z", "M34 67a6 6 0 1 0 .1 0Z", "M80 68a12 12 0 1 0 .1 0Z", "M52 76h16M24 52V22h28l5 26h30v20", "M32 30h14l3 18H32Z", "M76 48V32"],
  butterfly: ["M50 32v38M50 34l-9-13M50 34l9-13", "M50 46C34 16 8 24 14 44c3 12 24 12 36 4", "M50 46C66 16 92 24 86 44c-3 12-24 12-36 4", "M50 54C32 50 20 66 30 76c8 6 18-6 20-18", "M50 54c18-4 30 12 20 22-8 6-18-6-20-18"],
  palm: ["M46 96C50 70 52 52 50 34", "M56 96C60 70 58 52 50 34", "M50 34C38 20 22 20 10 34M50 34C40 34 28 42 24 58M50 34C62 20 78 20 90 34M50 34C60 34 72 42 76 58M50 34C48 22 52 12 60 6", "M45 38a5 5 0 1 0 .1 0ZM56 38a5 5 0 1 0 .1 0Z"],
  bug: ["M50 34C30 34 24 52 26 66C36 80 64 80 74 66C76 52 70 34 50 34Z", "M50 34v41M38 34c2-14 22-14 24 0", "M38 52h.1M62 52h.1M40 65h.1M60 65h.1", "M26 54l-12-6M27 66l-13 5M74 54l12-6M73 66l13 5"],
} satisfies Record<string, string[]>;

/** x and y in percent, size in vw-based units, and a small turn in degrees. Phones show only those marked. */
type Place = [drawing: keyof typeof DRAWINGS, x: number, y: number, size: number, turn: number, phone?: boolean];

export const PLACES = {
  steps: [
    ["sun", 6, 8, 1.1, 0, true],
    ["paddy", 17, 15, 1, -8],
    ["butterfly", 27, 5, 0.7, 14],
    ["rain", 76, 7, 1, -4, true],
    ["palm", 90, 9, 1.25, 4],
    ["leaf", 2, 84, 0.9, -12],
    ["bug", 21.5, 91, 0.55, 20],
    ["sprout", 40, 90, 0.7, 0],
    ["can", 59, 90, 0.7, 0],
    ["tractor", 76, 89, 0.8, 0],
    ["leaf", 94, 85, 0.75, 60],
  ],
  crops: [
    ["sprout", 4, 14, 1, -6, true],
    ["butterfly", 32, 9, 0.8, 12],
    ["sun", 62, 8, 0.9, 0, true],
    ["bug", 90, 10, 0.7, -14],
    ["paddy", 22, 89, 0.9, 10],
    ["can", 47, 90, 0.8, 0],
    ["tractor", 76, 89, 0.95, 0],
  ],
  languages: [
    ["palm", 4, 7, 1.2, -4],
    ["butterfly", 40, 12, 0.8, 16, true],
    ["leaf", 90, 5, 0.9, 20],
    ["tractor", 7, 82, 1, 0, true],
    ["sprout", 42, 84, 0.8, 0],
  ],
  questions: [
    ["sun", 6, 42, 1, 0],
    ["sprout", 18, 58, 1.1, -5],
    ["bug", 30, 44, 0.7, 24],
    ["can", 7, 72, 1, 0],
    ["paddy", 27, 72, 1, 8],
  ],
} satisfies Record<string, Place[]>;

/** Pencil sketches behind a light section. They draw themselves while the page scrolls. */
export default function Sketches({ name }: { name: keyof typeof PLACES }) {
  return (
    <div className="sketches" aria-hidden="true">
      {(PLACES[name] as Place[]).map(([drawing, x, y, size, turn, phone], i) => (
        <svg
          key={i}
          viewBox="0 0 100 100"
          className={phone ? "sketch" : "sketch sketch-wide"}
          style={{ left: `${x}%`, top: `${y}%`, rotate: `${turn}deg`, "--size": size } as CSSProperties}
        >
          {DRAWINGS[drawing].map((d) => (
            <path key={d} d={d} pathLength={1} className="sketch-line" />
          ))}
        </svg>
      ))}
    </div>
  );
}
