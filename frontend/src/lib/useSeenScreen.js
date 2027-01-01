import { useEffect } from "react";

const WRITING = "input:not([type=button]):not([type=checkbox]):not([type=file]), textarea";

/** Keeps a full-screen page inside the part of the screen that the keyboard leaves free. */
export function useSeenScreen(ref) {
  useEffect(() => {
    const seen = window.visualViewport;
    if (!seen) return;
    const fit = () => {
      const el = ref.current;
      if (!el || seen.scale > 1.01) return; // the visitor zooms in
      const keyboard = seen.height < window.innerHeight * 0.8 && Boolean(document.activeElement?.matches(WRITING));
      const changed = el.hasAttribute("data-keyboard") !== keyboard;
      el.style.top = keyboard ? `${seen.offsetTop}px` : "";
      el.style.height = keyboard ? `${seen.height}px` : "";
      el.toggleAttribute("data-keyboard", keyboard);
      if (changed && keyboard) document.activeElement.scrollIntoView({ block: "center" });
    };
    fit();
    seen.addEventListener("resize", fit);
    seen.addEventListener("scroll", fit);
    return () => {
      seen.removeEventListener("resize", fit);
      seen.removeEventListener("scroll", fit);
    };
  }, [ref]);
}
