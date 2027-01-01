import React from "react";
import { AlertTriangle, Check } from "lucide-react";
import { useAction } from "../lib/useAction";

const WORDS = {
  en: { done: "Done", failed: "Try again" },
  ml: { done: "പൂർത്തിയായി", failed: "വീണ്ടും ശ്രമിക്കുക" },
};

/**
 * A button that shows loading, then success or an error, in the button itself.
 * `compact` shows the result as an icon only, for small buttons in a row.
 */
export function StateButton({ state, busyText, lang = "en", compact, disabled, children, type = "button", ...props }) {
  const words = WORDS[lang] || WORDS.en;
  const labels = {
    idle: children,
    loading: (
      <>
        <span className="spinner" aria-hidden="true" />
        {busyText ?? children}
      </>
    ),
    success: (
      <>
        <Check className="w-4 h-4" aria-hidden="true" />
        <span className={compact ? "sr-only" : ""}>{words.done}</span>
      </>
    ),
    error: (
      <>
        <AlertTriangle className="w-4 h-4" aria-hidden="true" />
        <span className={compact ? "sr-only" : ""}>{words.failed}</span>
      </>
    ),
  };
  return (
    <button
      type={type}
      data-state={state === "idle" ? undefined : state}
      disabled={disabled || state === "loading"}
      {...props}
    >
      <span className="states" aria-live="polite">
        {Object.entries(labels).map(([name, label]) => (
          <span key={name} data-shown={name === state}>
            {label}
          </span>
        ))}
      </span>
    </button>
  );
}

/** A StateButton that runs its own task when it is clicked. */
export function ActionButton({ action, ...props }) {
  const [state, run] = useAction(action);
  return <StateButton state={state} onClick={() => run()} {...props} />;
}
