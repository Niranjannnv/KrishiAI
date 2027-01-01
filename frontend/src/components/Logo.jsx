import React from "react";

export default function Logo({ size = 38, showText = true }) {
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
        <rect x="2" y="2" width="44" height="44" rx="14" fill="var(--color-surface)" stroke="var(--color-line)" strokeWidth="1.5" />
        <path d="M15 32C15 21.5 22 15 33 15C33 25.5 26 32 15 32Z" fill="var(--color-accent)" />
        <path
          d="M17 26.5L21.5 31L31.5 19.5"
          stroke="var(--color-night)"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {showText && (
        <div className="text-label leading-tight whitespace-nowrap">
          <span className="block font-semibold text-ink">KrishiAI</span>
          <span className="block text-soft">Kerala Farm Assistant</span>
        </div>
      )}
    </div>
  );
}
