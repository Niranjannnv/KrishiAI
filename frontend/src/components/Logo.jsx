import React from "react";

/** The same name as on the front page. */
export default function Logo({ className = "text-body" }) {
  return <span className={`${className} font-semibold tracking-tight whitespace-nowrap text-ink select-none`}>KrishiAI</span>;
}
