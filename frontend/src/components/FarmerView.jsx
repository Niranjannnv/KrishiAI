import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Camera,
  MapPin,
  Trash2,
  Upload,
  X,
  FileText,
  Image as ImageIcon,
  Eye,
} from "lucide-react";
import { apiRequest } from "../api";
import { useAction } from "../lib/useAction";
import ReportCard from "./ReportCard";
import { ActionButton, StateButton } from "./StateButton";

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

  async function checkPlant() {
    if (coords.lat === null || coords.lon === null) {
      detectGps();
      setError(
        lang === "ml"
          ? "GPS ലൊക്കേഷൻ ലഭ്യമാകുന്നതുവരെ കാത്തിരിക്കുക."
          : "Please allow location access so we can match your district and weather."
      );
      return false;
    }
    if (!photo) {
      setError(lang === "ml" ? "ദയവായി ഒരു ഫോട്ടോ തിരഞ്ഞെടുക്കുക." : "Please take or choose a plant photo.");
      return false;
    }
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
      return false;
    }
  }
  const [checking, runCheck] = useAction(checkPlant);

  async function deleteData() {
    setError("");
    try {
      await apiRequest("/api/auth/my-data", { token, method: "DELETE" });
    } catch (err) {
      setError(err.message);
      return false;
    }
    setHistory([]);
    setResult(null);
    setSelectedReport(null);
  }
  const [deleting, runDelete] = useAction(deleteData);

  function confirmDelete() {
    const question = lang === "ml" ? "നിങ്ങളുടെ എല്ലാ ഫോട്ടോ പരിശോധനകളും മായ്ക്കണോ?" : "Delete all your past photo checks?";
    if (window.confirm(question)) runDelete();
  }

  return (
    <div className="max-w-3xl mx-auto p-4 space-y-6">
      {/* Language Switch */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between surface p-3.5 rounded-2xl"
      >
        <span className="text-label font-medium text-ink">
          {lang === "ml" ? "ഭാഷ" : "Language"}
        </span>
        <div className="flex gap-2">
          <button
            onClick={() => toggleLang("en")}
            aria-pressed={lang === "en"}
            className="btn-plain"
          >
            English
          </button>
          <button
            onClick={() => toggleLang("ml")}
            aria-pressed={lang === "ml"}
            className="btn-plain"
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
        onSubmit={(e) => {
          e.preventDefault();
          runCheck();
        }}
        className="surface p-6 rounded-2xl space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-body font-semibold text-ink">
            {lang === "ml" ? "ചെടിയുടെ ഫോട്ടോ പരിശോധിക്കുക" : "Check a plant"}
          </h2>
          <button
            type="button"
            onClick={detectGps}
            className="link"
          >
            <MapPin className="w-3.5 h-3.5 text-soft" />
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
              className="btn-plain"
            >
              <Camera className="w-5 h-5" />
              {lang === "ml" ? "തത്സമയ ഫോട്ടോ എടുക്കുക" : "Take Live Photo"}
            </button>

            <label className="btn-plain">
              <Upload className="w-5 h-5 text-soft" />
              <span>{lang === "ml" ? "ഫോട്ടോ അപ്‌ലോഡ് ചെയ്യുക" : "Upload Photo"}</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
                className="sr-only"
              />
            </label>
          </div>

          {cameraOpen && (
            <div className="rounded-2xl overflow-hidden border border-line bg-black space-y-2 p-2">
              <video ref={videoRef} autoPlay playsInline muted className="w-full max-h-72 object-contain rounded-xl" />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={capturePhoto}
                  className="btn flex-1"
                >
                  {lang === "ml" ? "ഫോട്ടോ പകർത്തുക" : "Capture Photo"}
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  aria-label="Close camera"
                  className="btn-plain"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {photoPreview && !cameraOpen && (
            <div className="relative rounded-2xl overflow-hidden border border-line bg-paper p-2.5 flex items-center gap-3">
              <img src={photoPreview} alt="Selected plant" className="w-20 h-20 object-cover rounded-xl" />
              <div className="flex-1 min-w-0">
                <p className="text-label font-semibold text-ink truncate">{photo?.name}</p>
                <p className="text-label text-soft">
                  {lang === "ml" ? "ഫോട്ടോ തയ്യാറാണ്" : "Photo ready for AI check"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleFileChange(null)}
                aria-label="Remove photo"
                className="link px-3"
                title="Remove photo"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {error && <p className="text-label text-danger">{error}</p>}

        <StateButton
          type="submit"
          state={checking}
          lang={lang}
          busyText={lang === "ml" ? "പരിശോധിക്കുന്നു..." : "Checking with AI..."}
          className="btn w-full"
        >
          {lang === "ml" ? "പരിശോധിക്കുക" : "Check Plant"}
        </StateButton>
      </motion.form>

      {/* Current Result Card */}
      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="surface p-6 rounded-2xl"
          >
            <ReportCard item={result} lang={lang} fallbackImg={photoPreview} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Saved History & Reports */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="surface p-6 rounded-2xl space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <h3 className="text-label font-semibold text-ink">
            {lang === "ml" ? "മുൻ പരിശോധനകളും റിപ്പോർട്ടുകളും" : "Past Checks & Reports"}
          </h3>
          {history.length > 0 && (
            <StateButton state={deleting} lang={lang} onClick={confirmDelete}
              className="link link-danger"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {lang === "ml" ? "എന്റെ വിവരങ്ങൾ മായ്ക്കുക" : "Delete my data"}
            </StateButton>
          )}
        </div>

        {history.length === 0 ? (
          <p className="text-label text-soft">No checks yet. Upload or take a photo above to begin.</p>
        ) : (
          <div className="divide-y divide-line">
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
                      className="w-12 h-12 rounded-xl object-cover border border-line shrink-0"
                    />
                  ) : null}
                  <div className="min-w-0">
                    <div className="text-label font-semibold text-ink truncate">
                      {item.crop} · {item.problem || "Checked"}
                    </div>
                    <div className="text-label text-soft">
                      {item.district} · {new Date(item.created_at).toLocaleDateString()}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedReport(item)}
                    className="btn-plain px-2.5"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Report
                  </button>
                  <ActionButton
                    action={async () => {
                      const { downloadPdfReport } = await import("../reportGenerator");
                      await downloadPdfReport(item);
                    }}
                    lang={lang}
                    compact
                    className="btn-plain px-2.5"
                    title="Download PDF"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    PDF
                  </ActionButton>
                  <ActionButton
                    action={async () => {
                      const { downloadImageReport } = await import("../reportGenerator");
                      await downloadImageReport(item);
                    }}
                    lang={lang}
                    compact
                    className="btn-plain px-2.5"
                    title="Download Image"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    PNG
                  </ActionButton>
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
            className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
            onClick={() => setSelectedReport(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="surface rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-line pb-3">
                <h3 className="font-semibold text-ink">Saved Crop Health Report</h3>
                <button
                  onClick={() => setSelectedReport(null)}
                  aria-label="Close report"
                  className="link px-3"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ReportCard item={selectedReport} lang={lang} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
