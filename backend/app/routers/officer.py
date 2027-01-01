"""Agriculture Officer routes: doubtful photo queue, outbreak map, and RAG guide helper."""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.auth import require_role
from app.db import crop_key, get_db, officer_choices
from app.services.medicine_service import get_approved_medicine_for_diagnosis
from app.services.rag_service import answer_officer_question
from app.services.storage_service import photo_url

router = APIRouter(prefix="/api/officer", tags=["officer"])


class OfficerResolution(BaseModel):
    final_diagnosis: str
    officer_notes: str = ""


class RagQuestion(BaseModel):
    question: str
    crop: str | None = None


@router.get("/queue")
def get_doubtful_queue(user: dict = Depends(require_role("officer", "admin"))):
    """Return doubtful cases with both AI answers; hide farmer phone unless farmer asked for a call."""
    with get_db() as conn:
        rows = conn.execute(
            """
            SELECT pc.*, u.phone AS farmer_phone, u.display_name AS farmer_name
            FROM photo_checks pc
            JOIN users u ON pc.user_id = u.uid
            WHERE pc.status = 'pending_officer'
            ORDER BY pc.created_at DESC
            """
        ).fetchall()

    items = []
    for r in rows:
        d = dict(r)
        if not d.get("farmer_requests_call"):
            d["farmer_phone"] = None
        d["choices"] = officer_choices(d["crop"], d["gemini_pred"])
        d["image_url"] = photo_url(d["image_path"])
        items.append(d)
    return items


@router.post("/queue/{check_id}/resolve")
def resolve_doubtful_case(
    check_id: str,
    payload: OfficerResolution,
    user: dict = Depends(require_role("officer", "admin")),
):
    with get_db() as conn:
        row = conn.execute("SELECT * FROM photo_checks WHERE id = ?", (check_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Check not found.")
        check = dict(row)
        allowed = officer_choices(check["crop"], check["gemini_pred"])
        if payload.final_diagnosis not in allowed:
            raise HTTPException(status_code=400, detail=f"Diagnosis must be one of {allowed}.")

        med = get_approved_medicine_for_diagnosis(crop_key(check["crop"]), payload.final_diagnosis)
        conn.execute(
            """
            UPDATE photo_checks
            SET final_diagnosis = ?, status = 'officer_resolved', officer_id = ?, officer_notes = ?, medicine_id = ?
            WHERE id = ?
            """,
            (payload.final_diagnosis, user["uid"], payload.officer_notes, med["id"] if med else None, check_id),
        )
        if payload.final_diagnosis != check["gemini_pred"]:
            # The saved reason and remedies were written for a different problem
            conn.execute("UPDATE photo_checks SET reason = '', remedies_json = '[]' WHERE id = ?", (check_id,))
    return {"resolved": True, "check_id": check_id, "final_diagnosis": payload.final_diagnosis, "medicine": med}


@router.get("/outbreak-map")
def get_outbreak_map(crop: str | None = None, user: dict = Depends(require_role("officer", "admin"))):
    """Return geo-located disease detections for Kerala outbreak mapping."""
    with get_db() as conn:
        if crop:
            rows = conn.execute(
                """
                SELECT id, crop, district, panchayat, lat, lon, final_diagnosis, status, created_at
                FROM photo_checks
                WHERE status IN ('auto_approved', 'officer_resolved') AND crop = ?
                ORDER BY created_at DESC LIMIT 200
                """,
                (crop,),
            ).fetchall()
        else:
            rows = conn.execute(
                """
                SELECT id, crop, district, panchayat, lat, lon, final_diagnosis, status, created_at
                FROM photo_checks
                WHERE status IN ('auto_approved', 'officer_resolved')
                ORDER BY created_at DESC LIMIT 200
                """
            ).fetchall()
    return [dict(r) for r in rows]


@router.post("/guide-helper")
def ask_guide_helper(payload: RagQuestion, user: dict = Depends(require_role("officer", "admin"))):
    return answer_officer_question(payload.question, crop=payload.crop)
