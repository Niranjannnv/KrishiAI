import React, { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { apiRequest } from "../api";
import { isFirebaseConfigured, signInWithGooglePopup } from "../firebase";
import { OtpTwofold } from "../otp-twofold/OtpTwofold";
import { useAction } from "../lib/useAction";
import { useSeenScreen } from "../lib/useSeenScreen";
import WaterDrop from "../landing/WaterDrop";
import Logo from "./Logo";
import { StateButton } from "./StateButton";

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

/** Two pages: the address of the farmer, then the code (`codeStep`). */
export default function LoginView({ codeStep, onCode, onNoCode, onLogin, onHome }) {
  const page = useRef(null);
  useSeenScreen(page);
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
  const [error, setError] = useState("");
  const verifiedPayloadRef = useRef(null);

  // The code page was opened without a code, for example after a reload
  useEffect(() => {
    if (codeStep && !otpSent) onNoCode();
  }, [codeStep, otpSent]);

  const fullPhone = `+91${phoneDigits.replace(/\D/g, "").slice(0, 10)}`;

  async function handleGoogleAuth() {
    setError("");
    if (!isFirebaseConfigured) {
      if (import.meta.env.DEV) {
        onLogin("demo-farmer", "Practice login: you are using the sample farmer account.");
      } else {
        setError("Google sign-in is not available right now. Please use a code instead.");
        return false;
      }
      return;
    }
    try {
      const idToken = await signInWithGooglePopup();
      const res = await apiRequest("/api/auth/firebase-login", {
        method: "POST",
        body: { id_token: idToken },
      });
      onLogin(res.token, res.welcome_message || "");
    } catch (err) {
      setError(
        err.code === "auth/unauthorized-domain"
          ? "Google sign-in does not work on this web address yet. Please use an OTP."
          : `Google Sign-in failed: ${err.message}`
      );
      return false;
    }
  }

  async function requestOtp() {
    setError("");
    if (otpMode === "phone" && phoneDigits.replace(/\D/g, "").length !== 10) {
      setError("Please enter a valid 10-digit Indian mobile number.");
      return false;
    }
    if (otpMode === "email" && (!otpEmail.includes("@") || !otpEmail.includes("."))) {
      setError("Please enter a valid email address.");
      return false;
    }
    try {
      const endpoint = otpMode === "email" ? "/api/auth/email-otp/send" : "/api/auth/otp/send";
      const payload = otpMode === "email" ? { email: otpEmail.trim() } : { phone: fullPhone };
      const res = await apiRequest(endpoint, { method: "POST", body: payload });
      setOtpSent(true);
      setDevOtpHint(res.dev_otp || "");
      onCode();
    } catch (err) {
      setError(err.message);
      return false;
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

  async function saveProfile() {
    setError("");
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
      return false;
    }
  }

  const [googleState, runGoogle] = useAction(handleGoogleAuth);
  const [otpState, runOtp] = useAction(requestOtp);
  const [profileState, runProfile] = useAction(saveProfile);

  function submit(run) {
    return (e) => {
      e.preventDefault();
      run();
    };
  }

  return (
    <div ref={page} className="sign-in fixed inset-0 overflow-hidden bg-paper text-ink flex flex-col">
      <WaterDrop />
      <nav className="relative max-w-[100rem] w-full mx-auto px-4 sm:px-6 lg:px-10 py-5">
        <button type="button" onClick={onHome} aria-label="KrishiAI, home" className="min-h-11 cursor-pointer">
          <Logo />
        </button>
      </nav>

      <main className="relative flex-1 min-h-0 overflow-y-auto overscroll-contain flex w-full max-w-[100rem] mx-auto p-4 pb-12 lg:px-10">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="w-full max-w-[28rem] m-auto lg:mx-0 lg:w-[400px] flex flex-col items-center"
        >
          {codeStep && otpSent && !needsProfile ? (
            <div className="w-full flex flex-col items-center space-y-3">
              {devOtpHint && (
                <div className="px-4 py-2 rounded-full bg-paper border border-line text-label text-ink">
                  Local test OTP: <strong className="font-mono text-soft">{devOtpHint}</strong>
                </div>
              )}

              <OtpTwofold
                theme="dark"
                accent="#B9A7FF"
                destination={otpMode === "email" ? otpEmail.trim() : fullPhone}
                resendAfter={30}
                autoFocus
                verify={verifyWithBackend}
                resend={resendWithBackend}
                onContinue={handleTwofoldContinue}
              />

              <button
                type="button"
                onClick={() => window.history.back()}
                className="change-address rounded-full bg-night/75 px-4 link"
              >
                <ArrowLeft className="arrow arrow-back" />
                Change email / mobile number
              </button>
            </div>
          ) : (
            <div className="w-full max-w-[400px] glass-card rounded-2xl p-7 sm:p-8 space-y-5">
              {codeStep && needsProfile ? (
                <form onSubmit={submit(runProfile)} className="space-y-4">
                  <div className="space-y-1 text-center">
                    <h2 className="text-title font-semibold text-ink">
                      Complete Your Profile
                    </h2>
                    <p className="text-label text-soft">
                      Verified! Enter your details to receive your welcome email and save reports.
                    </p>
                  </div>

                  {error && (
                    <div className="p-3 rounded-xl bg-paper border border-danger text-danger text-label">
                      {error}
                    </div>
                  )}

                  <div>
                    <label className="block text-label font-medium text-soft mb-1">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g., Rajan Nair"
                      className="w-full rounded-xl field px-3.5 py-2.5 text-label"
                    />
                  </div>

                  <div>
                    <label className="block text-label font-medium text-soft mb-1">Email Address *</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="e.g., rajan@gmail.com"
                      className="w-full rounded-xl field px-3.5 py-2.5 text-label"
                    />
                  </div>

                  <div>
                    <label className="block text-label font-medium text-soft mb-1">Age *</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={3}
                      required
                      value={age}
                      onChange={(e) => setAge(e.target.value.replace(/\D/g, "").slice(0, 3))}
                      placeholder="e.g., 42"
                      className="w-full rounded-xl field px-3.5 py-2.5 text-label"
                    />
                  </div>

                  <StateButton type="submit" state={profileState} busyText="Saving..." className="btn w-full">
                    Save &amp; Continue
                  </StateButton>
                </form>
              ) : (
                <>
                  <div className="space-y-1 text-center">
                    <h1 className="text-title font-semibold text-ink">
                      Sign in to KrishiAI
                    </h1>
                    <p className="less text-label text-soft">
                      Continue with Google or verify with an OTP
                    </p>
                  </div>

                  {error && (
                    <div className="p-3 rounded-xl bg-paper border border-danger text-danger text-label">
                      {error}
                    </div>
                  )}

                  {/* Single Google Box with official Google logo */}
                  <StateButton state={googleState} onClick={() => runGoogle()} className="less btn-plain w-full">
                    <GoogleMark />
                    <span>Continue with Google</span>
                  </StateButton>

                  <div className="less relative flex py-1 items-center">
                    <div className="flex-grow border-t border-line" />
                    <span className="flex-shrink mx-3 text-label text-soft uppercase font-medium">
                      or use an OTP
                    </span>
                    <div className="flex-grow border-t border-line" />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setOtpMode("email");
                        setError("");
                      }}
                      aria-pressed={otpMode === "email"}
                        className="btn-plain px-2"
                    >
                      Email OTP
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOtpMode("phone");
                        setError("");
                      }}
                      aria-pressed={otpMode === "phone"}
                        className="btn-plain px-2"
                    >
                      Mobile (+91)
                    </button>
                  </div>

                  <form onSubmit={submit(runOtp)} className="space-y-2.5">
                    {otpMode === "email" ? (
                      <>
                        <label className="block text-label font-medium text-soft">
                          Email Address (Receives real 6-digit OTP)
                        </label>
                        <input
                          type="email"
                          value={otpEmail}
                          onChange={(e) => setOtpEmail(e.target.value)}
                          placeholder="farmer@gmail.com"
                          className="w-full rounded-2xl field px-4 py-3 text-label"
                        />
                      </>
                    ) : (
                      <>
                        <label className="block text-label font-medium text-soft">
                          Indian Mobile Number
                        </label>
                        <div className="flex items-center rounded-2xl field overflow-hidden focus-within:outline-2 focus-within:outline-offset-3 focus-within:outline-ink">
                          <span className="pl-3.5 pr-2.5 py-3 text-label font-semibold text-soft border-r border-line select-none">
                            +91
                          </span>
                          <input
                            type="tel"
                            inputMode="numeric"
                            maxLength={10}
                            value={phoneDigits}
                            onChange={(e) => setPhoneDigits(e.target.value.replace(/\D/g, "").slice(0, 10))}
                            placeholder="9876543210"
                            className="flex-1 bg-transparent px-3 py-3 text-label tracking-wide focus:outline-none"
                          />
                        </div>
                      </>
                    )}
                    <StateButton type="submit" state={otpState} busyText="Sending..." className="btn w-full">
                      Send 6-Digit OTP
                    </StateButton>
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
