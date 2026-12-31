"""Evaluate Local Model alone vs Gemini alone vs Dual-AI (Agree-or-Ask) on Kerala test photos."""

import argparse
import csv
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))

from app.services.local_model import predict_local_model
from app.services.gemini_service import predict_second_ai


def evaluate_predictions(records: list[dict], conf_threshold: float = 0.75) -> dict:
    """Compute shown accuracy, missed disease rate, and officer escalation rate."""
    total = len(records)
    local_correct = 0
    gemini_correct = 0
    dual_shown = 0
    dual_shown_correct = 0
    missed_diseases = 0
    escalated = 0

    for r in records:
        truth = r["label"]
        l_pred = r["local_pred"]
        l_conf = r["local_conf"]
        g_pred = r["gemini_pred"]

        if l_pred == truth:
            local_correct += 1
        if g_pred == truth:
            gemini_correct += 1

        agreed = (l_pred == g_pred) and (g_pred != "not sure") and (l_conf >= conf_threshold)
        if agreed:
            dual_shown += 1
            if l_pred == truth:
                dual_shown_correct += 1
            if truth != "Healthy" and l_pred == "Healthy":
                missed_diseases += 1
        else:
            escalated += 1

    shown_acc = (dual_shown_correct / dual_shown) if dual_shown else 0.0
    return {
        "total": total,
        "local_only_acc": round(local_correct / max(total, 1), 4),
        "gemini_only_acc": round(gemini_correct / max(total, 1), 4),
        "dual_shown_acc": round(shown_acc, 4),
        "missed_disease_rate": round(missed_diseases / max(total, 1), 4),
        "officer_escalation_rate": round(escalated / max(total, 1), 4),
        "passes_90pct_mark": shown_acc >= 0.90,
    }


def main():
    parser = argparse.ArgumentParser(description="Compare Local, Gemini, and Dual-AI on Kerala test set")
    parser.add_argument("--manifest", required=True, help="CSV: image_path,crop,label")
    args = parser.parse_args()

    records = []
    with open(args.manifest, newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            img_bytes = Path(row["image_path"]).read_bytes()
            l_pred, l_conf = predict_local_model(img_bytes, row["crop"])
            g_res = predict_second_ai(img_bytes, row["crop"], local_hint=l_pred)
            records.append({
                "label": row["label"],
                "local_pred": l_pred,
                "local_conf": l_conf,
                "gemini_pred": g_res["prediction"],
            })

    summary = evaluate_predictions(records)
    print("Evaluation Summary:", summary)


if __name__ == "__main__":
    main()
