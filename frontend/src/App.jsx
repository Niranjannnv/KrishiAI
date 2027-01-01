import React, { Suspense, lazy, useEffect, useState } from "react";
import { LogOut, Sparkles, X } from "lucide-react";
import { apiRequest } from "./api";
import Logo from "./components/Logo";
import Home from "./components/Home";

const LoginView = lazy(() => import("./components/LoginView"));
const FarmerView = lazy(() => import("./components/FarmerView"));
const DemoView = lazy(() => import("./components/DemoView"));
const OfficerQueue = lazy(() => import("./components/OfficerQueue"));
const AdminView = lazy(() => import("./components/AdminView"));

export default function App() {
  const [isAdminRoute, setIsAdminRoute] = useState(
    () => window.location.pathname === "/admin" || window.location.hash === "#/admin"
  );
  const [isDemoRoute, setIsDemoRoute] = useState(() => window.location.pathname === "/demo");
  const [signingIn, setSigningIn] = useState(false);
  const [token, setToken] = useState(() => localStorage.getItem("kfa_token") || "");
  const [user, setUser] = useState(null);
  const [welcomeBanner, setWelcomeBanner] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const onPop = () => {
      setIsAdminRoute(window.location.pathname === "/admin" || window.location.hash === "#/admin");
      setIsDemoRoute(window.location.pathname === "/demo");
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

  function showDemo(open) {
    window.history.pushState({}, "", open ? "/demo" : "/");
    window.scrollTo(0, 0);
    setIsDemoRoute(open);
  }

  function showSignIn(open) {
    window.scrollTo(0, 0);
    setSigningIn(open);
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
      <Suspense fallback={<div className="min-h-screen bg-[#070A18] text-paper flex items-center justify-center text-label">Loading Admin...</div>}>
        <AdminView onExitAdmin={exitAdminPortal} />
      </Suspense>
    );
  }

  if (isDemoRoute) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-paper flex items-center justify-center text-label">Loading demo...</div>}>
        <DemoView onExit={() => showDemo(false)} />
      </Suspense>
    );
  }

  if (!token || !user) {
    return (
      <>
        {error && (
          <div className="border-b border-danger bg-paper text-danger text-center text-label py-1.5">{error}</div>
        )}
        {signingIn ? (
          <Suspense fallback={<div className="min-h-screen" />}>
            <LoginView onLogin={handleLogin} onBack={() => showSignIn(false)} />
          </Suspense>
        ) : (
          <Home onSignIn={() => showSignIn(true)} onTryDemo={() => showDemo(true)} />
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen bg-paper">
      <header className="bg-paper border-b border-line sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 min-h-16 flex flex-wrap items-center justify-between gap-x-2">
          <div className="flex items-center gap-2">
            <Logo size={36} />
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
        <Suspense fallback={<div className="max-w-3xl mx-auto p-6 text-center text-label text-soft">Loading workspace...</div>}>
          {user.role === "officer" ? (
            <OfficerQueue token={token} />
          ) : (
            <FarmerView
              key={user.uid}
              token={token}
              user={user}
              onLangChange={(l) => setUser({ ...user, preferred_lang: l })}
            />
          )}
        </Suspense>
      </main>
    </div>
  );
}
