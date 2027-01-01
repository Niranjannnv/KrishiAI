import React from "react";
import { AlertTriangle, CheckCircle2, CloudRain, FileText, Image as ImageIcon, MapPin } from "lucide-react";

/** One photo result as the farmer sees it. Used by the real app and by the demo. */
export default function ReportCard({ item, lang = "en", fallbackImg = "" }) {
  return (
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
}
