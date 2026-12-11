from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from ..content import TRANSLATION_LAB
from ..database import get_db
from ..deps import get_current_user
from ..models import User
from ..services import text_similarity

router = APIRouter(prefix="/translation", tags=["translation lab"])


@router.get("/examples")
def list_examples(
    q: str | None = Query(default=None, max_length=120),
    user: User = Depends(get_current_user),
):
    if not q:
        return TRANSLATION_LAB
    needle = q.strip().lower()
    return [
        item
        for item in TRANSLATION_LAB
        if needle in item["zh"].lower()
        or needle in item["en_natural"].lower()
        or needle in item["id_translation"].lower()
        or needle in item["pinyin"].lower()
    ]


@router.post("/compare")
def compare(
    payload: dict,
    user: User = Depends(get_current_user),
):
    text = str(payload.get("text", "")).strip()
    if not text:
        raise HTTPException(status_code=422, detail="Enter a sentence to compare.")
    scored = sorted(
        (
            (max(
                text_similarity(text, item["zh"]),
                text_similarity(text, item["en_natural"]),
                text_similarity(text, item["id_translation"]),
            ), item)
            for item in TRANSLATION_LAB
        ),
        key=lambda pair: pair[0],
        reverse=True,
    )
    score, item = scored[0]
    if score < 0.25:
        raise HTTPException(
            status_code=404,
            detail="This demo comparison corpus does not contain that sentence yet. Try one of the seeded examples or ask the AI tutor for an explanation.",
        )
    return {**item, "match_score": round(score, 2), "is_exact": score >= 0.9}
