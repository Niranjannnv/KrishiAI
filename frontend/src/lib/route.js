/** The address of each page. The browser's Back button follows these. */
export const HOME = "/";
export const SIGN_IN = "/sign-in";
export const CODE = "/sign-in/code";
export const FARM = "/farmer";
export const ADMIN = "/admin";

/** What the browser tab says on each page. */
export const TITLES = {
  [HOME]: "KrishiAI · Protect your crops with instant AI care",
  [SIGN_IN]: "Sign in · KrishiAI",
  [CODE]: "Enter your code · KrishiAI",
  [FARM]: "Farmer page · KrishiAI",
  [ADMIN]: "Admin page · KrishiAI",
};
const PAGES = Object.keys(TITLES);
export const isSignIn = (path) => path === SIGN_IN || path === CODE;

/** The page for an address. An address that we do not know is the front page. */
export function pageOf({ pathname, hash = "" }) {
  if (hash === "#/admin") return ADMIN;
  const path = pathname.replace(/\/+$/, "") || HOME;
  return PAGES.includes(path) ? path : HOME;
}

/** Where a visitor belongs instead of this page, or null when the page is right. */
export function sendTo(path, signedIn, start = false) {
  if (path === FARM && !signedIn) return SIGN_IN;
  if (signedIn && start && path === HOME) return FARM; // someone who is signed in opens the site
  return null;
}

/** How many steps back the last page before sign-in is, so that Back never returns to a used code. */
export const stepsIn = (from, steps, to) => (isSignIn(to) ? (isSignIn(from) ? steps : 0) + 1 : 0);
