import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  CheckCircle,
  Cpu,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  Pill,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Users,
} from "lucide-react";
import { apiRequest } from "../api";
import Logo from "./Logo";
import OfficerQueue from "./OfficerQueue";
import { ActionButton, StateButton } from "./StateButton";
import { useAction } from "../lib/useAction";
import "../glass-admin.css";

const LOOKS = [
  { id: "aurora", label: "Aurora" },
  { id: "daylight", label: "Daylight" },
  { id: "sunset", label: "Sunset" },
  { id: "lagoon", label: "Lagoon" },
  { id: "graphite", label: "Graphite" },
];

export default function AdminView({ onExitAdmin }) {
  const [adminToken, setAdminToken] = useState(() => localStorage.getItem("kfa_admin_token") || "");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");

  const [look, setLook] = useState("aurora");
  const [tab, setTab] = useState("overview");
  const [meds, setMeds] = useState([]);
  const [warnings, setWarnings] = useState([]);
  const [metrics, setMetrics] = useState(null);
  const [users, setUsers] = useState([]);
  const [userSearch, setUserSearch] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  // Add Medicine Form
  const [showAddMed, setShowAddMed] = useState(false);
  const [newMed, setNewMed] = useState({
    crop: "rice",
    disease: "",
    active_ingredient: "",
    dose_per_hectare: "",
    water_volume: "500 L water",
    waiting_days: "30",
    non_chemical_first: "",
    source_name: "CIB&RC Fungicide List",
    source_page: "p. 1",
  });

  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [pwStatus, setPwStatus] = useState("");

  useEffect(() => {
    if (!adminToken) return;
    loadAll();
  }, [adminToken]);

  async function loadAll() {
    setRefreshing(true);
    try {
      const [mData, metData, uData] = await Promise.all([
        apiRequest("/api/admin/medicines", { token: adminToken }),
        apiRequest("/api/admin/metrics", { token: adminToken }),
        apiRequest("/api/admin/users", { token: adminToken }),
      ]);
      setMeds(mData.medicines || []);
      setWarnings(mData.staleness_warnings || []);
      setMetrics(metData);
      setUsers(uData);
    } catch {
      localStorage.removeItem("kfa_admin_token");
      setAdminToken("");
    } finally {
      setRefreshing(false);
    }
  }

  async function unlock() {
    setLoginError("");
    try {
      const res = await apiRequest("/api/admin/login", {
        method: "POST",
        body: { password },
      });
      localStorage.setItem("kfa_admin_token", res.token);
      setAdminToken(res.token);
      setPassword("");
    } catch (err) {
      setLoginError(err.message);
      return false;
    }
  }
  const [unlockState, runUnlock] = useAction(unlock);

  function handleAdminLogout() {
    localStorage.removeItem("kfa_admin_token");
    setAdminToken("");
  }

  async function handleSignOff(id) {
    try {
      await apiRequest(`/api/admin/medicines/${id}/sign-off`, { token: adminToken, method: "POST" });
      loadAll();
    } catch (err) {
      alert(err.message);
      return false;
    }
  }

  async function saveMedicine() {
    try {
      await apiRequest("/api/admin/medicines", {
        token: adminToken,
        method: "POST",
        body: {
          ...newMed,
          waiting_days: newMed.waiting_days ? Number(newMed.waiting_days) : null,
          cibrc_registered: true,
          banned_or_restricted: false,
        },
      });
      setShowAddMed(false);
      setNewMed({
        crop: "rice",
        disease: "",
        active_ingredient: "",
        dose_per_hectare: "",
        water_volume: "500 L water",
        waiting_days: "30",
        non_chemical_first: "",
        source_name: "CIB&RC Fungicide List",
        source_page: "p. 1",
      });
      loadAll();
    } catch (err) {
      alert(err.message);
      return false;
    }
  }
  const [medicineState, runMedicine] = useAction(saveMedicine);

  async function handleModelSwitch(modelName) {
    await apiRequest("/api/admin/model", { token: adminToken, method: "POST", body: { model_name: modelName } });
    loadAll();
  }

  async function handleRoleChange(uid, role) {
    await apiRequest(`/api/admin/users/${uid}/role`, { token: adminToken, method: "PATCH", body: { role } });
    loadAll();
  }

  async function changePassword() {
    setPwStatus("");
    try {
      await apiRequest("/api/admin/change-password", {
        token: adminToken,
        method: "POST",
        body: { current_password: currentPw, new_password: newPw },
      });
      setCurrentPw("");
      setNewPw("");
      setPwStatus("Admin password updated with multi-stage scrypt + 600k PBKDF2-SHA512 + HMAC-SHA512.");
    } catch (err) {
      setPwStatus(`Error: ${err.message}`);
      return false;
    }
  }
  const [passwordState, runPassword] = useAction(changePassword);

  function submit(run) {
    return (e) => {
      e.preventDefault();
      run();
    };
  }

  // Separate Glass Admin Login Screen
  if (!adminToken) {
    return (
      <div className="ga-shell flex items-center justify-center p-4" data-look={look}>
        <div className="ga-orb ga-orb-1" />
        <div className="ga-orb ga-orb-2" />
        <div className="ga-orb ga-orb-3" />

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative z-10 w-full max-w-md ga-glass-card rounded-[28px] p-7 sm:p-8 space-y-6"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl ga-well-box flex items-center justify-center">
                <Lock className="w-5 h-5" style={{ color: "var(--ga-accent)" }} />
              </div>
              <div>
                <h1 className="text-body font-semibold">KrishiAI Admin Portal</h1>
                <p className="text-label" style={{ color: "var(--ga-ink2)" }}>
                  Multi-hashed protected console
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onExitAdmin}
              className="inline-flex items-center gap-1 text-label hover:underline cursor-pointer"
              style={{ color: "var(--ga-ink2)" }}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Home
            </button>
          </div>

          <div className="p-3 rounded-2xl ga-well-box text-label" style={{ color: "var(--ga-ink2)" }}>
            Protected by <strong>scrypt (N=16384)</strong> + <strong>PBKDF2-HMAC-SHA512 (600,000 rounds)</strong> +{" "}
            <strong>HMAC-SHA512</strong> pepper &amp; brute-force lockout.
          </div>

          {loginError && (
            <div className="p-3 rounded-xl text-label border border-red-400/40 bg-red-500/15 text-red-200">
              {loginError}
            </div>
          )}

          <form onSubmit={submit(runUnlock)} className="space-y-4">
            <div>
              <label className="block text-label font-medium mb-1.5" style={{ color: "var(--ga-ink2)" }}>
                Admin Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                className="w-full rounded-2xl ga-well-box px-4 py-3 text-label"
              />
            </div>
            <StateButton
              type="submit"
              state={unlockState}
              busyText="Verifying multi-hash..."
              className="w-full h-11 rounded-2xl font-semibold text-label text-white cursor-pointer transition disabled:opacity-50"
              style={{ background: "var(--ga-accent)" }}
            >
              Unlock Admin Dashboard
            </StateButton>
          </form>
        </motion.div>
      </div>
    );
  }

  const navItems = [
    { id: "overview", label: "Overview & Analytics", icon: LayoutDashboard },
    { id: "photos", label: "Photos to Answer", icon: Search },
    { id: "medicines", label: "Medicine Gate", icon: Pill },
    { id: "users", label: "Users & Roles", icon: Users },
    { id: "security", label: "Security", icon: KeyRound },
  ];

  const maxCropCount = Math.max(...(metrics?.crop_breakdown || []).map((c) => c.cnt), 1);
  const maxDistCount = Math.max(...(metrics?.district_breakdown || []).map((d) => d.cnt), 1);
  const filteredUsers = users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (u.display_name || "").toLowerCase().includes(q) ||
      (u.email || "").toLowerCase().includes(q) ||
      (u.phone || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="ga-shell p-4 lg:p-6" data-look={look}>
      <div className="ga-orb ga-orb-1" />
      <div className="ga-orb ga-orb-2" />
      <div className="ga-orb ga-orb-3" />

      <div className="relative z-10 max-w-7xl mx-auto grid lg:grid-cols-12 gap-5 items-start">
        {/* Frosted Glass Sidebar */}
        <aside className="lg:col-span-3 ga-glass-side rounded-[26px] p-5 space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Logo size={32} showText={false} />
              <div>
                <span className="font-semibold text-label block">KrishiAI</span>
                <span className="text-label font-semibold uppercase tracking-wider" style={{ color: "var(--ga-accent)" }}>
                  Glass Admin
                </span>
              </div>
            </div>
            <button
              onClick={onExitAdmin}
              className="text-label px-2.5 py-1 rounded-lg ga-well-box cursor-pointer"
              style={{ color: "var(--ga-ink2)" }}
            >
              Exit
            </button>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-label font-medium transition cursor-pointer"
                  style={{
                    background: active ? "var(--ga-well)" : "transparent",
                    color: active ? "var(--ga-ink)" : "var(--ga-ink2)",
                  }}
                >
                  <Icon className="w-4 h-4" style={{ color: active ? "var(--ga-accent)" : undefined }} />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Look Switcher */}
          <div className="pt-4 border-t space-y-2" style={{ borderColor: "var(--ga-line)" }}>
            <span className="text-label font-semibold uppercase tracking-wider" style={{ color: "var(--ga-ink3)" }}>
              Glass Theme
            </span>
            <div className="flex flex-wrap gap-1.5">
              {LOOKS.map((l) => (
                <button
                  key={l.id}
                  onClick={() => setLook(l.id)}
                  className="px-2.5 py-1 rounded-lg text-label font-medium cursor-pointer transition"
                  style={{
                    background: look === l.id ? "var(--ga-accent)" : "var(--ga-well)",
                    color: look === l.id ? "#ffffff" : "var(--ga-ink2)",
                  }}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={handleAdminLogout}
            className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl ga-well-box text-label font-medium cursor-pointer"
            style={{ color: "var(--ga-ink2)" }}
          >
            <LogOut className="w-3.5 h-3.5" />
            Lock Admin Session
          </button>
        </aside>

        {/* Main Glass Content */}
        <main className="lg:col-span-9 space-y-5">
          {/* Top Bar */}
          <div className="ga-glass-card rounded-[22px] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-body font-semibold">
                {navItems.find((n) => n.id === tab)?.label}
              </h1>
              <p className="text-label" style={{ color: "var(--ga-ink2)" }}>
                Kerala Farm Assistant · Live Telemetry &amp; Safety Controls
              </p>
            </div>
            <button
              onClick={loadAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl ga-well-box text-label font-medium cursor-pointer"
              style={{ color: "var(--ga-ink2)" }}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>

          {/* Staleness Warning */}
          {warnings.length > 0 && (
            <div className="ga-glass-card rounded-[22px] p-4 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="text-label" style={{ color: "var(--ga-ink)" }}>
                <strong>3-Month Medicine Recheck Needed:</strong>{" "}
                <span style={{ color: "var(--ga-ink2)" }}>
                  {warnings.map((w) => `${w.crop} (${w.disease}): ${w.reason}`).join(" · ")}
                </span>
              </div>
            </div>
          )}

          {tab === "overview" && metrics && (
            <div className="space-y-5">
              {/* 4 KPI Tiles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="ga-glass-card rounded-[22px] p-5">
                  <span className="text-label" style={{ color: "var(--ga-ink2)" }}>Total Photo Checks</span>
                  <p className="text-title font-semibold mt-1">{metrics.total_checks}</p>
                  <span className="text-label" style={{ color: "var(--ga-up)" }}>
                    {metrics.agreement_rate}% AI confidence
                  </span>
                </div>
                <div className="ga-glass-card rounded-[22px] p-5">
                  <span className="text-label" style={{ color: "var(--ga-ink2)" }}>Registered Accounts</span>
                  <p className="text-title font-semibold mt-1">{metrics.total_users}</p>
                  <span className="text-label" style={{ color: "var(--ga-ink3)" }}>
                    Isolated per-user data
                  </span>
                </div>
                <div className="ga-glass-card rounded-[22px] p-5">
                  <span className="text-label" style={{ color: "var(--ga-ink2)" }}>Verified Medicines</span>
                  <p className="text-title font-semibold mt-1">
                    {metrics.verified_medicines} / {metrics.total_medicines}
                  </p>
                  <span className="text-label" style={{ color: "var(--ga-ink3)" }}>
                    CIB&amp;RC 4-check gate
                  </span>
                </div>
                <div className="ga-glass-card rounded-[22px] p-5">
                  <span className="text-label flex items-center gap-1" style={{ color: "var(--ga-ink2)" }}>
                    <Cpu className="w-3.5 h-3.5" /> Active AI Model
                  </span>
                  <select
                    value={metrics.active_second_ai_model}
                    onChange={(e) => handleModelSwitch(e.target.value)}
                    className="mt-2 w-full rounded-xl ga-well-box px-2.5 py-1.5 text-label"
                  >
                    {Object.entries(metrics.available_models || {}).map(([k, v]) => (
                      <option key={k} value={k} style={{ color: "#000" }}>
                        {v.label} (${v.in}/${v.out} per 1M)
                      </option>
                    ))}
                  </select>
                  <span className="text-label block mt-1.5" style={{ color: "var(--ga-ink3)" }}>
                    Est. Cost: ${metrics.estimated_cost_usd} ({metrics.tokens_in} in / {metrics.tokens_out} out)
                  </span>
                </div>
              </div>

              {/* Crop & District Analytics */}
              <div className="grid md:grid-cols-2 gap-4">
                <div className="ga-glass-card rounded-[22px] p-5 space-y-3">
                  <h3 className="text-label font-semibold flex items-center gap-2">
                    <BarChart3 className="w-4 h-4" style={{ color: "var(--ga-accent)" }} />
                    Checks by Crop
                  </h3>
                  {(metrics.crop_breakdown || []).length === 0 ? (
                    <p className="text-label" style={{ color: "var(--ga-ink3)" }}>No crop checks recorded yet.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {metrics.crop_breakdown.map((c) => (
                        <div key={c.crop} className="space-y-1">
                          <div className="flex justify-between text-label">
                            <span className="font-medium capitalize">{c.crop}</span>
                            <span style={{ color: "var(--ga-ink2)" }}>{c.cnt}</span>
                          </div>
                          <div className="h-2 rounded-full ga-well-box overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.round((c.cnt / maxCropCount) * 100)}%`,
                                background: "var(--ga-accent)",
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="ga-glass-card rounded-[22px] p-5 space-y-3">
                  <h3 className="text-label font-semibold flex items-center gap-2">
                    <MapPin className="w-4 h-4" style={{ color: "var(--ga-accent2)" }} />
                    Activity by Kerala District
                  </h3>
                  {(metrics.district_breakdown || []).length === 0 ? (
                    <p className="text-label" style={{ color: "var(--ga-ink3)" }}>No district data yet.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {metrics.district_breakdown.map((d) => (
                        <div key={d.district} className="space-y-1">
                          <div className="flex justify-between text-label">
                            <span className="font-medium">{d.district}</span>
                            <span style={{ color: "var(--ga-ink2)" }}>{d.cnt}</span>
                          </div>
                          <div className="h-2 rounded-full ga-well-box overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.round((d.cnt / maxDistCount) * 100)}%`,
                                background: "var(--ga-accent2)",
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Recent AI Checks Feed */}
              <div className="ga-glass-card rounded-[22px] p-5 space-y-3">
                <h3 className="text-label font-semibold flex items-center gap-2">
                  <Activity className="w-4 h-4" style={{ color: "var(--ga-up)" }} />
                  Recent AI Plant Checks
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-label text-left">
                    <thead className="uppercase border-b" style={{ color: "var(--ga-ink3)", borderColor: "var(--ga-line)" }}>
                      <tr>
                        <th className="py-2">Crop</th>
                        <th className="py-2">Problem</th>
                        <th className="py-2">District</th>
                        <th className="py-2">AI Model</th>
                        <th className="py-2">Tokens</th>
                        <th className="py-2">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y" style={{ borderColor: "var(--ga-line)" }}>
                      {(metrics.recent_checks || []).map((rc) => (
                        <tr key={rc.id}>
                          <td className="py-2.5 font-medium capitalize">{rc.crop}</td>
                          <td className="py-2.5">{rc.final_diagnosis || "-"}</td>
                          <td className="py-2.5" style={{ color: "var(--ga-ink2)" }}>{rc.district}</td>
                          <td className="py-2.5" style={{ color: "var(--ga-ink2)" }}>{rc.gemini_model_used || "-"}</td>
                          <td className="py-2.5" style={{ color: "var(--ga-ink3)" }}>
                            {rc.tokens_in}/{rc.tokens_out}
                          </td>
                          <td className="py-2.5" style={{ color: "var(--ga-ink3)" }}>
                            {new Date(rc.created_at).toLocaleDateString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === "photos" && <OfficerQueue token={adminToken} />}

          {tab === "medicines" && (
            <div className="ga-glass-card rounded-[22px] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-body font-semibold">Approved Medicine Table (4-Check Safety Gate)</h2>
                <button
                  type="button"
                  onClick={() => setShowAddMed(!showAddMed)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-label font-semibold text-white cursor-pointer"
                  style={{ background: "var(--ga-accent)" }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  {showAddMed ? "Close Form" : "Add Medicine"}
                </button>
              </div>

              {showAddMed && (
                <form onSubmit={submit(runMedicine)} className="p-4 rounded-2xl ga-well-box grid sm:grid-cols-3 gap-3 text-label">
                  <select
                    value={newMed.crop}
                    onChange={(e) => setNewMed({ ...newMed, crop: e.target.value })}
                    className="rounded-xl ga-well-box px-3 py-2"
                  >
                    <option value="rice" style={{ color: "#000" }}>rice</option>
                    <option value="banana" style={{ color: "#000" }}>banana</option>
                    <option value="coconut" style={{ color: "#000" }}>coconut</option>
                  </select>
                  <input
                    required
                    placeholder="Disease (e.g. Blast)"
                    value={newMed.disease}
                    onChange={(e) => setNewMed({ ...newMed, disease: e.target.value })}
                    className="rounded-xl ga-well-box px-3 py-2"
                  />
                  <input
                    required
                    placeholder="Active Ingredient"
                    value={newMed.active_ingredient}
                    onChange={(e) => setNewMed({ ...newMed, active_ingredient: e.target.value })}
                    className="rounded-xl ga-well-box px-3 py-2"
                  />
                  <input
                    required
                    placeholder="Dose per hectare"
                    value={newMed.dose_per_hectare}
                    onChange={(e) => setNewMed({ ...newMed, dose_per_hectare: e.target.value })}
                    className="rounded-xl ga-well-box px-3 py-2"
                  />
                  <input
                    required
                    placeholder="Water volume"
                    value={newMed.water_volume}
                    onChange={(e) => setNewMed({ ...newMed, water_volume: e.target.value })}
                    className="rounded-xl ga-well-box px-3 py-2"
                  />
                  <input
                    type="number"
                    required
                    placeholder="Waiting days"
                    value={newMed.waiting_days}
                    onChange={(e) => setNewMed({ ...newMed, waiting_days: e.target.value })}
                    className="rounded-xl ga-well-box px-3 py-2"
                  />
                  <input
                    placeholder="Source name"
                    value={newMed.source_name}
                    onChange={(e) => setNewMed({ ...newMed, source_name: e.target.value })}
                    className="rounded-xl ga-well-box px-3 py-2"
                  />
                  <input
                    placeholder="Source page"
                    value={newMed.source_page}
                    onChange={(e) => setNewMed({ ...newMed, source_page: e.target.value })}
                    className="rounded-xl ga-well-box px-3 py-2"
                  />
                  <StateButton
                    type="submit"
                    state={medicineState}
                    className="rounded-xl font-semibold text-white py-2 cursor-pointer"
                    style={{ background: "var(--ga-up)" }}
                  >
                    Save Entry
                  </StateButton>
                </form>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-label text-left">
                  <thead className="text-label uppercase border-b" style={{ color: "var(--ga-ink3)", borderColor: "var(--ga-line)" }}>
                    <tr>
                      <th className="py-2.5">Crop &amp; Disease</th>
                      <th className="py-2.5">Medicine</th>
                      <th className="py-2.5">Dose / Water</th>
                      <th className="py-2.5">Wait</th>
                      <th className="py-2.5">Eligible?</th>
                      <th className="py-2.5">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: "var(--ga-line)" }}>
                    {meds.map((m) => (
                      <tr key={m.id}>
                        <td className="py-3 font-medium capitalize">
                          {m.crop} · {m.disease}
                        </td>
                        <td className="py-3">{m.active_ingredient}</td>
                        <td className="py-3 text-label" style={{ color: "var(--ga-ink2)" }}>
                          {m.dose_per_hectare} / {m.water_volume}
                        </td>
                        <td className="py-3">{m.waiting_days ? `${m.waiting_days}d` : "Missing"}</td>
                        <td className="py-3">
                          {m.eligible_to_show ? (
                            <span className="inline-flex items-center gap-1 text-label font-semibold" style={{ color: "var(--ga-up)" }}>
                              <CheckCircle className="w-3.5 h-3.5" /> Yes
                            </span>
                          ) : (
                            <span className="text-label text-amber-400">
                              No ({m.ineligibility_reasons?.[0]})
                            </span>
                          )}
                        </td>
                        <td className="py-3">
                          {!m.expert_signed_off && (
                            <ActionButton
                              action={() => handleSignOff(m.id)}
                              className="px-3 py-1.5 rounded-xl text-label font-medium text-white cursor-pointer"
                              style={{ background: "var(--ga-accent)" }}
                            >
                              Expert Sign-off
                            </ActionButton>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === "users" && (
            <div className="ga-glass-card rounded-[22px] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-body font-semibold flex items-center gap-2">
                  <Shield className="w-4 h-4" style={{ color: "var(--ga-accent)" }} />
                  Registered Accounts ({filteredUsers.length})
                </h2>
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl ga-well-box">
                  <Search className="w-3.5 h-3.5" style={{ color: "var(--ga-ink3)" }} />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search name, email, phone..."
                    className="bg-transparent text-label w-44"
                  />
                </div>
              </div>
              <div className="divide-y" style={{ borderColor: "var(--ga-line)" }}>
                {filteredUsers.map((u) => (
                  <div key={u.uid} className="py-3 flex flex-wrap items-center justify-between gap-2 text-label">
                    <div>
                      <strong>{u.display_name || u.uid}</strong>{" "}
                      <span className="text-label" style={{ color: "var(--ga-ink2)" }}>
                        {u.email || u.phone || u.uid}
                        {u.age ? ` · Age ${u.age}` : ""}
                        {u.preferred_lang ? ` · ${u.preferred_lang.toUpperCase()}` : ""}
                      </span>
                    </div>
                    <select
                      value={u.role}
                      onChange={(e) => handleRoleChange(u.uid, e.target.value)}
                      className="rounded-xl ga-well-box px-3 py-1.5 text-label"
                    >
                      <option value="farmer" style={{ color: "#000" }}>farmer</option>
                      <option value="admin" style={{ color: "#000" }}>admin</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "security" && (
            <div className="ga-glass-card rounded-[22px] p-6 space-y-4 max-w-lg">
              <h2 className="text-body font-semibold flex items-center gap-2">
                <KeyRound className="w-4 h-4" style={{ color: "var(--ga-accent)" }} />
                Admin Multi-Hash Password Security
              </h2>
              <p className="text-label" style={{ color: "var(--ga-ink2)" }}>
                Passwords are protected using a 3-stage cryptographic pipeline:{" "}
                <strong>scrypt (N=16384)</strong> → <strong>PBKDF2-HMAC-SHA512 (600,000 iterations)</strong> →{" "}
                <strong>HMAC-SHA512</strong> with server pepper.
              </p>

              {pwStatus && (
                <div className="p-3 rounded-xl ga-well-box text-label">{pwStatus}</div>
              )}

              <form onSubmit={submit(runPassword)} className="space-y-3">
                <div>
                  <label className="block text-label mb-1" style={{ color: "var(--ga-ink2)" }}>
                    Current Admin Password
                  </label>
                  <input
                    type="password"
                    required
                    value={currentPw}
                    onChange={(e) => setCurrentPw(e.target.value)}
                    className="w-full rounded-xl ga-well-box px-3.5 py-2.5 text-label"
                  />
                </div>
                <div>
                  <label className="block text-label mb-1" style={{ color: "var(--ga-ink2)" }}>
                    New Admin Password (min 10 characters)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={10}
                    value={newPw}
                    onChange={(e) => setNewPw(e.target.value)}
                    className="w-full rounded-xl ga-well-box px-3.5 py-2.5 text-label"
                  />
                </div>
                <StateButton
                  type="submit"
                  state={passwordState}
                  className="px-5 py-2.5 rounded-xl text-label font-semibold text-white cursor-pointer"
                  style={{ background: "var(--ga-accent)" }}
                >
                  Update Multi-Hashed Password
                </StateButton>
              </form>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
