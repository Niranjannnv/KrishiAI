import React, { Suspense, lazy, useEffect, useRef, useState } from "react";
import { LogOut, Sparkles, X } from "lucide-react";
import { apiRequest } from "./api";
import { Loaded, Loading } from "./components/Loading";
import Logo from "./components/Logo";
import { openPage } from "./lib/openPage";
import { ADMIN, CODE, FARM, HOME, SIGN_IN, TITLES, isSignIn, pageOf, sendTo, stepsIn } from "./lib/route";
import { SmoothScroll } from "./lib/smoothScroll";

const Landing = lazy(() => import("./landing/Landing"));
const loadLogin = () => import("./components/LoginView");
const LoginView = lazy(loadLogin);
const FarmerView = lazy(() => import("./components/FarmerView"));
const AdminView = lazy(() => import("./components/AdminView"));

export default function App() {
  const [path, setPath] = useState(() => {
    const here = pageOf(window.location);
    const better = sendTo(here, Boolean(localStorage.getItem("kfa_token")), true);
    if (better) window.history.replaceState({}, "", better);
    return better || here;
  });
  const isAdminRoute = path === ADMIN;
  const entering = useRef(false); // from a correct code to the farm page
  const [token, setToken] = useState(() => localStorage.getItem("kfa_token") || "");
  const [user, setUser] = useState(null);
  const [welcomeBanner, setWelcomeBanner] = useState("");
  const [error, setError] = useState("");

  function navigate(to, { replace = false } = {}) {
    const steps = window.history.state?.steps || 0;
    if (replace) window.history.replaceState({ steps }, "", to);
    else window.history.pushState({ steps: stepsIn(path, steps, to) }, "", to);
    window.scrollTo(0, 0);
    setPath(to);
  }

  useEffect(() => void (document.title = TITLES[path]), [path]);

  useEffect(() => {
    window.history.scrollRestoration = "manual"; // the page it remembers is not there yet
    const onPop = () => {
      if (entering.current) return;
      const next = pageOf(window.location);
      setPath((now) => {
        if (next !== now) window.scrollTo(0, 0);
        return next;
      });
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Back to the page before sign-in, then on to the farm page. So Back never shows a used code again.
  async function enterFarm() {
    const steps = window.history.state?.steps || 0;
    if (!steps) return navigate(FARM, { replace: true });
    entering.current = true;
    await new Promise((done) => {
      window.addEventListener("popstate", done, { once: true });
      setTimeout(done, 1000);
      window.history.go(-steps);
    });
    entering.current = false;
    window.history.pushState({ steps: 0 }, "", FARM);
    window.scrollTo(0, 0);
    setPath(FARM);
  }

  useEffect(() => {
    if (token && isSignIn(path) && !entering.current) enterFarm();
    const better = sendTo(path, Boolean(token));
    if (better) navigate(better, { replace: true });
  }, [token, path]);

  useEffect(() => {
    if (isAdminRoute) return;
    if (!token) {
      setUser(null);
      return;
    }
    apiRequest("/api/auth/me", { token })
      .then((u) => {
        setUser(u);
        setError("");
      })
      .catch((err) => {
        setError(err.message);
        setToken("");
        localStorage.removeItem("kfa_token");
      });
  }, [token, isAdminRoute]);

  // Get the sign-in page while the visitor reads the front page, so it opens at once
  useEffect(() => {
    if (token || isAdminRoute) return;
    const later = setTimeout(() => loadLogin().catch(() => {}), 2500);
    return () => clearTimeout(later);
  }, [token, isAdminRoute]);

  /** Opens a page in a circle that grows from the button. */
  function show(to, event) {
    const ready = to === SIGN_IN ? loadLogin().catch(() => {}) : null; // The page's own loading shows any error
    openPage(event?.currentTarget, ready, () => navigate(to));
  }

  function handleLogin(newToken, welcomeMsg = "") {
    localStorage.setItem("kfa_token", newToken);
    setError("");
    setToken(newToken);
    if (welcomeMsg) setWelcomeBanner(welcomeMsg);
  }

  function handleLogout() {
    localStorage.removeItem("kfa_token");
    setToken("");
    setUser(null);
    setWelcomeBanner("");
    navigate(HOME);
  }

  if (isAdminRoute) {
    return (
      <Suspense fallback={<Loading />}>
        <AdminView onExitAdmin={() => navigate(HOME)} />
        <SmoothScroll />
        <Loaded />
      </Suspense>
    );
  }

  const notice = error && (
    <div className="relative z-10 border-b border-danger bg-paper text-danger text-center text-label py-1.5">{error}</div>
  );

  if (path === HOME) {
    return (
      <>
        {notice}
        <Suspense fallback={<Loading />}>
          <Landing onSignIn={(e) => show(token ? FARM : SIGN_IN, e)} />
        </Suspense>
      </>
    );
  }

  if (isSignIn(path) && !token) {
    return (
      <>
        {notice}
        <Suspense fallback={<Loading />}>
          <LoginView
            codeStep={path === CODE}
            onCode={() => navigate(CODE)}
            onNoCode={() => navigate(SIGN_IN, { replace: true })}
            onLogin={handleLogin}
            onHome={(e) => show(HOME, e)}
          />
          <Loaded />
        </Suspense>
      </>
    );
  }

  if (path !== FARM || !user) return <Loading />;

  return (
    <div className="min-h-screen bg-paper">
      <SmoothScroll />
      <header className="bg-paper border-b border-line sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 min-h-16 flex flex-wrap items-center justify-between gap-x-2">
          <div className="flex items-center gap-2">
            <Logo />
            <span className="text-label px-2.5 py-0.5 rounded-full border border-line text-ink font-medium capitalize">
              {user.role}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-label text-soft hidden sm:inline">{user.display_name}</span>
            <button
              onClick={handleLogout}
              className="link"
            >
              <LogOut className="w-4 h-4" />
              Sign out
            </button>
          </div>
        </div>
      </header>

      {welcomeBanner && (
        <div className="max-w-3xl mx-auto px-4 pt-4">
          <div className="surface rounded-2xl p-4 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 text-label">
              <Sparkles className="w-5 h-5 text-soft shrink-0 mt-0.5" />
              <p>{welcomeBanner}</p>
            </div>
            <button
              onClick={() => setWelcomeBanner("")}
              aria-label="Close message"
              className="link px-3"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <main className="py-4">
        <Suspense fallback={<Loading />}>
          <FarmerView
            key={user.uid}
            token={token}
            user={user}
            onLangChange={(l) => setUser({ ...user, preferred_lang: l })}
          />
          <Loaded />
        </Suspense>
      </main>
    </div>
  );
}
