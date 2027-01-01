import { content } from "./content";

// Where the spots are on public/home/leaf.webp, in percent
const SPOTS = [
  { left: 49, top: 42, size: 17 },
  { left: 36, top: 52, size: 8 },
  { left: 71, top: 21, size: 9 },
];

/** A leaf photo that is scanned while the page scrolls. The three answers light up beside it. */
export default function LeafScan() {
  const { title, note, answers } = content.scan;
  return (
    <section id="scan" className="scan-story">
      <div className="scan-pin mx-auto grid max-w-[100rem] content-center items-center gap-8 px-5 py-24 md:grid-cols-[1.15fr_1fr] md:gap-16 md:px-10">
        <figure>
          <div className="scan-photo">
            <img src="/home/leaf.webp" alt="A rice leaf with brown blast spots" loading="lazy" className="size-full object-cover" />
            <div className="scan-beam" />
            {SPOTS.map((spot) => (
              <span
                key={spot.left}
                className="scan-spot"
                style={{ left: `${spot.left}%`, top: `${spot.top}%`, width: `${spot.size}%` }}
              />
            ))}
          </div>
          <figcaption className="mt-3 text-label text-white/60">{note}</figcaption>
        </figure>
        <div>
          <h2 className="display mb-6 md:mb-10">
            {title[0]} <span className="pixel">{title[1]}</span>
          </h2>
          <ol className="grid gap-4 md:gap-7">
            {answers.map((answer) => (
              <li key={answer.question} className="scan-answer border-t border-white/20 pt-3 md:pt-5">
                <h3 className="text-label text-lavender">{answer.question}</h3>
                <p className="mt-1 text-body font-medium md:text-title">{answer.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
