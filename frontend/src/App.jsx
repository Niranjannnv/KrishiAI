import React, { Suspense, lazy, useEffect, useState } from "react";
import { LogOut, Sparkles, X } from "lucide-react";
import { apiRequest } from "./api";
import Logo from "./components/Logo";
import LoginView from "./components/LoginView";

const FarmerView = lazy(() => import("./components/FarmerView"));
const DemoView = lazy(() => import("./components/DemoView"));
const OfficerQueue = lazy(() => import("./components/OfficerQueue"));
const AdminView = lazy(() => import("./components/AdminView"));

export default function App() {
  const [isAdminRoute, setIsAdminRoute] = useState(
    () => window.location.pathname === "/admin" || window.location.hash === "#/admin"
  );
  const [isDemoRoute, setIsDemoRoute] = useState(() => window.location.pathname === "/demo");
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
  }

  if (isAdminRoute) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#070A18] text-white flex items-center justify-center text-sm">Loading Admin...</div>}>
        <AdminView onExitAdmin={exitAdminPortal} />
      </Suspense>
    );
  }

  if (isDemoRoute) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#F5F5F7] flex items-center justify-center text-sm">Loading demo...</div>}>
        <DemoView onExit={() => showDemo(false)} />
      </Suspense>
    );
  }

  if (!token || !user) {
    return (
      <>
        {error && (
          <div className="bg-red-600 text-white text-center text-xs py-1.5">{error}</div>
        )}
        <LoginView onLogin={handleLogin} onTryDemo={() => showDemo(true)} />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F5F7]">
      <header className="bg-white/85 backdrop-blur border-b border-black/5 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Logo size={36} />
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#F2F2F4] text-[#0A0A0B] font-medium capitalize">
              {user.role}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-[#0A0A0B]/60 hidden sm:inline">{user.display_name}</span>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0A0A0B]/70 hover:text-[#0A0A0B] cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sign out
            </button>
          </div>
        </div>
      </header>

      {welcomeBanner && (
        <div className="max-w-3xl mx-auto px-4 pt-4">
          <div className="bg-[#0A0A0B] text-white rounded-2xl p-4 shadow-lg flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 text-sm">
              <Sparkles className="w-5 h-5 text-[#16A34A] shrink-0 mt-0.5" />
              <p>{welcomeBanner}</p>
            </div>
            <button
              onClick={() => setWelcomeBanner("")}
              className="text-emerald-200 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <main className="py-4">
        <Suspense fallback={<div className="max-w-3xl mx-auto p-6 text-center text-sm text-[#0A0A0B]/60">Loading workspace...</div>}>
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
