import { CheckCircle2 } from "lucide-react";
import { Component, Suspense, lazy, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { content } from "./content";
import Header, { Arrow, type GoTo } from "./Header";
import Headline from "./Headline";
import StepCards from "./StepCards";
import { openFan, useIntro } from "./useIntro";
import { useScrollScene } from "./useScrollScene";
import "./landing.css";

const Spiral = lazy(() => import("./Spiral"));

/** Small screens on their side are too short for the pinned scroll, so they get the still layout. */
const MOVING = "(prefers-reduced-motion: no-preference) and (min-height: 500px)";

/** Shows the still picture if WebGL is missing or the 3D code fails. */
class Fallback extends Component<{ children: ReactNode; to: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.to : this.props.children;
  }
}

function hasWebGL() {
  try {
    return Boolean(document.createElement("canvas").getContext("webgl2"));
  } catch {
    return false;
  }
}

type Scene = { webgl: boolean; small: boolean; still: boolean };

export default function Landing({ onSignIn }: { onSignIn: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<Scene | null>(null);
  const [ready, setReady] = useState(false);

  // Must come before the two hooks below, which look for this class
  useLayoutEffect(() => {
    const html = document.documentElement;
    html.classList.toggle("moving", window.matchMedia(MOVING).matches);
    return () => html.classList.remove("moving");
  }, []);
  useIntro(root);
  const { drawing, scrollToSteps, scrollTo } = useScrollScene(root);

  useEffect(() => {
    const still = !document.documentElement.classList.contains("moving");
    setScene({ webgl: hasWebGL(), small: window.matchMedia("(max-width: 767px)").matches, still });
  }, []);

  const goTo: GoTo = (event) => {
    const href = event.currentTarget.getAttribute("href");
    if (!href?.startsWith("#")) return;
    if (href === "#how-it-works" ? scrollToSteps() : scrollTo(href)) event.preventDefault();
  };

  const picture = <img src="/fan.webp" alt="" className="absolute right-0 h-full w-full object-contain object-right" />;

  return (
    <div ref={root} id="top" className="landing">
      <Header goTo={goTo} onSignIn={onSignIn} />
      <main>
        <div className="stage">
          <section className="scene-hero">
            <div className="glow" />
            <div className="canvas" aria-hidden="true">
              {scene && !scene.webgl && picture}
              {scene?.webgl && (
                <Fallback to={picture}>
                  {!ready && <div className="loader" />}
                  <Suspense fallback={null}>
                    <Spiral
                      count={scene.small ? 12 : 24}
                      parallax={!scene.small && !scene.still}
                      still={scene.still}
                      active={drawing}
                      onReady={() => {
                        setReady(true);
                        if (!scene.still) openFan();
                      }}
                    />
                  </Suspense>
                </Fallback>
              )}
            </div>
            <div className="hero-copy">
              <div className="mx-auto max-w-[100rem] px-5 md:px-10">
                <Headline />
                <p data-intro="late" className="mt-5 max-w-sm text-body leading-relaxed text-white/70 md:mt-7 ">
                  {content.subtext}
                </p>
                <button
                  type="button"
                  data-intro="late"
                  onClick={onSignIn}
                  className="cursor-pointer mt-6 inline-flex items-center gap-4 rounded-full bg-white py-2 pr-2 pl-6 font-medium text-night transition-colors hover:bg-day md:mt-8"
                >
                  {content.button}
                  <Arrow />
                </button>
              </div>
            </div>
          </section>

          <div className="rise" />

          <section id="how-it-works" className="scene-steps on-day">
            <div className="phrases text-center font-semibold tracking-[-0.055em]">
              <p className="phrase phrase-copy" aria-hidden="true">{content.second}</p>
              <h2 className="phrase mb-10 md:mb-16">{content.second}</h2>
              <p className="phrase phrase-copy" aria-hidden="true">{content.second}</p>
            </div>
            <StepCards />
          </section>
        </div>

        <section id="about-plan" className="on-day bg-day px-5 pt-24 pb-16 text-night md:px-10">
          <div className="mx-auto grid max-w-[84rem] items-center gap-10 md:grid-cols-2 md:gap-16">
            <img
              src="/images/kerala-hero.jpg"
              alt="Green paddy fields and coconut palms in Kerala"
              loading="lazy"
              className="aspect-[4/3] w-full rounded-3xl object-cover"
            />
            <div className="space-y-5">
              <h2 className="text-title font-semibold tracking-tight">{content.about.title}</h2>
              {content.about.text.map((text) => (
                <p key={text} className="text-body text-night/75">
                  {text}
                </p>
              ))}
              <ul className="grid gap-3 text-label sm:grid-cols-2">
                {content.about.points.map((point) => (
                  <li key={point} className="flex items-center gap-2">
                    <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                    {point}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </main>

      <footer className="on-day relative flex flex-wrap justify-between gap-x-8 gap-y-3 bg-day px-5 py-10 text-label text-night/75 md:px-10">
        <p>
          Rice leaf photos:{" "}
          <a className="underline" href="https://huggingface.co/datasets/Project-AgML/rice_leaf_disease_classification_bd">
            IoT-RiceMobileNet leaf set
          </a>{" "}
          by Masud et al.,{" "}
          <a className="underline" href="https://creativecommons.org/licenses/by/4.0/">
            CC BY 4.0
          </a>
          , cropped.
        </p>
        <nav aria-label="Footer" className="flex gap-6">
          {content.links.map((link) => (
            <a key={link.text} href={link.href} onClick={goTo} className="hover:underline">
              {link.text}
            </a>
          ))}
        </nav>
      </footer>
    </div>
  );
}
