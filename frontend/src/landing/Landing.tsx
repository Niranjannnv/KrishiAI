import { CheckCircle2 } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { hideLoader, setLoaded, showLoader } from "../lib/loader.js";
import { content } from "./content";
import Crops from "./Crops";
import Ending, { Questions } from "./Ending";
import Header, { Arrow, type GoTo } from "./Header";
import Headline from "./Headline";
import Languages from "./Languages";
import LeafScan from "./LeafScan";
import { openFan } from "./openFan";
import SpiralScene, { MOVING } from "./SpiralScene";
import Sketches from "./Sketches";
import StepCards from "./StepCards";
import { useIntro } from "./useIntro";
import { useMoreScenes } from "./useMoreScenes";
import { useScrollScene } from "./useScrollScene";
import Weather from "./Weather";

export default function Landing({ onSignIn }: { onSignIn: () => void }) {
  const root = useRef<HTMLDivElement>(null);

  // Must come before the two hooks below, which look for this class
  useLayoutEffect(() => {
    showLoader();
    const html = document.documentElement;
    html.classList.toggle("moving", window.matchMedia(MOVING).matches);
    return () => html.classList.remove("moving");
  }, []);
  const playIntro = useIntro(root);
  const { drawing, scrollToSteps, scrollTo } = useScrollScene(root);
  useMoreScenes(root);

  // The loading screen stays until the cards and letters can move without a stop, but never longer than 12 seconds
  const shown = useRef<Promise<void> | null>(null);
  const show = useCallback(() => {
    shown.current ??= open();
    return shown.current;

    async function open() {
      await Promise.race([document.fonts.ready, new Promise((done) => setTimeout(done, 1500))]);
      await hideLoader();
      await playIntro();
    }
  }, [playIntro]);
  // The cards wait as a small closed deck, which is light to draw, and open after the letters
  const cardsReady = useCallback(async () => {
    await show();
    if (document.documentElement.classList.contains("moving")) openFan();
  }, [show]);
  useEffect(() => {
    const limit = setTimeout(show, 12000);
    return () => clearTimeout(limit);
  }, [show]);

  const goTo: GoTo = (event) => {
    const href = event.currentTarget.getAttribute("href");
    if (!href?.startsWith("#")) return;
    if (href === "#how-it-works" ? scrollToSteps() : scrollTo(href)) event.preventDefault();
  };

  return (
    <div ref={root} id="top" className="landing">
      <Header goTo={goTo} onSignIn={onSignIn} />
      <main>
        <div className="stage">
          <section className="scene-hero">
            <SpiralScene active={drawing} onReady={cardsReady} onProgress={setLoaded} />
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
                  className="cursor-pointer mt-6 inline-flex items-center gap-4 rounded-full bg-white py-2 pr-2 pl-6 font-medium text-night transition-colors hover:bg-white/85 md:mt-8"
                >
                  {content.button}
                  <Arrow />
                </button>
              </div>
            </div>
          </section>

          <div className="rise" />

          <section id="how-it-works" className="scene-steps on-day">
            <Sketches name="steps" />
            <div className="phrases text-center font-semibold tracking-[-0.055em]">
              <p className="phrase phrase-copy" aria-hidden="true">{content.second}</p>
              <h2 className="phrase mb-10 md:mb-16">{content.second}</h2>
              <p className="phrase phrase-copy" aria-hidden="true">{content.second}</p>
            </div>
            <StepCards />
          </section>
        </div>

        <LeafScan />
        <Crops />
        <section className="promise">
          <p className="display mx-auto max-w-[84rem]">
            {content.promise.split(" ").map((word, i) => (
              <span key={i} className="promise-word">
                {word}{" "}
              </span>
            ))}
          </p>
        </section>
        <Weather />
        <Languages />

        <section id="about-plan" className="on-day relative bg-day px-5 pt-16 pb-24 text-night md:px-10">
          <div className="mx-auto grid max-w-[84rem] items-center gap-10 md:grid-cols-2 md:gap-16">
            <div className="about-photos relative pb-16 md:pb-24">
              <img
                src="/home/kerala-hero.webp"
                alt="Green paddy fields and coconut palms in Kerala"
                loading="lazy"
                className="aspect-[4/3] w-[88%] rounded-3xl object-cover"
              />
              <img
                src="/home/smart-scan.webp"
                alt="A farmer takes a photo of a leaf with a phone"
                loading="lazy"
                className="about-front absolute right-0 bottom-0 aspect-[4/3] w-1/2 rounded-3xl border-8 border-day object-cover"
              />
            </div>
            <div data-rise className="space-y-5">
              <h2 className="display">{content.about.title}</h2>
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
        <Questions />
      </main>

      <Ending goTo={goTo} onSignIn={onSignIn} />
    </div>
  );
}
