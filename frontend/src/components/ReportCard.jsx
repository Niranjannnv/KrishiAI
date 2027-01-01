import React from "react";
import { AlertTriangle, CheckCircle2, CloudRain, FileText, Image as ImageIcon, MapPin } from "lucide-react";
import { ActionButton } from "./StateButton";

/** One photo result as the farmer sees it. Used by the real app and by the demo. */
export default function ReportCard({ item, lang = "en", fallbackImg = "" }) {
  return (
    <div className="space-y-3">
      {item.status === "rejected_blur" || item.status === "rejected_unclear_crop" ? (
        <div className="flex items-start gap-2.5 text-ink">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <p className="text-label font-medium">{item.message}</p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {item.status === "pending_officer" ? (
                <AlertTriangle className="w-5 h-5 text-soft shrink-0" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-soft shrink-0" />
              )}
              <h3 className="text-body font-semibold text-ink">
                {lang === "ml" ? "പ്രശ്നം: " : "Problem: "}
                {item.problem}
              </h3>
            </div>
            <span className="text-label font-semibold px-2.5 py-1 rounded-full border border-line text-ink">
              {lang === "ml" ? "വിള: " : "Crop: "}
              {item.crop}
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-label text-soft">
            <MapPin className="w-3.5 h-3.5 text-soft shrink-0" />
            <span>
              <strong>{lang === "ml" ? "സ്ഥലം: " : "Location: "}</strong>
              {item.district}
              {item.lat && item.lon ? ` (${Number(item.lat).toFixed(3)}, ${Number(item.lon).toFixed(3)})` : ""}
            </span>
          </div>

          {(item.image_url || fallbackImg) && (
            <div className="rounded-xl overflow-hidden border border-line max-w-xs">
              <img
                src={item.image_url || fallbackImg}
                alt={item.crop}
                className="w-full h-44 object-cover"
              />
            </div>
          )}

          {item.reason && (
            <div className="p-3.5 rounded-xl border border-line text-label text-ink">
              <strong>{lang === "ml" ? "കാരണം: " : "Reason: "}</strong>
              {item.reason}
            </div>
          )}

          {item.remedies?.length > 0 && (
            <div className="p-3.5 rounded-xl border border-line space-y-1 text-label text-ink">
              <strong>{lang === "ml" ? "പരിഹാരങ്ങൾ: " : "Remedies:"}</strong>
              <ul className="list-disc list-inside space-y-0.5 text-ink">
                {item.remedies.map((rem, idx) => (
                  <li key={idx}>{rem}</li>
                ))}
              </ul>
            </div>
          )}

          {item.treatment?.message && (
            <p
              className={`p-3.5 rounded-xl border text-label ${
                item.status === "pending_officer"
                  ? "border-ink text-ink"
                  : "border-line text-ink"
              }`}
            >
              {item.treatment.message}
            </p>
          )}

          {item.treatment?.type === "approved_medicine" && (
            <div className="p-3.5 rounded-xl border border-line space-y-1.5 text-label">
              {item.treatment.non_chemical_first && (
                <p className="text-ink">
                  <strong>{lang === "ml" ? "ആദ്യ പടി: " : "First step: "}</strong>
                  {item.treatment.non_chemical_first}
                </p>
              )}
              <p className="text-ink">
                <strong>{lang === "ml" ? "ചികിത്സ: " : "Approved Medicine: "}</strong>
                {item.treatment.medicine} — {item.treatment.dose_per_hectare} in {item.treatment.water_volume}
              </p>
              <p className="text-soft">
                <strong>{lang === "ml" ? "വിളവെടുപ്പിന് മുമ്പ് കാത്തിരിക്കേണ്ട ദിവസങ്ങൾ: " : "Wait before harvest: "}</strong>
                {item.treatment.waiting_days} days
              </p>
            </div>
          )}

          {(item.weather_advice || item.monthly_weather || item.weather_precautions) && (
            <div className="text-label text-ink p-3.5 rounded-xl border border-line space-y-1.5">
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
                <p className="text-label text-ink pl-6">
                  <strong>{lang === "ml" ? "30 ദിവസത്തെ കാലാവസ്ഥ: " : "30-day outlook: "}</strong>
                  {item.monthly_weather}
                </p>
              )}
              {item.weather_precautions && (
                <p className="text-label text-ink pl-6">
                  <strong>{lang === "ml" ? "വിളയ്ക്കുള്ള മുൻകരുതൽ: " : "Crop weather precautions: "}</strong>
                  {item.weather_precautions}
                </p>
              )}
            </div>
          )}

          {/* Download Report Actions */}
          <div className="flex flex-wrap gap-2 pt-2">
            <ActionButton
              action={async () => {
                const { downloadPdfReport } = await import("../reportGenerator");
                await downloadPdfReport(item, fallbackImg);
              }}
              lang={lang}
              className="btn-plain"
            >
              <FileText className="w-3.5 h-3.5" />
              {lang === "ml" ? "PDF റിപ്പോർട്ട് ഡൗൺലോഡ്" : "Download PDF Report"}
            </ActionButton>
            <ActionButton
              action={async () => {
                const { downloadImageReport } = await import("../reportGenerator");
                await downloadImageReport(item, fallbackImg);
              }}
              lang={lang}
              className="btn-plain"
            >
              <ImageIcon className="w-3.5 h-3.5 text-soft" />
              {lang === "ml" ? "ചിത്രമായി ഡൗൺലോഡ് (PNG)" : "Download Image (PNG)"}
            </ActionButton>
          </div>
        </>
      )}

      <p className="text-label text-soft pt-2 border-t border-line">{item.safety_note}</p>
    </div>
  );
}
