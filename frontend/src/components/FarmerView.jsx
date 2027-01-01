import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Camera,
  CloudRain,
  MapPin,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Upload,
  X,
  FileText,
  Image as ImageIcon,
  Eye,
} from "lucide-react";
import { apiRequest } from "../api";

export default function FarmerView({ token, user, onLangChange }) {
  const [lang, setLang] = useState(user.preferred_lang || "en");
  const [district, setDistrict] = useState("");
  const [locality, setLocality] = useState("");
  const [coords, setCoords] = useState({ lat: null, lon: null });
  const [photo, setPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [cameraOpen, setCameraOpen] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [selectedReport, setSelectedReport] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    loadHistory(lang);
    detectGps();
    return () => stopCamera();
  }, []);

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  }

  async function startCamera() {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setError(lang === "ml" ? "ഈ ബ്രൗസറിൽ ക്യാമറ ലഭ്യമല്ല." : "Camera is not supported in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 50);
    } catch {
      setError(
        lang === "ml"
          ? "ക്യാമറ അനുമതി നൽകുക അല്ലെങ്കിൽ ഫോട്ടോ അപ്‌ലോഡ് ചെയ്യുക."
          : "Camera permission denied or unavailable. Please allow camera access or upload a photo."
      );
    }
  }

  function capturePhoto() {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `plant_${Date.now()}.jpg`, { type: "image/jpeg" });
        setPhoto(file);
        setPhotoPreview(URL.createObjectURL(blob));
        stopCamera();
      },
      "image/jpeg",
      0.92
    );
  }

  function handleFileChange(file) {
    setPhoto(file);
    setPhotoPreview(file ? URL.createObjectURL(file) : "");
  }

  async function loadHistory(activeLang) {
    try {
      const data = await apiRequest(`/api/checks/mine?lang=${activeLang}`, { token });
      setHistory(data);
    } catch {
      // ignore
    }
  }

  async function toggleLang(next) {
    setLang(next);
    onLangChange(next);
    await apiRequest("/api/auth/language", {
      token,
      method: "PATCH",
      body: { preferred_lang: next },
    }).catch(() => {});
    loadHistory(next);
  }

  function detectGps() {
    if (!navigator.geolocation) {
      setError(lang === "ml" ? "ഈ ഉപകരണത്തിൽ GPS ലഭ്യമല്ല." : "GPS is not supported on this browser/device.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        setCoords({ lat, lon });
        setError("");
        try {
          const geo = await apiRequest(`/api/auth/reverse-geocode?lat=${lat}&lon=${lon}`);
          if (geo.district) setDistrict(geo.district);
          if (geo.panchayat) setLocality(geo.panchayat);
        } catch {
          // User can still pick district manually if offline
        }
      },
      () => {
        setError(
          lang === "ml"
            ? "GPS ലൊക്കേഷൻ അനുമതി നൽകുക (നിർബന്ധമാണ്)."
            : "Please allow GPS location access (compulsory)."
        );
      }
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (coords.lat === null || coords.lon === null) {
      detectGps();
      setError(
        lang === "ml"
          ? "GPS ലൊക്കേഷൻ ലഭ്യമാകുന്നതുവരെ കാത്തിരിക്കുക."
          : "Please allow location access so we can match your district and weather."
      );
      return;
    }
    if (!photo) {
      setError(lang === "ml" ? "ദയവായി ഒരു ഫോട്ടോ തിരഞ്ഞെടുക്കുക." : "Please take or choose a plant photo.");
      return;
    }
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const form = new FormData();
      form.append("crop", "auto");
      if (district) form.append("district", district);
      form.append("lang", lang);
      form.append("farmer_requests_call", "false");
      form.append("lat", String(coords.lat));
      form.append("lon", String(coords.lon));
      form.append("photo", photo);

      const res = await apiRequest("/api/checks", { token, method: "POST", body: form, isForm: true });
      setResult(res);
      loadHistory(lang);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteData() {
    if (
      !window.confirm(
        lang === "ml" ? "നിങ്ങളുടെ എല്ലാ ഫോട്ടോ പരിശോധനകളും മായ്ക്കണോ?" : "Delete all your past photo checks?"
      )
    ) {
      return;
    }
    await apiRequest("/api/auth/my-data", { token, method: "DELETE" });
    setHistory([]);
    setResult(null);
    setSelectedReport(null);
  }

  const renderReportCard = (item, fallbackImg = "") => (
    <div className="space-y-3">
      {item.status === "rejected_blur" || item.status === "rejected_unclear_crop" ? (
        <div className="flex items-start gap-2.5 text-amber-800">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <p className="text-sm font-medium">{item.message}</p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {item.status === "pending_officer" ? (
                <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
              )}
              <h3 className="text-base font-bold text-stone-900">
                {lang === "ml" ? "പ്രശ്നം: " : "Problem: "}
                {item.problem}
              </h3>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">
              {lang === "ml" ? "വിള: " : "Crop: "}
              {item.crop}
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-stone-600">
            <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span>
              <strong>{lang === "ml" ? "സ്ഥലം: " : "Location: "}</strong>
              {item.district}
              {item.lat && item.lon ? ` (${Number(item.lat).toFixed(3)}, ${Number(item.lon).toFixed(3)})` : ""}
            </span>
          </div>

          {(item.image_url || fallbackImg) && (
            <div className="rounded-xl overflow-hidden border border-stone-200 bg-stone-50 max-w-xs">
              <img
                src={item.image_url || fallbackImg}
                alt={item.crop}
                className="w-full h-44 object-cover"
              />
            </div>
          )}

          {item.reason && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-100 text-sm text-stone-800">
              <strong>{lang === "ml" ? "കാരണം: " : "Reason: "}</strong>
              {item.reason}
            </div>
          )}

          {item.remedies?.length > 0 && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-100 space-y-1 text-sm text-stone-900">
              <strong>{lang === "ml" ? "പരിഹാരങ്ങൾ: " : "Remedies:"}</strong>
              <ul className="list-disc list-inside space-y-0.5 text-stone-800">
                {item.remedies.map((rem, idx) => (
                  <li key={idx}>{rem}</li>
                ))}
              </ul>
            </div>
          )}

          {item.treatment?.message && (
            <p
              className={`p-3.5 rounded-xl border text-sm ${
                item.status === "pending_officer"
                  ? "bg-amber-50 border-amber-200 text-amber-900"
                  : "bg-stone-50 border-stone-200 text-stone-800"
              }`}
            >
              {item.treatment.message}
            </p>
          )}

          {item.treatment?.type === "approved_medicine" && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-100 space-y-1.5 text-sm">
              {item.treatment.non_chemical_first && (
                <p className="text-stone-800">
                  <strong>{lang === "ml" ? "ആദ്യ പടി: " : "First step: "}</strong>
                  {item.treatment.non_chemical_first}
                </p>
              )}
              <p className="text-stone-900">
                <strong>{lang === "ml" ? "ചികിത്സ: " : "Approved Medicine: "}</strong>
                {item.treatment.medicine} — {item.treatment.dose_per_hectare} in {item.treatment.water_volume}
              </p>
              <p className="text-stone-700">
                <strong>{lang === "ml" ? "വിളവെടുപ്പിന് മുമ്പ് കാത്തിരിക്കേണ്ട ദിവസങ്ങൾ: " : "Wait before harvest: "}</strong>
                {item.treatment.waiting_days} days
              </p>
            </div>
          )}

          {(item.weather_advice || item.monthly_weather || item.weather_precautions) && (
            <div className="text-sm text-sky-900 bg-sky-50 p-3.5 rounded-xl border border-sky-100 space-y-1.5">
              {item.weather_advice && (
                <div className="flex items-start gap-2">
                  <CloudRain className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    <strong>{lang === "ml" ? "ഇന്നത്തെ കാലാവസ്ഥ: " : "Today's weather: "}</strong>
                    {item.weather_advice}
                  </span>
                </div>
              )}
              {item.monthly_weather && (
                <p className="text-xs text-sky-800 pl-6">
                  <strong>{lang === "ml" ? "30 ദിവസത്തെ കാലാവസ്ഥ: " : "30-day outlook: "}</strong>
                  {item.monthly_weather}
                </p>
              )}
              {item.weather_precautions && (
                <p className="text-xs text-sky-900 pl-6">
                  <strong>{lang === "ml" ? "വിളയ്ക്കുള്ള മുൻകരുതൽ: " : "Crop weather precautions: "}</strong>
                  {item.weather_precautions}
                </p>
              )}
            </div>
          )}

          {/* Download Report Actions */}
          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              onClick={async () => {
                const { downloadPdfReport } = await import("../reportGenerator");
                downloadPdfReport(item, fallbackImg);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-900 text-white text-xs font-semibold hover:bg-stone-800 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              {lang === "ml" ? "PDF റിപ്പോർട്ട് ഡൗൺലോഡ്" : "Download PDF Report"}
            </button>
            <button
              type="button"
              onClick={async () => {
                const { downloadImageReport } = await import("../reportGenerator");
                downloadImageReport(item, fallbackImg);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-300 bg-white text-stone-800 text-xs font-semibold hover:bg-stone-50 cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5 text-emerald-700" />
              {lang === "ml" ? "ചിത്രമായി ഡൗൺലോഡ് (PNG)" : "Download Image (PNG)"}
            </button>
          </div>
        </>
      )}

      <p className="text-xs text-stone-500 italic pt-2 border-t border-stone-100">{item.safety_note}</p>
    </div>
  );

  return (
    <div className="max-w-3xl mx-auto p-4 space-y-6">
      {/* Language Switch */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between tf-surface p-3.5 rounded-[20px]"
      >
        <span className="text-sm font-medium text-[#0A0A0B]">
          {lang === "ml" ? "ഭാഷ" : "Language"}
        </span>
        <div className="flex gap-2">
          <button
            onClick={() => toggleLang("en")}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer transition ${
              lang === "en" ? "bg-[#0A0A0B] text-white" : "tf-well text-[#0A0A0B]"
            }`}
          >
            English
          </button>
          <button
            onClick={() => toggleLang("ml")}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer transition ${
              lang === "ml" ? "bg-[#0A0A0B] text-white" : "tf-well text-[#0A0A0B]"
            }`}
          >
            മലയാളം
          </button>
        </div>
      </motion.div>

      {/* Upload / Camera Form */}
      <motion.form
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        onSubmit={handleSubmit}
        className="tf-surface p-6 rounded-[32px] space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold tracking-tight text-[#0A0A0B]">
            {lang === "ml" ? "ചെടിയുടെ ഫോട്ടോ പരിശോധിക്കുക" : "Check a plant"}
          </h2>
          <button
            type="button"
            onClick={detectGps}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full tf-well text-xs font-medium text-[#0A0A0B]/80 hover:bg-[#EAEAEF] cursor-pointer transition"
          >
            <MapPin className="w-3.5 h-3.5 text-[#16A34A]" />
            {district
              ? `${locality ? `${locality}, ` : ""}${district}`
              : coords.lat !== null
              ? `${coords.lat.toFixed(3)}, ${coords.lon.toFixed(3)}`
              : lang === "ml"
              ? "ലൊക്കേഷൻ കണ്ടെത്തുന്നു..."
              : "Detecting location..."}
          </button>
        </div>

        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={startCamera}
              className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl border-2 border-emerald-600 bg-emerald-50 text-emerald-800 font-semibold text-sm hover:bg-emerald-100 cursor-pointer transition"
            >
              <Camera className="w-5 h-5" />
              {lang === "ml" ? "തത്സമയ ഫോട്ടോ എടുക്കുക" : "Take Live Photo"}
            </button>

            <label className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl border-2 border-dashed border-stone-300 text-stone-700 font-medium text-sm cursor-pointer hover:bg-stone-50 transition">
              <Upload className="w-5 h-5 text-emerald-700" />
              <span>{lang === "ml" ? "ഫോട്ടോ അപ്‌ലോഡ് ചെയ്യുക" : "Upload Photo"}</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
          </div>

          {cameraOpen && (
            <div className="rounded-2xl overflow-hidden border border-stone-300 bg-black space-y-2 p-2">
              <video ref={videoRef} autoPlay playsInline muted className="w-full max-h-72 object-contain rounded-xl" />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={capturePhoto}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 text-white font-semibold text-sm hover:bg-emerald-700 cursor-pointer"
                >
                  {lang === "ml" ? "ഫോട്ടോ പകർത്തുക" : "Capture Photo"}
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="px-3 py-2.5 rounded-xl bg-stone-700 text-white text-sm hover:bg-stone-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {photoPreview && !cameraOpen && (
            <div className="relative rounded-2xl overflow-hidden border border-stone-200 bg-stone-50 p-2.5 flex items-center gap-3">
              <img src={photoPreview} alt="Selected plant" className="w-20 h-20 object-cover rounded-xl" />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-stone-800 truncate">{photo?.name}</p>
                <p className="text-xs text-emerald-700">
                  {lang === "ml" ? "ഫോട്ടോ തയ്യാറാണ്" : "Photo ready for AI check"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleFileChange(null)}
                className="p-1.5 text-stone-500 hover:text-red-600 cursor-pointer"
                title="Remove photo"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <motion.button
          whileTap={{ scale: 0.99 }}
          type="submit"
          disabled={loading}
          className="w-full h-12 rounded-full bg-[#0A0A0B] text-white font-medium text-sm hover:bg-black/85 disabled:opacity-50 cursor-pointer shadow-sm"
        >
          {loading
            ? lang === "ml"
              ? "പരിശോധിക്കുന്നു..."
              : "Checking with AI..."
            : lang === "ml"
            ? "പരിശോധിക്കുക"
            : "Check Plant"}
        </motion.button>
      </motion.form>

      {/* Current Result Card */}
      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="tf-surface p-6 rounded-[32px]"
          >
            {renderReportCard(result, photoPreview)}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Saved History & Reports */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="tf-surface p-6 rounded-[32px] space-y-3"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-stone-800">
            {lang === "ml" ? "മുൻ പരിശോധനകളും റിപ്പോർട്ടുകളും" : "Past Checks & Reports"}
          </h3>
          {history.length > 0 && (
            <button
              onClick={handleDeleteData}
              className="inline-flex items-center gap-1 text-xs text-red-600 hover:underline cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {lang === "ml" ? "എന്റെ വിവരങ്ങൾ മായ്ക്കുക" : "Delete my data"}
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <p className="text-xs text-stone-500">No checks yet. Upload or take a photo above to begin.</p>
        ) : (
          <div className="divide-y divide-stone-100">
            {history.map((item) => (
              <div key={item.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {item.image_url ? (
                    <img
                      src={item.image_url}
                      alt={item.crop}
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                      className="w-12 h-12 rounded-xl object-cover border border-stone-200 shrink-0"
                    />
                  ) : null}
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-stone-900 truncate">
                      {item.crop} · {item.problem || "Checked"}
                    </div>
                    <div className="text-xs text-stone-500">
                      {item.district} · {new Date(item.created_at).toLocaleDateString()}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedReport(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 text-xs font-semibold hover:bg-emerald-100 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Report
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const { downloadPdfReport } = await import("../reportGenerator");
                      downloadPdfReport(item);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-100 text-stone-800 text-xs font-semibold hover:bg-stone-200 cursor-pointer"
                    title="Download PDF"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    PDF
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const { downloadImageReport } = await import("../reportGenerator");
                      downloadImageReport(item);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-100 text-stone-800 text-xs font-semibold hover:bg-stone-200 cursor-pointer"
                    title="Download Image"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    PNG
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </motion.div>

      {/* Report Modal */}
      <AnimatePresence>
        {selectedReport && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setSelectedReport(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                <h3 className="font-bold text-stone-900">Saved Crop Health Report</h3>
                <button
                  onClick={() => setSelectedReport(null)}
                  className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {renderReportCard(selectedReport)}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
