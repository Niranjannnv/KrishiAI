"""Officer's RAG helper: searches official crop guides and cites exact page numbers."""

import re
from app.config import settings
from app.db import get_db


def search_guide_chunks(query: str, crop: str | None = None, limit: int = 3) -> list[dict]:
    """Retrieve matching chunks from official crop guides."""
    tokens = [t for t in re.findall(r"[a-zA-Z0-9]+", query.lower()) if len(t) > 2]
    with get_db() as conn:
        if crop and crop in ("rice", "banana", "coconut"):
            rows = conn.execute(
                "SELECT * FROM guide_chunks WHERE crop IN (?, 'general')", (crop,)
            ).fetchall()
        else:
            rows = conn.execute("SELECT * FROM guide_chunks").fetchall()

    scored = []
    for r in rows:
        chunk = dict(r)
        text_lower = f"{chunk['source_title']} {chunk['content']}".lower()
        score = sum(1 for tok in tokens if tok in text_lower)
        if score > 0:
            scored.append((score, chunk))

    scored.sort(key=lambda x: x[0], reverse=True)
    return [c for _, c in scored[:limit]]


def answer_officer_question(question: str, crop: str | None = None) -> dict:
    """Answer strictly from official crop guides with page citations, or state no answer."""
    chunks = search_guide_chunks(question, crop=crop, limit=3)
    if not chunks:
        return {
            "answered": False,
            "answer": "The official crop guides currently loaded do not have an answer to this question.",
            "citations": [],
        }

    citations = [
        {"source_title": c["source_title"], "page_number": c["page_number"], "excerpt": c["content"]}
        for c in chunks
    ]

    if settings.gemini_api_key:
        try:
            from google import genai

            client = genai.Client(api_key=settings.gemini_api_key)
            context = "\n\n".join(
                f"[{c['source_title']}, p. {c['page_number']}]: {c['content']}" for c in chunks
            )
            prompt = (
                "You are an assistant for Kerala Agriculture Officers. Answer the question ONLY using the "
                "official guide excerpts below. Cite the exact guide title and page number. "
                "If the excerpts do not contain the answer, say 'The guide has no answer for this.'\n\n"
                f"Excerpts:\n{context}\n\nQuestion: {question}"
            )
            resp = client.models.generate_content(model="gemini-3.5-flash-lite", contents=prompt)
            return {"answered": True, "answer": resp.text, "citations": citations}
        except Exception:
            pass

    # Deterministic citation-backed answer when Gemini key is absent
    summary = " ".join(f"{c['content']} ({c['source_title']}, p. {c['page_number']})" for c in chunks)
    return {"answered": True, "answer": summary, "citations": citations}
