import React, { useEffect, useState } from "react";
import { apiRequest } from "../api";

/** Photos waiting for a person's answer. Used by officers, the admin page and the demo. */
export default function OfficerQueue({ token, request = apiRequest }) {
  const [items, setItems] = useState(null);
  const [answers, setAnswers] = useState({});
  const [savingId, setSavingId] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    load();
  }, [token]);

  async function load() {
    setError("");
    try {
      setItems(await request("/api/officer/queue", { token }));
    } catch (err) {
      setError(err.message);
    }
  }

  async function save(id) {
    setSavingId(id);
    setError("");
    try {
      await request(`/api/officer/queue/${id}/resolve`, {
        token,
        method: "POST",
        body: { final_diagnosis: answers[id] },
      });
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingId("");
    }
  }

  return (
    <section className="max-w-3xl mx-auto p-4 space-y-4 text-[#0A0A0B]">
      <div className="tf-surface p-5 rounded-[24px]">
        <h2 className="text-lg font-semibold">Photos waiting for an answer</h2>
        <p className="text-sm text-stone-600">
          The AI's suggestion can be wrong. Look at the photo first. The farmer sees the answer you choose.
        </p>
      </div>

      {error && <p role="alert" className="p-3 rounded-xl bg-red-50 text-sm text-red-700">{error}</p>}
      {items === null && !error && <p className="text-sm text-stone-600">Loading photos...</p>}
      {items?.length === 0 && <p className="tf-surface p-5 rounded-[24px] text-sm">No photos are waiting.</p>}

      {items?.map((item) => (
        <article key={item.id} className="tf-surface p-5 rounded-[24px] flex flex-col sm:flex-row gap-4">
          {item.image_url && (
            <a href={item.image_url} target="_blank" rel="noreferrer" className="shrink-0">
              <img
                src={item.image_url}
                alt={`${item.crop} sent for checking`}
                className="w-full sm:w-44 h-44 object-cover rounded-xl bg-stone-100"
              />
            </a>
          )}
          <div className="flex-1 min-w-0 space-y-2 text-sm">
            <p className="font-semibold">{item.crop}</p>
            <p className="text-stone-600">
              {item.district} · {new Date(item.created_at).toLocaleDateString()}
            </p>
            <p className="text-stone-600">AI suggestion: {item.gemini_pred}</p>
            {item.farmer_phone && <p className="text-stone-600">Farmer asked for a call: {item.farmer_phone}</p>}
            <label className="block font-medium" htmlFor={`answer-${item.id}`}>
              Your answer
            </label>
            <div className="flex flex-wrap gap-2">
              <select
                id={`answer-${item.id}`}
                value={answers[item.id] || ""}
                onChange={(e) => setAnswers({ ...answers, [item.id]: e.target.value })}
                className="h-11 px-3 rounded-xl border border-stone-300 bg-white max-w-full"
              >
                <option value="">Choose the problem</option>
                {item.choices.map((choice) => (
                  <option key={choice} value={choice}>
                    {choice}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!answers[item.id] || savingId === item.id}
                onClick={() => save(item.id)}
                className="h-11 px-5 rounded-full bg-[#0A0A0B] text-white font-medium disabled:opacity-50 cursor-pointer"
              >
                {savingId === item.id ? "Saving..." : "Send answer"}
              </button>
            </div>
          </div>
        </article>
      ))}
    </section>
  );
}
