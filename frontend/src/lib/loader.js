/** The loading screen is in index.html, so it shows before the app's code arrives. It shows once, never between pages. */
const screen = () => document.getElementById("loader");

export const isLoaderOpen = () => Boolean(screen() && !screen().hidden && !screen().classList.contains("done"));

/** From 0 to 1. The name on the loading screen fills with it. */
export function setLoaded(part) {
  screen()?.style.setProperty("--loaded", String(Math.min(1, Math.max(0, part))));
}

/** Fades the loading screen out. Resolves when the page below may start to move. */
export function hideLoader() {
  if (!isLoaderOpen()) return Promise.resolve();
  setLoaded(1);
  return new Promise((resolve) => {
    setTimeout(() => {
      const el = screen();
      el.classList.add("done");
      resolve();
      setTimeout(() => (el.hidden = true), 600);
    }, 400); // Let the name fill first
  });
}
