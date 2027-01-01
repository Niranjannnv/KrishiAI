import React, { useEffect, useState } from "react";
import { apiRequest } from "../api";
import { useAction } from "../lib/useAction";
import { StateButton } from "./StateButton";

const SHOW_DONE_MS = 900;

/** Photos waiting for a person's answer. Used by officers, the admin page and the demo. */
export default function OfficerQueue({ token, request = apiRequest }) {
  const [items, setItems] = useState(null);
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

  async function save(id, answer) {
    setError("");
    try {
      await request(`/api/officer/queue/${id}/resolve`, {
        token,
        method: "POST",
        body: { final_diagnosis: answer },
      });
    } catch (err) {
      setError(err.message);
      return false;
    }
    // Leave the card for a moment, so that its button can show that it worked
    setTimeout(() => setItems((prev) => prev.filter((item) => item.id !== id)), SHOW_DONE_MS);
  }

  return (
    <section className="max-w-3xl mx-auto p-4 space-y-4 text-ink">
      <div className="surface p-5 rounded-2xl">
        <h2 className="text-body font-semibold">Photos waiting for an answer</h2>
        <p className="text-label text-soft">
          The AI's suggestion can be wrong. Look at the photo first. The farmer sees the answer you choose.
        </p>
      </div>

      {error && <p role="alert" className="p-3 rounded-xl border border-danger text-label text-danger">{error}</p>}
      {items === null && !error && <p className="text-label text-soft">Loading photos...</p>}
      {items?.length === 0 && <p className="surface p-5 rounded-2xl text-label">No photos are waiting.</p>}

      {items?.map((item) => (
        <QueueItem key={item.id} item={item} onSave={save} />
      ))}
    </section>
  );
}

function QueueItem({ item, onSave }) {
  const [answer, setAnswer] = useState("");
  const [state, run] = useAction(() => onSave(item.id, answer));

  return (
    <article className="surface p-5 rounded-2xl flex flex-col sm:flex-row gap-4">
      {item.image_url && (
        <a href={item.image_url} target="_blank" rel="noreferrer" className="shrink-0">
          <img
            src={item.image_url}
            alt={`${item.crop} sent for checking`}
            className="w-full sm:w-44 h-44 object-cover rounded-xl bg-paper"
          />
        </a>
      )}
      <div className="flex-1 min-w-0 space-y-2 text-label">
        <p className="font-semibold">{item.crop}</p>
        <p className="text-soft">
          {item.district} · {new Date(item.created_at).toLocaleDateString()}
        </p>
        <p className="text-soft">AI suggestion: {item.gemini_pred}</p>
        {item.farmer_phone && <p className="text-soft">Farmer asked for a call: {item.farmer_phone}</p>}
        <label className="block font-medium" htmlFor={`answer-${item.id}`}>
          Your answer
        </label>
        <div className="flex flex-wrap gap-2">
          <select
            id={`answer-${item.id}`}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            className="h-11 px-3 rounded-xl field max-w-full"
          >
            <option value="">Choose the problem</option>
            {item.choices.map((choice) => (
              <option key={choice} value={choice}>
                {choice}
              </option>
            ))}
          </select>
          <StateButton
          state={state}
          disabled={!answer || state === "success"}
          busyText="Saving..."
          onClick={() => run()}
          className="btn"
        >
          Send answer
        </StateButton>
        </div>
      </div>
    </article>
  );
}
