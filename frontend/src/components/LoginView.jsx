import React, { useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Camera,
  CloudRain,
  FileDown,
  Sparkles,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
} from "lucide-react";
import { apiRequest } from "../api";
import { isFirebaseConfigured, signInWithGooglePopup } from "../firebase";
import { OtpTwofold } from "../otp-twofold/OtpTwofold";
import Logo from "./Logo";

const PLAN_PILLARS = [
  {
    icon: Camera,
    title: "Exact Crop & Leaf Scan",
    desc: "Take a live photo or upload from your phone. EXIF/GPS metadata is stripped for privacy before AI analysis.",
  },
  {
    icon: Sparkles,
    title: "Instant Reason & Remedies",
    desc: "Gemini Vision identifies the exact crop, explains why symptoms appeared, and gives safe field remedies in English or Malayalam.",
  },
  {
    icon: CloudRain,
    title: "Local Weather Spray Rules",
    desc: "Checks Open-Meteo 24-hour rain and wind forecasts plus a 30-day outlook for your exact GPS coordinates.",
  },
  {
    icon: FileDown,
    title: "Saved History & PDF Reports",
    desc: "Every check is stored in your history. Download a full report with your crop photo and remedies as a PDF or PNG image.",
  },
];

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export default function LoginView({ onLogin, onTryDemo }) {
  const [page, setPage] = useState("home"); // "home" | "login"
  const [otpMode, setOtpMode] = useState("email"); // "email" | "phone"
  const [otpEmail, setOtpEmail] = useState("");
  const [phoneDigits, setPhoneDigits] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [devOtpHint, setDevOtpHint] = useState("");
  const [pendingAuth, setPendingAuth] = useState(null);
  const [needsProfile, setNeedsProfile] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [age, setAge] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const verifiedPayloadRef = useRef(null);

  const fullPhone = `+91${phoneDigits.replace(/\D/g, "").slice(0, 10)}`;

  async function handleGoogleAuth() {
    setError("");
    if (!isFirebaseConfigured) {
      if (import.meta.env.DEV) {
        onLogin("demo-farmer", "Practice login: you are using the sample farmer account.");
      } else {
        setError("Google sign-in is not available right now. Please use a code instead.");
      }
      return;
    }
    setLoading(true);
    try {
      const idToken = await signInWithGooglePopup();
      const res = await apiRequest("/api/auth/firebase-login", {
        method: "POST",
        body: { id_token: idToken },
      });
      onLogin(res.token, res.welcome_message || "");
    } catch (err) {
      setError(`Google Sign-in failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  async function handleOtpRequest(e) {
    e.preventDefault();
    setError("");
    if (otpMode === "phone" && phoneDigits.replace(/\D/g, "").length !== 10) {
      setError("Please enter a valid 10-digit Indian mobile number.");
      return;
    }
    if (otpMode === "email" && (!otpEmail.includes("@") || !otpEmail.includes("."))) {
      setError("Please enter a valid email address.");
      return;
    }
    setLoading(true);
    try {
      const endpoint = otpMode === "email" ? "/api/auth/email-otp/send" : "/api/auth/otp/send";
      const payload = otpMode === "email" ? { email: otpEmail.trim() } : { phone: fullPhone };
      const res = await apiRequest(endpoint, { method: "POST", body: payload });
      setOtpSent(true);
      setDevOtpHint(res.dev_otp || "");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function verifyWithBackend(code) {
    try {
      const endpoint = otpMode === "email" ? "/api/auth/email-otp/verify" : "/api/auth/otp/verify";
      const payload = otpMode === "email" ? { email: otpEmail.trim(), code } : { phone: fullPhone, code };
      const res = await apiRequest(endpoint, { method: "POST", body: payload });
      verifiedPayloadRef.current = res;
      return { ok: true };
    } catch (err) {
      const msg = (err.message || "").toLowerCase();
      if (msg.includes("too many")) {
        return { ok: false, locked: true };
      }
      return { ok: false, attemptsLeft: 4 };
    }
  }

  async function resendWithBackend() {
    const endpoint = otpMode === "email" ? "/api/auth/email-otp/send" : "/api/auth/otp/send";
    const payload = otpMode === "email" ? { email: otpEmail.trim() } : { phone: fullPhone };
    const res = await apiRequest(endpoint, { method: "POST", body: payload });
    setDevOtpHint(res.dev_otp || "");
  }

  function handleTwofoldContinue() {
    const res = verifiedPayloadRef.current;
    if (!res) return;
    if (res.needs_profile) {
      if (otpMode === "email" && otpEmail.trim()) {
        setEmail(otpEmail.trim());
      }
      setPendingAuth(res.token);
      setNeedsProfile(true);
    } else {
      onLogin(res.token, res.welcome_message || "");
    }
  }

  async function handleProfileSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await apiRequest("/api/auth/complete-profile", {
        token: pendingAuth,
        method: "POST",
        body: {
          name: fullName,
          email,
          age: Number(age),
        },
      });
      onLogin(pendingAuth, res.welcome_message || "");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Dedicated Separate Login Page
  if (page === "login") {
    return (
      <div className="min-h-screen bg-[#F5F5F7] text-[#0A0A0B] flex flex-col">
        <nav className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-5 flex items-center justify-between">
          <Logo size={38} />
          <button
            type="button"
            onClick={() => {
              setPage("home");
              setOtpSent(false);
              setNeedsProfile(false);
              setError("");
            }}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#0A0A0B]/70 hover:text-[#0A0A0B] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </button>
        </nav>

        <main className="flex-1 flex items-center justify-center p-4 pb-12">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="w-full flex flex-col items-center"
          >
            {otpSent && !needsProfile ? (
              <div className="w-full flex flex-col items-center space-y-3">
                {devOtpHint && (
                  <div className="px-4 py-2 rounded-full bg-white border border-black/10 shadow-xs text-xs text-[#0A0A0B]">
                    Local test OTP: <strong className="font-mono text-[#16A34A]">{devOtpHint}</strong>
                  </div>
                )}

                <OtpTwofold
                  theme="light"
                  accent="#16A34A"
                  destination={otpMode === "email" ? otpEmail.trim() : fullPhone}
                  resendAfter={30}
                  autoFocus
                  verify={verifyWithBackend}
                  resend={resendWithBackend}
                  onContinue={handleTwofoldContinue}
                />

                <button
                  type="button"
                  onClick={() => {
                    setOtpSent(false);
                    setDevOtpHint("");
                    setError("");
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0A0A0B]/60 hover:text-[#0A0A0B] cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Change email / mobile number
                </button>
              </div>
            ) : (
              <div className="w-full max-w-[400px] tf-surface rounded-[32px] p-7 sm:p-8 space-y-5">
                {needsProfile ? (
                  <form onSubmit={handleProfileSubmit} className="space-y-4">
                    <div className="space-y-1 text-center">
                      <h2 className="text-xl font-semibold tracking-tight text-[#0A0A0B]">
                        Complete Your Profile
                      </h2>
                      <p className="text-xs text-[#0A0A0B]/55">
                        Verified! Enter your details to receive your welcome email and save reports.
                      </p>
                    </div>

                    {error && (
                      <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                        {error}
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-medium text-[#0A0A0B]/70 mb-1">Full Name *</label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g., Rajan Nair"
                        className="w-full rounded-xl tf-well px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0A0A0B]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#0A0A0B]/70 mb-1">Email Address *</label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="e.g., rajan@gmail.com"
                        className="w-full rounded-xl tf-well px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0A0A0B]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#0A0A0B]/70 mb-1">Age *</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={3}
                        required
                        value={age}
                        onChange={(e) => setAge(e.target.value.replace(/\D/g, "").slice(0, 3))}
                        placeholder="e.g., 42"
                        className="w-full rounded-xl tf-well px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0A0A0B]"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full h-11 rounded-full bg-[#0A0A0B] hover:bg-black/85 text-white font-medium text-sm transition cursor-pointer disabled:opacity-50"
                    >
                      {loading ? "Saving..." : "Save & Continue"}
                    </button>
                  </form>
                ) : (
                  <>
                    <div className="space-y-1 text-center">
                      <h1 className="text-2xl font-semibold tracking-tight text-[#0A0A0B]">
                        Sign in to KrishiAI
                      </h1>
                      <p className="text-xs text-[#0A0A0B]/55">
                        Continue with Google or verify with a free OTP
                      </p>
                    </div>

                    {error && (
                      <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                        {error}
                      </div>
                    )}

                    {/* Single Google Box with official Google logo */}
                    <motion.button
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.99 }}
                      onClick={handleGoogleAuth}
                      disabled={loading}
                      className="w-full flex items-center justify-center gap-2.5 h-12 px-4 rounded-full bg-white border border-black/10 shadow-xs hover:bg-[#FAFAFA] text-[#0A0A0B] font-medium text-sm transition cursor-pointer disabled:opacity-50"
                    >
                      <GoogleMark />
                      <span>Continue with Google</span>
                    </motion.button>

                    <div className="relative flex py-1 items-center">
                      <div className="flex-grow border-t border-black/10" />
                      <span className="flex-shrink mx-3 text-[11px] text-[#0A0A0B]/40 uppercase font-medium">
                        or Real Free OTP
                      </span>
                      <div className="flex-grow border-t border-black/10" />
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-full tf-well">
                      <button
                        type="button"
                        onClick={() => {
                          setOtpMode("email");
                          setError("");
                        }}
                        className={`py-1.5 rounded-full text-xs font-medium cursor-pointer transition ${
                          otpMode === "email" ? "bg-[#0A0A0B] text-white" : "text-[#0A0A0B]/70"
                        }`}
                      >
                        Email OTP (Free)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOtpMode("phone");
                          setError("");
                        }}
                        className={`py-1.5 rounded-full text-xs font-medium cursor-pointer transition ${
                          otpMode === "phone" ? "bg-[#0A0A0B] text-white" : "text-[#0A0A0B]/70"
                        }`}
                      >
                        Mobile (+91)
                      </button>
                    </div>

                    <form onSubmit={handleOtpRequest} className="space-y-2.5">
                      {otpMode === "email" ? (
                        <>
                          <label className="block text-xs font-medium text-[#0A0A0B]/65">
                            Email Address (Receives real 6-digit OTP)
                          </label>
                          <input
                            type="email"
                            value={otpEmail}
                            onChange={(e) => setOtpEmail(e.target.value)}
                            placeholder="farmer@gmail.com"
                            className="w-full rounded-2xl tf-well px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#0A0A0B]"
                          />
                        </>
                      ) : (
                        <>
                          <label className="block text-xs font-medium text-[#0A0A0B]/65">
                            Indian Mobile Number
                          </label>
                          <div className="flex items-center rounded-2xl tf-well overflow-hidden focus-within:ring-2 focus-within:ring-[#0A0A0B]">
                            <span className="pl-3.5 pr-2.5 py-3 text-sm font-semibold text-[#0A0A0B]/75 border-r border-black/10 select-none">
                              +91
                            </span>
                            <input
                              type="tel"
                              inputMode="numeric"
                              maxLength={10}
                              value={phoneDigits}
                              onChange={(e) => setPhoneDigits(e.target.value.replace(/\D/g, "").slice(0, 10))}
                              placeholder="9876543210"
                              className="flex-1 bg-transparent px-3 py-3 text-sm tracking-wide focus:outline-none"
                            />
                          </div>
                        </>
                      )}
                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full h-11 rounded-full bg-[#0A0A0B] text-white text-sm font-medium hover:bg-black/85 cursor-pointer disabled:opacity-50 transition"
                      >
                        {loading ? "Sending..." : "Send 6-Digit OTP"}
                      </button>
                    </form>
                  </>
                )}
              </div>
            )}
          </motion.div>
        </main>
      </div>
    );
  }

  // Landing / Home Page
  return (
    <div className="min-h-screen bg-[#F5F5F7] text-[#0A0A0B]">
      {/* Top Navbar */}
      <nav className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex items-center justify-between">
        <Logo size={40} />
        <div className="flex items-center gap-4 sm:gap-6">
          <a
            href="#about-plan"
            className="text-xs sm:text-sm font-medium text-[#0A0A0B]/70 hover:text-[#0A0A0B] transition"
          >
            About &amp; Plan
          </a>
          <button
            type="button"
            onClick={() => setPage("login")}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0A0A0B] text-white text-xs sm:text-sm font-medium hover:bg-black/85 transition cursor-pointer"
          >
            Sign in
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-4 pb-14 grid lg:grid-cols-12 gap-10 items-center">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="lg:col-span-6 space-y-6"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white shadow-xs border border-black/5 text-[#0A0A0B]/80 text-xs font-medium">
            <span className="w-2 h-2 rounded-full bg-[#16A34A]" />
            Built for Kerala Farmers · English &amp; മലയാളം
          </div>

          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-[#0A0A0B] leading-[1.1]">
            Protect your crops with{" "}
            <span className="text-[#16A34A]">instant AI care</span> &amp; local weather rules.
          </h1>

          <p className="text-base sm:text-lg text-[#0A0A0B]/60 max-w-xl leading-relaxed">
            Snap a photo of any crop leaf, lock your GPS district, and get the exact crop name,
            problem, reason, safe remedies, 30-day weather precautions, and downloadable PDF or PNG reports.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setPage("login")}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#0A0A0B] text-white text-sm font-medium hover:bg-black/85 shadow-sm cursor-pointer"
            >
              Get Started / Sign in
              <ArrowRight className="w-4 h-4 text-[#16A34A]" />
            </motion.button>
            <button
              type="button"
              onClick={onTryDemo}
              className="px-5 py-3 rounded-full bg-white border border-[#16A34A] text-sm font-medium text-[#0A0A0B] hover:bg-[#FAFAFA] transition cursor-pointer"
            >
              Try the demo, no sign-in
            </button>
            <a
              href="#about-plan"
              className="px-5 py-3 rounded-full bg-white border border-black/10 text-sm font-medium text-[#0A0A0B] hover:bg-[#FAFAFA] transition"
            >
              See How It Works
            </a>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.08 }}
          className="lg:col-span-6"
        >
          <div className="relative rounded-[28px] overflow-hidden tf-surface aspect-[16/10] bg-[#0A0A0B]">
            <img
              src="/images/kerala-hero.jpg"
              alt="Lush green paddy fields and coconut palms in Kerala"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent flex items-end p-6">
              <div className="text-white space-y-1">
                <p className="text-[11px] uppercase tracking-wider text-emerald-400 font-semibold">
                  Direct Farmer-to-AI Assistant
                </p>
                <p className="text-sm sm:text-base font-medium">
                  Works on any crop · Verified CIB&amp;RC safety gate · 30-day Open-Meteo forecasts
                </p>
              </div>
            </div>
          </div>
        </motion.div>
      </section>

      {/* About Us & Our Plan Section */}
      <section id="about-plan" className="max-w-6xl mx-auto px-4 sm:px-6 py-14 border-t border-black/10 space-y-10">
        <div className="grid md:grid-cols-12 gap-8 items-center">
          <motion.div
            initial={{ opacity: 0, x: -16 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.45 }}
            className="md:col-span-5 rounded-[28px] overflow-hidden tf-surface aspect-[4/3] bg-stone-100"
          >
            <img
              src="/images/smart-scan.jpg"
              alt="Farmer scanning a green leaf with smartphone"
              loading="lazy"
              className="w-full h-full object-cover"
            />
          </motion.div>
          <motion.div
            initial={{ opacity: 0, x: 16 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.45 }}
            className="md:col-span-7 space-y-4"
          >
            <span className="text-xs font-semibold uppercase tracking-wider text-[#16A34A]">
              About Us &amp; Our Plan
            </span>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#0A0A0B]">
              Safe, transparent plant health guidance built for Kerala.
            </h2>
            <p className="text-sm sm:text-base text-[#0A0A0B]/60 leading-relaxed">
              KrishiAI bridges modern vision AI and responsible agricultural practices. Farmers get
              immediate answers in plain English or Malayalam, while chemical recommendations remain
              strictly gated by official CIB&amp;RC lists and Kerala/India pesticide bans.
            </p>
            <div className="grid sm:grid-cols-2 gap-2.5 pt-1 text-xs sm:text-sm text-[#0A0A0B]/80">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                <span>GPS-matched District &amp; Weather</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                <span>Live Camera &amp; Photo Upload</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                <span>PDF &amp; PNG Crop Reports</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                <span>Farmer-owned Data Deletion</span>
              </div>
            </div>
          </motion.div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {PLAN_PILLARS.map((p, idx) => {
            const Icon = p.icon;
            return (
              <motion.div
                key={p.title}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.35, delay: idx * 0.06 }}
                className="tf-surface p-5 rounded-[24px] space-y-2.5"
              >
                <div className="w-10 h-10 rounded-xl tf-well text-[#0A0A0B] flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-sm text-[#0A0A0B]">{p.title}</h3>
                <p className="text-xs text-[#0A0A0B]/60 leading-relaxed">{p.desc}</p>
              </motion.div>
            );
          })}
        </div>

        <footer className="pt-8 border-t border-black/10 flex flex-wrap items-center justify-between gap-3 text-xs text-[#0A0A0B]/50">
          <span>KrishiAI · Kerala Farm Assistant</span>
          <span>Direct Farmer-to-AI Crop Care</span>
        </footer>
      </section>
    </div>
  );
}
