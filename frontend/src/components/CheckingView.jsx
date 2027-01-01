import React, { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import FullScreen from "./FullScreen";

const SLOW_AFTER = 15; // seconds

const WORDS = {
  en: {
    title: "Checking your plant",
    send: "Sending your photo",
    sent: "Photo sent",
    look: "AI is looking at your photo",
    find: "It looks for the crop, the problem, safe steps and today's weather.",
    show: "Show your answer",
    seconds: "sec",
    slow: "This is taking longer than usual. Please keep this page open.",
    close: "Close. The check continues.",
  },
  ml: {
    title: "നിങ്ങളുടെ ചെടി പരിശോധിക്കുന്നു",
    send: "ഫോട്ടോ അയയ്ക്കുന്നു",
    sent: "ഫോട്ടോ അയച്ചു",
    look: "AI നിങ്ങളുടെ ഫോട്ടോ പരിശോധിക്കുന്നു",
    find: "വിള, പ്രശ്നം, സുരക്ഷിതമായ നടപടികൾ, ഇന്നത്തെ കാലാവസ്ഥ എന്നിവ നോക്കുന്നു.",
    show: "ഉത്തരം കാണിക്കുക",
    seconds: "സെ.",
    slow: "സാധാരണയിലും കൂടുതൽ സമയമെടുക്കുന്നു. ഈ പേജ് തുറന്നു വയ്ക്കുക.",
    close: "അടയ്ക്കുക. പരിശോധന തുടരും.",
  },
};

function Step({ state, children, detail }) {
  return (
    <li className={`flex gap-3 ${state === "waiting" ? "text-soft" : "text-ink"}`}>
      <span className="flex size-6 shrink-0 items-center justify-center" aria-hidden="true">
        {state === "done" && <Check className="size-5 text-accent" />}
        {state === "now" && <span className="spinner text-accent" />}
        {state === "waiting" && <span className="size-2 rounded-full bg-line" />}
      </span>
      <span>
        {children}
        {detail && <span className="block text-label text-soft">{detail}</span>}
      </span>
    </li>
  );
}

/** Shown while the AI works. Each tick is a real event, not a guess. */
export default function CheckingView({ lang, photo, sent, onClose }) {
  const words = WORDS[lang] || WORDS.en;
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const start = Date.now();
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <FullScreen label={words.title} onClose={onClose} className="bg-paper">
      <button type="button" onClick={onClose} aria-label={words.close} className="camera-close">
        <X className="size-6" />
      </button>
      <div className="mx-auto flex min-h-full max-w-sm flex-col justify-center gap-6 px-6 py-20">
        <div className="scan">
          <img src={photo} alt="" className="size-full object-cover" />
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-title font-semibold text-ink">{words.title}</h2>
          <span className="shrink-0 text-label tabular-nums text-soft">
            {seconds} {words.seconds}
          </span>
        </div>
        <ol className="space-y-3 text-body" aria-live="polite">
          <Step state={sent ? "done" : "now"}>{sent ? words.sent : words.send}</Step>
          <Step state={sent ? "now" : "waiting"} detail={sent && words.find}>
            {words.look}
          </Step>
          <Step state="waiting">{words.show}</Step>
        </ol>
        <p role="status" className="min-h-10 text-label text-soft">
          {seconds >= SLOW_AFTER && words.slow}
        </p>
      </div>
    </FullScreen>
  );
}
