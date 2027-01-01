"use client";

import dynamic from "next/dynamic";
import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import { content } from "@/lib/content";
import Header, { Arrow, type GoTo } from "./Header";
import Headline from "./Headline";
import StepCards from "./StepCards";
import { openFan, useIntro } from "./useIntro";
import { useScrollScene } from "./useScrollScene";

const Spiral = dynamic(() => import("./Spiral"), { ssr: false });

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

export default function Landing() {
  const root = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<Scene | null>(null);
  const [ready, setReady] = useState(false);

  useIntro(root);
  const { drawing, scrollToSteps, scrollToTop } = useScrollScene(root);

  useEffect(() => {
    const still = !document.documentElement.classList.contains("moving");
    setScene({ webgl: hasWebGL(), small: window.matchMedia("(max-width: 767px)").matches, still });
  }, []);

  const goTo: GoTo = (event) => {
    const href = event.currentTarget.getAttribute("href");
    const go = href === "#how-it-works" ? scrollToSteps : href === "#top" ? scrollToTop : null;
    if (go?.()) event.preventDefault();
  };

  const picture = <img src="/fan.webp" alt="" className="absolute right-0 h-full w-full object-contain object-right" />;

  return (
    <div ref={root} id="top">
      <Header goTo={goTo} />
      <main>
        <div className="stage">
          <section className="scene-hero">
            <div className="glow" />
            <div className="canvas" aria-hidden="true">
              <noscript>{picture}</noscript>
              {scene && !scene.webgl && picture}
              {scene?.webgl && (
                <Fallback to={picture}>
                  {!ready && <div className="loader" />}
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
                </Fallback>
              )}
            </div>
            <div className="hero-copy">
              <div className="mx-auto max-w-[100rem] px-5 md:px-10">
                <Headline />
                <p data-intro="late" className="mt-5 max-w-sm text-base leading-relaxed text-white/70 md:mt-7 md:text-lg">
                  {content.subtext}
                </p>
                <a
                  data-intro="late"
                  href={content.button.href}
                  className="mt-6 inline-flex items-center gap-4 rounded-full bg-white py-2 pr-2 pl-6 font-medium text-night transition-colors hover:bg-day md:mt-8"
                >
                  {content.button.text}
                  <Arrow />
                </a>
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
      </main>

      <footer className="on-day relative flex flex-wrap justify-between gap-x-8 gap-y-3 bg-day px-5 py-10 text-sm text-night/75 md:px-10">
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
