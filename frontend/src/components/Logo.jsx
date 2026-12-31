import React from "react";

export default function Logo({ size = 38, showText = true, dark = false }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-label="KrishiAI Kerala Logo"
      >
        <defs>
          <linearGradient id="krishiDark" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={dark ? "#22264B" : "#18181B"} />
            <stop offset="100%" stopColor={dark ? "#11142B" : "#0A0A0B"} />
          </linearGradient>
          <linearGradient id="krishiGreen" x1="14" y1="14" x2="34" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#4ADE80" />
            <stop offset="100%" stopColor="#16A34A" />
          </linearGradient>
        </defs>
        <rect
          x="2"
          y="2"
          width="44"
          height="44"
          rx="14"
          fill="url(#krishiDark)"
          stroke={dark ? "rgba(255,255,255,0.18)" : "none"}
          strokeWidth="1.5"
        />
        <path
          d="M15 32C15 21.5 22 15 33 15C33 25.5 26 32 15 32Z"
          fill="url(#krishiGreen)"
        />
        <path
          d="M17 26.5L21.5 31L31.5 19.5"
          stroke="#FFFFFF"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {showText && (
        <div>
          <span
            className={`font-semibold text-[15px] tracking-tight block leading-none ${
              dark ? "text-[#F4F5FF]" : "text-[#0A0A0B]"
            }`}
          >
            KrishiAI
          </span>
          <span
            className={`text-[11px] font-medium tracking-wide ${
              dark ? "text-[#34D399]" : "text-[#16A34A]"
            }`}
          >
            Kerala Farm Assistant
          </span>
        </div>
      )}
    </div>
  );
}
