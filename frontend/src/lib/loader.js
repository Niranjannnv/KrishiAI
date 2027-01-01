/** The loading screen is in index.html, so it shows before any of the app's code arrives. */
const screen = () => document.getElementById("loader");

/** From 0 to 1. The leaf on the loading screen grows with it. */
export function setLoaded(part) {
  screen()?.style.setProperty("--loaded", String(Math.min(1, Math.max(0, part))));
}

export function showLoader() {
  const el = screen();
  if (!el || !el.hidden) return;
  setLoaded(0);
  el.hidden = false;
  el.classList.remove("done");
}

/** Fades the loading screen out. Resolves when the page below may start to move. */
export function hideLoader() {
  const el = screen();
  if (!el || el.hidden) return Promise.resolve();
  setLoaded(1);
  return new Promise((resolve) => {
    setTimeout(() => {
      el.classList.add("done");
      resolve();
      setTimeout(() => {
        if (el.classList.contains("done")) el.hidden = true;
      }, 600);
    }, 350); // Let the leaf finish first
  });
}
