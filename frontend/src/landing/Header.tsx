import { useState } from "react";
import { content } from "./content";

export function Arrow() {
  return (
    <span className="grid size-7 place-items-center rounded-full bg-lavender text-night" aria-hidden="true">
      <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M3 8h10M9 4l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

export type GoTo = (event: React.MouseEvent<HTMLAnchorElement>) => void;

/** The full bar at the top. Landing.tsx shrinks it into the small pill while the page scrolls. */
type Props = { goTo: GoTo; onSignIn: () => void };

export default function Header({ goTo, onSignIn }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <header className="top-bar absolute inset-x-0 top-0 z-50 text-label font-medium" data-intro="late">
      <div className="nav relative mx-auto flex h-20 max-w-[100rem] items-center px-5 md:px-10">
        <div className="nav-pill absolute inset-x-0 top-2.5 h-[3.75rem] bg-night opacity-0" />
        <a href="#top" onClick={goTo} className="nav-logo relative text-body font-semibold tracking-tight">
          {content.brand}
        </a>
        <nav
          aria-label="Main"
          className="nav-links absolute left-1/2 hidden -translate-x-1/2 items-center gap-5 text-white/75 md:flex lg:gap-8"
        >
          {content.links.map((link) => (
            <a key={link.text} href={link.href} onClick={goTo} className="transition-colors hover:text-white">
              {link.text}
            </a>
          ))}
        </nav>
        <button
          type="button"
          onClick={onSignIn}
          className="nav-login cursor-pointer relative mr-6 ml-auto hidden text-white/75 transition-colors hover:text-white lg:block"
        >
          {content.login}
        </button>
        <button
          type="button"
          onClick={onSignIn}
          className="nav-button cursor-pointer relative mr-12 ml-auto rounded-full bg-white px-4 py-2.5 text-night transition-colors hover:bg-white/85 md:mr-0 lg:ml-0"
        >
          {content.button}
        </button>
        <button
          type="button"
          aria-label="Menu"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="nav-menu absolute right-3 grid size-11 cursor-pointer place-items-center rounded-full md:invisible md:right-8 md:opacity-0"
        >
          <svg viewBox="0 0 20 20" className="size-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d={open ? "M5 5l10 10M15 5L5 15" : "M3 7h14M3 13h14"} />
          </svg>
        </button>
        {open && (
          <nav
            aria-label="Menu"
            className="absolute top-[4.75rem] left-1/2 grid w-64 -translate-x-1/2 gap-1 rounded-3xl bg-night p-3 text-body"
          >
            {content.links.map((link) => (
              <a
                key={link.text}
                href={link.href}
                onClick={(event) => {
                  setOpen(false);
                  goTo(event);
                }}
                className="rounded-2xl px-4 py-2.5 hover:bg-white/10"
              >
                {link.text}
              </a>
            ))}
            <button
              type="button"
              onClick={onSignIn}
              className="cursor-pointer rounded-2xl px-4 py-2.5 text-left hover:bg-white/10"
            >
              {content.login}
            </button>
          </nav>
        )}
      </div>
    </header>
  );
}
