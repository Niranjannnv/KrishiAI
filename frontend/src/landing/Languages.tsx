import { useState } from "react";
import { content } from "./content";
import Sketches from "./Sketches";

/** The same answer in two languages. The card turns over when the language changes. */
export default function Languages() {
  const { title, text, cards } = content.languages;
  const [shown, setShown] = useState(0);
  return (
    <section className="on-day relative bg-day px-5 py-24 text-night md:px-10 md:py-40">
      <Sketches name="languages" />
      <div className="mx-auto grid max-w-[84rem] items-center gap-12 md:grid-cols-2 md:gap-16">
        <div data-rise>
          <h2 className="display">{title}</h2>
          <p className="mt-5 max-w-md text-body text-night/75">{text}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            {cards.map((card, i) => (
              <button
                key={card.lang}
                type="button"
                lang={card.lang}
                aria-pressed={shown === i}
                onClick={() => setShown(i)}
                className="language"
              >
                {card.name}
              </button>
            ))}
          </div>
        </div>
        <div data-rise className="turn" aria-live="polite">
          <div className="turn-inner" style={{ transform: `rotateY(${shown * 180}deg)` }}>
            {cards.map((card, i) => (
              <article key={card.lang} lang={card.lang} inert={shown !== i} className={`turn-side ${i ? "turn-back" : ""}`}>
                <img src="/home/leaf.webp" alt="" loading="lazy" className="h-40 w-full rounded-2xl object-cover md:h-56" />
                {card.lines.map(([label, line]) => (
                  <p key={label} className="border-t border-white/15 pt-3">
                    <span className="block text-label text-lavender">{label}</span>
                    {line}
                  </p>
                ))}
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
