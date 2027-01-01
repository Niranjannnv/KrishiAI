import React, { Suspense, lazy, useEffect, useState } from "react";
import { LogOut, Sparkles, X } from "lucide-react";
import { apiRequest } from "./api";
import { Loaded, Loading } from "./components/Loading";
import Logo from "./components/Logo";
import { openPage } from "./lib/openPage";
import { SmoothScroll } from "./lib/smoothScroll";

const Landing = lazy(() => import("./landing/Landing"));
const loadLogin = () => import("./components/LoginView");
const LoginView = lazy(loadLogin);
const FarmerView = lazy(() => import("./components/FarmerView"));
const AdminView = lazy(() => import("./components/AdminView"));

export default function App() {
  const [isAdminRoute, setIsAdminRoute] = useState(
    () => window.location.pathname === "/admin" || window.location.hash === "#/admin"
  );
  const [signingIn, setSigningIn] = useState(false);
  const [token, setToken] = useState(() => localStorage.getItem("kfa_token") || "");
  const [user, setUser] = useState(null);
  const [welcomeBanner, setWelcomeBanner] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const onPop = () => {
      setIsAdminRoute(window.location.pathname === "/admin" || window.location.hash === "#/admin");
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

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

  function showSignIn(open, event) {
    const ready = open ? loadLogin().catch(() => {}) : null; // The page's own loading shows any error
    openPage(event?.currentTarget, ready, () => {
      window.scrollTo(0, 0);
      setSigningIn(open);
    });
  }

  function openAdminPortal() {
    window.history.pushState({}, "", "/admin");
    setIsAdminRoute(true);
  }

  function exitAdminPortal() {
    window.history.pushState({}, "", "/");
    setIsAdminRoute(false);
  }

  function handleLogin(newToken, welcomeMsg = "") {
    localStorage.setItem("kfa_token", newToken);
    setToken(newToken);
    if (welcomeMsg) setWelcomeBanner(welcomeMsg);
  }

  function handleLogout() {
    localStorage.removeItem("kfa_token");
    setToken("");
    setUser(null);
    setWelcomeBanner("");
    setSigningIn(false);
  }

  if (isAdminRoute) {
    return (
      <Suspense fallback={<Loading />}>
        <AdminView onExitAdmin={exitAdminPortal} />
        <SmoothScroll />
        <Loaded />
      </Suspense>
    );
  }

  if (token && !user && !error) return <Loading />;

  if (!token || !user) {
    return (
      <>
        {error && (
          <div className="border-b border-danger bg-paper text-danger text-center text-label py-1.5">{error}</div>
        )}
        {signingIn ? (
          <Suspense fallback={<Loading />}>
            <LoginView onLogin={handleLogin} onHome={(e) => showSignIn(false, e)} />
            <Loaded />
          </Suspense>
        ) : (
          <Suspense fallback={<Loading />}>
            <Landing onSignIn={(e) => showSignIn(true, e)} />
          </Suspense>
        )}
      </>
    );
  }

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
