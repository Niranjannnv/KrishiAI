import type { ReactNode } from "react";

const INK = "#1b1719";
const LEAF = "#57b36a";
const DARK_LEAF = "#2f8a4c";

function Face({ x, y, size = 1, happy = true }: { x: number; y: number; size?: number; happy?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <g className="toon-eyes" fill={INK} stroke="none">
        <ellipse cx="-8" cy="0" rx="2.8" ry="3.6" />
        <ellipse cx="8" cy="0" rx="2.8" ry="3.6" />
      </g>
      <path d={happy ? "M-5 6q5 6 10 0" : "M-4 8q4 -3 8 0"} fill="none" strokeWidth="2.6" />
      <g fill="#ff9d8f" stroke="none" opacity="0.75">
        <circle cx="-14" cy="6" r="3.2" />
        <circle cx="14" cy="6" r="3.2" />
      </g>
    </g>
  );
}

/** A leaf that stands on its stalk. Its middle is at 0,0. */
function Leaf({ x, y, size = 1, turn = 0, children }: { x: number; y: number; size?: number; turn?: number; children?: ReactNode }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
      <path d="M0 30v14" fill="none" stroke={DARK_LEAF} strokeWidth="5" />
      <path d="M0 34C-30 24-30-12 0-36C30-12 30 24 0 34Z" fill={LEAF} />
      {/* Side veins above a face would look like angry eyebrows */}
      <path d={children ? "M0-25V-12" : "M0-24V24M-13-4l13 10M13-4l-13 10"} fill="none" stroke={DARK_LEAF} strokeWidth="2.4" />
      {children}
    </g>
  );
}

function ScanLeaf() {
  return (
    <>
      <g className="toon-bob">
        <rect x="44" y="8" width="72" height="124" rx="13" fill="#fff" />
        <rect x="51" y="20" width="58" height="92" rx="5" fill="#dff3e3" />
        <circle cx="80" cy="122" r="4" fill={INK} stroke="none" />
        <Leaf x={80} y={64} size={0.82}>
          <Face x={0} y={8} />
        </Leaf>
        <path d="M57 36v-9h9M94 27h9v9M103 96v9h-9M66 105h-9v-9" fill="none" stroke="#7b61ff" />
        <path className="toon-scan" d="M55 32h50" stroke="#7b61ff" strokeWidth="4" />
      </g>
      <path d="M26 44l-10-6M24 62H12M134 44l10-6M136 62h12" fill="none" />
    </>
  );
}

function Robot() {
  return (
    <>
      <path d="M66 24V12" fill="none" />
      <circle className="toon-blink" cx="66" cy="10" r="5" fill="#ffd34d" />
      <rect x="26" y="24" width="80" height="58" rx="18" fill="#fff" />
      <rect x="35" y="34" width="62" height="38" rx="12" fill="#cbbdff" />
      <Face x={66} y={50} size={1.1} />
      <path d="M20 46v14M112 46v14" fill="none" strokeWidth="6" />
      <path d="M40 130v-22q0-16 16-16h20q16 0 16 16v22Z" fill="#fff" />
      <path d="M58 110h16" fill="none" stroke="#7b61ff" strokeWidth="5" />
      <Leaf x={134} y={86} size={0.62} turn={12}>
        <circle cx="-7" cy="6" r="5" fill="#8a5a2b" stroke="none" />
        <circle cx="8" cy="17" r="3.5" fill="#8a5a2b" stroke="none" />
      </Leaf>
      <g className="toon-look">
        <path d="M92 104l18-4" fill="none" strokeWidth="6" />
        <circle cx="127" cy="90" r="18" fill="#fff" fillOpacity="0.45" />
      </g>
    </>
  );
}

function HappyPlant() {
  return (
    <>
      <g className="toon-sway">
        <path d="M62 102V74" fill="none" stroke={DARK_LEAF} strokeWidth="6" />
        <Leaf x={40} y={74} size={0.5} turn={-58} />
        <Leaf x={84} y={74} size={0.5} turn={58} />
        <Leaf x={62} y={48} size={1}>
          <Face x={0} y={8} />
        </Leaf>
      </g>
      <path d="M34 100h56l-7 32H41Z" fill="#e98a5b" />
      <path d="M30 94h64v11H30Z" fill="#f3a176" />
      <g className="toon-pop">
        <path d="M104 12h34q12 0 12 12v16q0 12-12 12h-20l-14 11 3-12q-13-1-13-12V24q0-12 10-12Z" fill="#fff" />
        <path d="M111 32l8 8 15-16" fill="none" stroke="#2f9e57" strokeWidth="5.5" />
      </g>
    </>
  );
}

function Weather() {
  return (
    <>
      <g className="toon-turn">
        <path d="M108 6v10M108 70v10M71 43h10M135 43h10M82 17l7 7M127 62l7 7M134 17l-7 7M89 62l-7 7" fill="none" stroke="#e9a100" strokeWidth="4.5" />
      </g>
      <circle cx="108" cy="43" r="20" fill="#ffd34d" />
      <g className="toon-bob">
        <path d="M42 94q-24 0-24-21 0-19 20-20 5-21 28-21 21 0 27 19 25-2 25 21 0 22-24 22Z" fill="#fff" />
        <Face x={66} y={68} size={1.15} />
      </g>
      <g stroke="#3b8fe0" strokeWidth="5" fill="none">
        <path className="toon-drop" d="M40 106l-4 12" />
        <path className="toon-drop" d="M66 106l-4 12" />
        <path className="toon-drop" d="M92 106l-4 12" />
      </g>
    </>
  );
}

function Report() {
  return (
    <>
      <g className="toon-bob">
        <path d="M36 12h58l24 24v92q0 6-6 6H42q-6 0-6-6Z" fill="#fff" />
        <path d="M94 12v24h24Z" fill="#ffd34d" />
        <Leaf x={58} y={38} size={0.42} />
        <path d="M76 32h10M76 44h28" fill="none" strokeWidth="3" />
        <Face x={77} y={76} size={1.15} />
        <path d="M50 104h54M50 117h34" fill="none" strokeWidth="3" opacity="0.5" />
      </g>
      <circle cx="122" cy="110" r="20" fill="#7b61ff" />
      <path className="toon-save" d="M122 99v20M113 111l9 9 9-9" fill="none" stroke="#fff" strokeWidth="5" />
    </>
  );
}

const CARTOONS = [ScanLeaf, Robot, HappyPlant, Weather, Report];

/** The cartoon for one step card. The words beside it say the same, so it is hidden from screen readers. */
export default function Cartoon({ step }: { step: number }) {
  const Picture = CARTOONS[step];
  if (!Picture) return null;
  return (
    <svg
      viewBox="0 0 160 142"
      aria-hidden="true"
      className="toon"
      stroke={INK}
      strokeWidth="3.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Picture />
    </svg>
  );
}
