import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { addFrameJob, requestFrame } from "../lib/frame";
import { headlineTiming } from "../lib/headline";
import { activeStep, dayAmount } from "../lib/scrollMath";
import HeroCards from "./HeroCards";
import Logo from "./Logo";
import "../home.css";

const HEADLINE = "Protect your crops with instant AI care & local weather rules.";
const REVEAL_MS = 1200;
let revealed = false;

const STEPS = [
  {
    screen: "scan",
    alt: "KrishiAI with a leaf photo ready to check",
    title: "Exact Crop & Leaf Scan",
    desc: "Take a live photo or upload from your phone. EXIF/GPS metadata is stripped for privacy before AI analysis.",
  },
  {
    screen: "answer",
    alt: "A KrishiAI result in Malayalam",
    title: "Instant Reason & Remedies",
    desc: "Gemini Vision identifies the exact crop, explains why symptoms appeared, and gives safe field remedies in English or Malayalam.",
  },
  {
    screen: "weather",
    alt: "The weather advice in a KrishiAI result",
    title: "Local Weather Spray Rules",
    desc: "Checks Open-Meteo 24-hour rain and wind forecasts plus a 30-day outlook for your exact GPS coordinates.",
  },
  {
    screen: "history",
    alt: "The list of past checks in KrishiAI",
    title: "Saved History & PDF Reports",
    desc: "Every check is stored in your history. Download a full report with your crop photo and remedies as a PDF or PNG image.",
  },
];

const POINTS = [
  "GPS-matched District & Weather",
  "Live Camera & Photo Upload",
  "PDF & PNG Crop Reports",
  "Farmer-owned Data Deletion",
];

function Headline() {
  const words = headlineTiming(HEADLINE);
  return (
    <h1 aria-label={HEADLINE} className="text-headline font-semibold text-balance">
      {words.map((letters, w) => (
        <span key={w} aria-hidden="true">
          <span className="headline-word">
            {letters.map(({ letter, delay }, i) => (
              <span key={i} className="headline-letter" style={{ "--delay": `${delay}ms` }}>
                {letter}
              </span>
            ))}
          </span>{" "}
        </span>
      ))}
    </h1>
  );
}

function Hills() {
  return (
    <>
      <div className="sky-far">
        <svg viewBox="0 0 1440 1260" preserveAspectRatio="none" aria-hidden="true">
          <path
            d="M0 690C180 610 330 640 520 690S900 590 1100 620s250 60 340 30V1400H0Z"
            fill="currentColor"
            opacity="0.4"
          />
        </svg>
      </div>
      <div className="sky-near">
        <svg viewBox="0 0 1440 1260" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 800C260 740 420 830 700 800s460-90 740-30V1400H0Z" fill="currentColor" />
          <path d="M0 960C300 900 480 980 760 940s460-50 680 0V1400H0Z" fill="var(--color-paper)" />
        </svg>
      </div>
    </>
  );
}

export default function Home({ onSignIn }) {
  const [playReveal] = useState(() => !revealed);
  const [step, setStep] = useState(0);
  const hero = useRef(null);
  const heroText = useRef(null);
  const night = useRef(null);
  const cards = useRef(null);
  const steps = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => (revealed = true), REVEAL_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (calm) return;
    const far = hero.current.querySelectorAll(".sky-far");
    const near = hero.current.querySelectorAll(".sky-near");
    let size;
    let lastY = -1;

    function measure() {
      const top = window.scrollY;
      const stepsBox = steps.current.getBoundingClientRect();
      size = {
        screen: window.innerHeight,
        textBottom: heroText.current.lastElementChild.getBoundingClientRect().bottom + top,
        heroEnd: hero.current.getBoundingClientRect().bottom + top,
        stepsTop: stepsBox.top + top,
        pinned: stepsBox.height - window.innerHeight,
      };
      lastY = -1;
      requestFrame();
    }

    function follow() {
      const y = window.scrollY;
      if (y === lastY) return false;
      lastY = y;
      const inHero = Math.min(y, size.heroEnd);
      night.current.style.opacity = 1 - dayAmount(y, size.textBottom, size.heroEnd, size.screen);
      far.forEach((el) => (el.style.transform = `translate3d(0, ${-inHero * 0.08}px, 0)`));
      near.forEach((el) => (el.style.transform = `translate3d(0, ${-inHero * 0.2}px, 0)`));
      cards.current.style.transform = `translate3d(0, ${-inHero * 1.2}px, 0)`;
      setStep(activeStep(y, size.stepsTop, size.pinned, STEPS.length));
      return false;
    }

    measure();
    const removeJob = addFrameJob(follow);
    const onSize = new ResizeObserver(measure);
    onSize.observe(document.body);
    window.addEventListener("scroll", requestFrame, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      removeJob();
      onSize.disconnect();
      window.removeEventListener("scroll", requestFrame);
      window.removeEventListener("resize", measure);
    };
  }, []);

  return (
    <div className="bg-paper text-ink">
      <section ref={hero} className="hero">
        <div className="hero-track">
          <div className="hero-stage">
            <div className="sky">
              <Hills />
            </div>
            <div ref={night} className="sky night">
              <Hills />
            </div>
            <div ref={cards} className="hero-cards">
              <HeroCards after={playReveal ? REVEAL_MS : 0} />
            </div>
          </div>
        </div>

        <div className={`hero-content night ${playReveal ? "reveal" : ""}`}>
          <nav className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-3">
            <Logo size={38} />
            <div className="flex items-center gap-5">
              <a href="#about-plan" className="link">
                About &amp; Plan
              </a>
              <button type="button" onClick={onSignIn} className="link">
                Sign in
              </button>
            </div>
          </nav>

          <div className="max-w-6xl w-full mx-auto my-auto px-4 sm:px-6">
            <div ref={heroText} className="hero-text space-y-7">
              <Headline />
              <p className="reveal-item text-body text-soft max-w-md" style={{ "--delay": "720ms" }}>
                Snap a photo of any crop leaf, and get the problem, reason, and safe remedies.
              </p>
              <div
                className="reveal-item flex flex-wrap items-center gap-x-6 gap-y-2"
                style={{ "--delay": "840ms" }}
              >
                <button type="button" onClick={onSignIn} className="btn">
                  Get Started / Sign in
                  <ArrowRight className="arrow" />
                </button>
                <a href="#about-plan" className="link">
                  See How It Works
                </a>
              </div>
            </div>
          </div>
        </div>
        <div className="hero-run" />
      </section>

      <section ref={steps} id="about-plan" className="steps max-w-6xl mx-auto px-4 sm:px-6">
        <div className="steps-pin">
          <p className="text-label font-semibold text-soft">About Us &amp; Our Plan</p>
          <ol className="steps-list">
            {STEPS.map((s, i) => (
              <li key={s.title} className="step" data-on={i === step} style={{ "--step": i }}>
                <h2 className="step-name text-title font-semibold">{s.title}</h2>
                <div className="step-detail">
                  <p className="text-body text-soft max-w-md">{s.desc}</p>
                  <img src={`/work/${s.screen}.webp`} alt={s.alt} loading="lazy" className="step-screen" />
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-20 space-y-16">
        <div className="grid md:grid-cols-12 gap-10 items-center">
          <img
            src="/images/smart-scan.jpg"
            alt="Farmer scanning a green leaf with smartphone"
            loading="lazy"
            className="md:col-span-5 w-full aspect-[4/3] object-cover rounded-2xl"
          />
          <div className="md:col-span-7 space-y-5">
            <h2 className="text-title font-semibold">Safe, transparent plant health guidance built for Kerala.</h2>
            <p className="text-body text-soft">
              KrishiAI bridges modern vision AI and responsible agricultural practices. Farmers get
              immediate answers in plain English or Malayalam, while chemical recommendations remain
              strictly gated by official CIB&amp;RC lists and Kerala/India pesticide bans.
            </p>
            <p className="text-body text-soft">
              Snap a photo of any crop leaf, lock your GPS district, and get the exact crop name,
              problem, reason, safe remedies, 30-day weather precautions, and downloadable PDF or PNG reports.
            </p>
            <ul className="grid sm:grid-cols-2 gap-3 text-label">
              {POINTS.map((point) => (
                <li key={point} className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-soft shrink-0" />
                  {point}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <figure className="space-y-4">
          <img
            src="/images/kerala-hero.jpg"
            alt="Lush green paddy fields and coconut palms in Kerala"
            loading="lazy"
            className="w-full aspect-[16/10] sm:aspect-[21/9] object-cover rounded-2xl"
          />
          <figcaption className="space-y-1 text-label text-soft">
            <p className="font-semibold text-ink">Direct Farmer-to-AI Assistant</p>
            <p>Works on any crop · Verified CIB&amp;RC safety gate · 30-day Open-Meteo forecasts</p>
            <p>Built for Kerala Farmers · English &amp; മലയാളം</p>
          </figcaption>
        </figure>

        <footer className="pt-8 border-t border-line flex flex-wrap items-center justify-between gap-3 text-label text-soft">
          <span>KrishiAI · Kerala Farm Assistant</span>
          <span>Direct Farmer-to-AI Crop Care</span>
          <span className="w-full">
            Rice leaf photos:{" "}
            <a
              className="underline"
              href="https://huggingface.co/datasets/Project-AgML/rice_leaf_disease_classification_bd"
            >
              IoT-RiceMobileNet leaf set
            </a>{" "}
            by Masud et al.,{" "}
            <a className="underline" href="https://creativecommons.org/licenses/by/4.0/">
              CC BY 4.0
            </a>
            , cropped.
          </span>
        </footer>
      </section>
    </div>
  );
}
