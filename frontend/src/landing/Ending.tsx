import { content } from "./content";
import Sketches from "./Sketches";
import { Arrow, type GoTo } from "./Header";

export function Questions() {
  return (
    <section id="questions" className="on-day relative bg-day px-5 pt-16 pb-28 text-night md:px-10 md:pb-40">
      <Sketches name="questions" />
      <div className="mx-auto grid max-w-[84rem] gap-10 md:grid-cols-[1fr_1.4fr] md:gap-16">
        <h2 data-rise className="display">{content.questions.title}</h2>
        <div data-rise>
          {content.questions.list.map(([question, answer]) => (
            <details key={question} name="questions" className="question">
              <summary>
                {question}
                <span className="question-mark" aria-hidden="true" />
              </summary>
              <p className="max-w-xl pb-6 text-body text-night/75">{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function Ending({ goTo, onSignIn }: { goTo: GoTo; onSignIn: () => void }) {
  const { title, text } = content.ending;
  return (
    <footer className="ending">
      <div className="mx-auto max-w-[100rem] px-5 pt-28 md:px-10 md:pt-44">
        <div data-rise className="flex flex-wrap items-end justify-between gap-8">
          <div>
            <h2 className="display max-w-3xl">{title}</h2>
            <p className="mt-5 max-w-md text-body text-white/70">{text}</p>
          </div>
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex cursor-pointer items-center gap-4 rounded-full bg-white py-2 pr-2 pl-6 text-body font-medium text-night transition-colors hover:bg-white/85"
          >
            {content.button}
            <Arrow />
          </button>
        </div>
        <p className="wordmark" aria-hidden="true">{content.brand}</p>
        <div className="flex flex-wrap justify-between gap-x-8 gap-y-3 border-t border-white/15 py-8 text-label text-white/70">
          <p>
            Rice leaf photos:{" "}
            <a className="underline" href="https://huggingface.co/datasets/Project-AgML/rice_leaf_disease_classification_bd">
              IoT-RiceMobileNet leaf set
            </a>{" "}
            by Masud et al.,{" "}
            <a className="underline" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>, cropped.
          </p>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
            {content.links.map((link) => (
              <a key={link.text} href={link.href} onClick={goTo} className="hover:underline">{link.text}</a>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
}
