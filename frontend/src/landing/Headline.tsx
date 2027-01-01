import { content } from "./content";

/** Every letter is its own element, in its final font, so the intro can bring them in one by one. */
function Letters({ text, pixel }: { text: string; pixel?: boolean }) {
  return (
    <span className={pixel ? "pixel" : undefined}>
      {[...text].map((letter, i) => (
        <span key={i} className="letter">
          {letter}
        </span>
      ))}
    </span>
  );
}

export default function Headline() {
  return (
    <h1 className="headline font-semibold" aria-label={content.headline.join(" ")}>
      {content.headline.map((line) => {
        const [before, after = ""] = line.split(content.accent);
        return (
          <span key={line} className="line" aria-hidden="true">
            <Letters text={before} />
            {line.includes(content.accent) && <Letters text={content.accent} pixel />}
            <Letters text={after} />
          </span>
        );
      })}
    </h1>
  );
}
