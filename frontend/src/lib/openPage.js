import { flushSync } from "react-dom";

/**
 * Opens a page in a circle that grows from the button that was pressed, while the old page sinks back.
 * Browsers that cannot do this, and people who do not want motion, get the new page directly.
 */
export async function openPage(button, ready, change) {
  const box = button?.getBoundingClientRect(); // before waiting: the button may be gone later
  await ready;
  if (!document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return change();

  const root = document.documentElement;
  const x = box ? box.left + box.width / 2 : window.innerWidth / 2;
  const y = box ? box.top + box.height / 2 : window.innerHeight / 2;
  const far = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  root.style.setProperty("--open-x", `${x}px`);
  root.style.setProperty("--open-y", `${y}px`);
  root.style.setProperty("--open-size", `${Math.ceil(far * 1.3)}px`);
  root.classList.add("opening-page");
  const transition = document.startViewTransition(async () => {
    flushSync(change);
    await new Promise((done) => setTimeout(done, 40)); // a page that loads on its own needs a moment to appear
  });
  await transition.finished.catch(() => {});
  root.classList.remove("opening-page");
}
