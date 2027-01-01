import { useEffect } from "react";
import { hideLoader } from "../lib/loader";

/** An empty page in the right color, for the short moment before a page's code arrives. */
export function Loading() {
  return <div className="min-h-screen bg-paper" role="status" aria-label="Loading" />;
}

/** Put it beside a lazy page. It ends the loading screen when everything in the same Suspense is ready. */
export function Loaded() {
  useEffect(() => {
    hideLoader();
  }, []);
  return null;
}
