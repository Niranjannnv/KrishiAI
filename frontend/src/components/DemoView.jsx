import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { SAMPLES, answerCheck, createCheck, explain } from "../demo";
import Logo from "./Logo";
import OfficerQueue from "./OfficerQueue";
import ReportCard from "./ReportCard";

const STEPS = ["Farmer sends a photo", "Officer checks it", "Farmer gets the answer"];

/** The farmer and officer journey on sample data. Nothing is sent or saved. */
export default function DemoView({ onExit }) {
  const [sample, setSample] = useState(null);
  const [check, setCheck] = useState(null);
  const [asOfficer, setAsOfficer] = useState(false);
  const headingRef = useRef(null);

  const answered = check?.status === "officer_resolved";
  const step = answered ? 2 : asOfficer ? 1 : 0;
  const heading = answered
    ? "The farmer now sees this"
    : asOfficer
      ? "Now you are the officer"
      : check
        ? "This is what the farmer sees first"
        : "You are a farmer. Choose a photo to send.";

  useEffect(() => {
    if (!check) return;
    window.scrollTo(0, 0);
    headingRef.current?.focus({ preventScroll: true });
  }, [heading]);

  // Stands in for the server, so that the demo uses the real officer page
  const request = useCallback(
    async (_path, { body } = {}) => {
      if (!body) return [check];
      setCheck(answerCheck(check, body.final_diagnosis));
      return {};
    },
    [check]
  );

  function choose(next) {
    setSample(next);
    setCheck(createCheck(next));
  }

  function restart() {
    setSample(null);
    setCheck(null);
    setAsOfficer(false);
    window.scrollTo(0, 0);
  }

  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="max-w-3xl mx-auto px-4 py-5 flex items-center justify-between gap-3">
        <Logo size={38} />
        <button
          type="button"
          onClick={onExit}
          className="link"
        >
          <ArrowLeft className="arrow arrow-back" />
          Leave demo
        </button>
      </header>

      <main className="max-w-3xl mx-auto px-4 pb-12 space-y-5">
        <p className="p-3.5 rounded-xl border border-line text-label text-ink">
          This demo uses prepared sample results, not a live AI. Nothing is sent or saved.
        </p>

        <ol className="grid grid-cols-3 gap-2 text-label">
          {STEPS.map((label, i) => (
            <li
              key={label}
              aria-current={i === step ? "step" : undefined}
              className={`pt-2 border-t-2 ${
                i <= step ? "border-accent text-ink" : "border-line text-soft"
              } ${i === step ? "font-semibold" : ""}`}
            >
              {label}
            </li>
          ))}
        </ol>

        <h1 ref={headingRef} tabIndex={-1} className="text-title font-semibold focus:outline-none">
          {heading}
        </h1>

        {!check && (
          <div className="grid sm:grid-cols-3 gap-4">
            {SAMPLES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => choose(s)}
                className="card-button surface rounded-2xl overflow-hidden"
              >
                <img src={s.image} alt="" className="w-full aspect-[4/3] object-cover" />
                <span className="block p-4 text-label font-medium">{s.title}</span>
              </button>
            ))}
          </div>
        )}

        {check && !asOfficer && (
          <>
            <p className="text-label text-soft">
              The AI has a guess, but it can be wrong. So the farmer is told it is not confirmed, and the photo goes
              to an officer.
            </p>
            <button type="button" onClick={() => setAsOfficer(true)} className="btn">
              Answer it as the officer
              <ArrowRight className="arrow" />
            </button>
          </>
        )}

        {asOfficer && !answered && (
          <>
            <p className="text-label text-soft">
              Hint: the experts who made this photo set labelled this leaf <strong>{sample.expertLabel}</strong>.
            </p>
            <div className="-mx-4">
              <OfficerQueue token="demo" request={request} />
            </div>
          </>
        )}

        {answered && (
          <>
            <p className="text-label text-soft">{explain(sample, check.problem)}</p>
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={restart} className="btn">
                Try another photo
              </button>
              <button
                type="button"
                onClick={onExit}
                className="link"
              >
                Go to the real app
              </button>
            </div>
          </>
        )}

        {check && (!asOfficer || answered) && (
          <div className="surface p-6 rounded-2xl">
            <ReportCard item={check} />
          </div>
        )}

        <p className="text-label text-soft">
          Leaf photos:{" "}
          <a
            className="underline"
            href="https://huggingface.co/datasets/Project-AgML/rice_leaf_disease_classification_bd"
          >
            IoT-RiceMobileNet rice leaf set
          </a>{" "}
          by Masud et al.,{" "}
          <a className="underline" href="https://creativecommons.org/licenses/by/4.0/">
            CC BY 4.0
          </a>
          , cropped and made smaller.
        </p>
      </main>
    </div>
  );
}
