import { useEffect, useLayoutEffect } from "react";
import { hideLoader, showLoader } from "../lib/loader";

/** Shows the loading screen for as long as it is on the page's tree. Use it as a Suspense fallback. */
export function Loading() {
  useLayoutEffect(() => showLoader(), []);
  return <div className="min-h-screen bg-paper" role="status" aria-label="Loading" />;
}

/** Put it beside a lazy page. It opens the page when everything in the same Suspense is ready. */
export function Loaded() {
  useEffect(() => {
    hideLoader();
  }, []);
  return null;
}
