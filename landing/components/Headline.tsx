import { content } from "@/lib/content";

/** Each line is there twice: the real text, and pixel letters on top of it for the intro. */
export default function Headline() {
  return (
    <h1 className="headline font-semibold">
      {content.headline.map((line) => {
        const [before, after] = line.includes(content.accent) ? line.split(content.accent) : [line, null];
        return (
          <span key={line} className="line">
            <span className="line-text" data-intro="text">
              {before}
              {after !== null && <span className="pixel">{content.accent}</span>}
              {after}{" "}
            </span>
            <span className="letters pixel" aria-hidden="true">
              {[...line].map((letter, i) => (
                <span key={i}>{letter}</span>
              ))}
            </span>
          </span>
        );
      })}
    </h1>
  );
}
