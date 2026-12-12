from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload, selectinload

from ..database import get_db
from ..deps import get_current_user, get_optional_user
from ..models import ExamAnswer, ExamAttempt, Examination, Question, User
from ..schemas import AnswerIn, ExamDetail, ExamSummary, SubmitExamIn
from ..services import award_achievements, grade_response, record_study, text_similarity
from .utils import aware, owned_attempt

router = APIRouter(tags=["examinations"])


def _exam_summary(exam: Examination) -> dict[str, Any]:
    return {
        "id": exam.id,
        "slug": exam.slug,
        "title": exam.title,
        "exam_type": exam.exam_type,
        "framework": exam.framework,
        "level": exam.level,
        "description": exam.description,
        "duration_minutes": exam.duration_minutes,
        "total_points": exam.total_points,
        "pass_score": exam.pass_score,
        "sections": exam.sections or [],
        "question_count": len(exam.questions),
    }


@router.get("/exams")
def list_exams(
    exam_type: str | None = None,
    level: int | None = None,
    framework: str | None = None,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    query = (
        select(Examination)
        .where(Examination.is_published.is_(True))
        .options(selectinload(Examination.questions))
        .order_by(Examination.exam_type, Examination.level)
    )
    if exam_type and exam_type != "all":
        query = query.where(Examination.exam_type == exam_type)
    if level is not None:
        query = query.where(Examination.level == level)
    if framework:
        query = query.where(Examination.framework == framework)
    exams = list(db.scalars(query))
    latest = {}
    if user is not None:
        for attempt in db.scalars(
            select(ExamAttempt)
            .where(ExamAttempt.user_id == user.id, ExamAttempt.status == "submitted")
            .order_by(ExamAttempt.submitted_at)
        ):
            latest[attempt.exam_id] = {
                "score": attempt.score,
                "submitted_at": attempt.submitted_at,
                "attempt_id": attempt.id,
            }
    return [
        {**_exam_summary(exam), "latest_attempt": latest.get(exam.id)} for exam in exams
    ]


@router.get("/exams/{slug}")
def get_exam(slug: str, db: Session = Depends(get_db)):
    exam = db.scalar(
        select(Examination)
        .where(Examination.slug == slug)
        .options(selectinload(Examination.questions))
    )
    if not exam or not exam.is_published:
        raise HTTPException(status_code=404, detail="Examination not found")
    payload = _exam_summary(exam)
    payload["questions"] = [
        {
            "id": question.id,
            "section": question.section,
            "question_type": question.question_type,
            "prompt": question.prompt,
            "payload": question.payload,
            "points": question.points,
            "sort_order": question.sort_order,
        }
        for question in sorted(exam.questions, key=lambda row: row.sort_order)
    ]
    return payload


@router.post("/exams/{exam_id}/start")
def start_exam(
    exam_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    exam = db.get(Examination, exam_id)
    if not exam or not exam.is_published:
        raise HTTPException(status_code=404, detail="Examination not found")
    existing = db.scalar(
        select(ExamAttempt)
        .where(
            ExamAttempt.user_id == user.id,
            ExamAttempt.exam_id == exam_id,
            ExamAttempt.status == "in_progress",
        )
        .order_by(ExamAttempt.started_at.desc())
    )
    if existing:
        attempt = existing
    else:
        attempt = ExamAttempt(user_id=user.id, exam_id=exam_id, started_at=datetime.now(timezone.utc))
        db.add(attempt)
        db.commit()
        db.refresh(attempt)
    return {
        "attempt_id": attempt.id,
        "exam_id": exam.id,
        "exam_title": exam.title,
        "started_at": attempt.started_at,
        "duration_minutes": exam.duration_minutes,
        "remaining_seconds": max(
            0,
            exam.duration_minutes * 60
            - int((datetime.now(timezone.utc) - aware(attempt.started_at)).total_seconds()),
        ),
        "resumed": existing is not None,
    }


def _answer_payload(answer: ExamAnswer, include_solution: bool) -> dict[str, Any]:
    payload = {
        "question_id": answer.question_id,
        "response": answer.response or {},
        "is_correct": answer.is_correct,
        "points_awarded": answer.points_awarded,
        "flagged": answer.flagged,
        "time_spent_seconds": answer.time_spent_seconds,
    }
    if include_solution:
        payload.update(
            {
                "correct_answer": answer.question.answer if answer.question else {},
                "explanation": answer.question.explanation if answer.question else "",
                "question_type": answer.question.question_type if answer.question else "",
                "section": answer.question.section if answer.question else "",
            }
        )
    return payload


def _attempt_payload(attempt: ExamAttempt, db: Session, include_solutions: bool = False) -> dict[str, Any]:
    exam = attempt.exam or db.get(Examination, attempt.exam_id)
    remaining = None
    if attempt.status == "in_progress" and exam:
        elapsed = int((datetime.now(timezone.utc) - aware(attempt.started_at)).total_seconds())
        remaining = max(0, exam.duration_minutes * 60 - elapsed)
    answers = list(
        db.scalars(
            select(ExamAnswer)
            .where(ExamAnswer.attempt_id == attempt.id)
            .options(joinedload(ExamAnswer.question))
        )
    )
    answers.sort(key=lambda row: row.question.sort_order if row.question else 0)
    return {
        "id": attempt.id,
        "exam_id": attempt.exam_id,
        "exam_title": exam.title if exam else "",
        "exam_slug": exam.slug if exam else "",
        "status": attempt.status,
        "started_at": attempt.started_at,
        "submitted_at": attempt.submitted_at,
        "score": attempt.score,
        "section_scores": attempt.section_scores or {},
        "time_spent_seconds": attempt.time_spent_seconds,
        "total_points": exam.total_points if exam else None,
        "pass_score": exam.pass_score if exam else None,
        "remaining_seconds": remaining,
        "answers": [_answer_payload(answer, include_solutions) for answer in answers],
    }


@router.get("/attempts")
def attempt_history(
    limit: int = Query(default=20, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    attempts = list(
        db.scalars(
            select(ExamAttempt)
            .where(ExamAttempt.user_id == user.id)
            .options(joinedload(ExamAttempt.exam))
            .order_by(ExamAttempt.started_at.desc())
            .limit(limit)
        )
    )
    return [
        {
            "id": attempt.id,
            "exam_id": attempt.exam_id,
            "exam_title": attempt.exam.title if attempt.exam else "",
            "exam_type": attempt.exam.exam_type if attempt.exam else "",
            "exam_slug": attempt.exam.slug if attempt.exam else "",
            "status": attempt.status,
            "score": attempt.score,
            "section_scores": attempt.section_scores or {},
            "started_at": attempt.started_at,
            "submitted_at": attempt.submitted_at,
            "time_spent_seconds": attempt.time_spent_seconds,
        }
        for attempt in attempts
    ]


@router.get("/attempts/{attempt_id}")
def get_attempt(
    attempt_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    attempt = owned_attempt(
        db, user.id, attempt_id, allow_staff=user.role in {"teacher", "admin"}
    )
    return _attempt_payload(attempt, db, include_solutions=attempt.status == "submitted")


def _ensure_open(attempt: ExamAttempt, exam: Examination) -> None:
    if attempt.status != "in_progress":
        raise HTTPException(status_code=409, detail="This examination has already been submitted")
    elapsed = int((datetime.now(timezone.utc) - aware(attempt.started_at)).total_seconds())
    if elapsed > exam.duration_minutes * 60 + 15:
        raise HTTPException(status_code=409, detail="Time has expired. Submit the examination now.")


@router.patch("/attempts/{attempt_id}/answers")
def save_answer(
    attempt_id: int,
    payload: AnswerIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    attempt = owned_attempt(db, user.id, attempt_id)
    exam = attempt.exam or db.get(Examination, attempt.exam_id)
    if not exam:
        raise HTTPException(status_code=404, detail="Examination not found")
    _ensure_open(attempt, exam)
    question = db.get(Question, payload.question_id)
    if not question or question.exam_id != attempt.exam_id:
        raise HTTPException(status_code=404, detail="Question not part of this examination")
    answer = db.scalar(
        select(ExamAnswer).where(
            ExamAnswer.attempt_id == attempt.id, ExamAnswer.question_id == question.id
        )
    )
    if not answer:
        answer = ExamAnswer(attempt_id=attempt.id, question_id=question.id)
        db.add(answer)
    answer.response = payload.response
    answer.flagged = payload.flagged
    answer.time_spent_seconds = payload.time_spent_seconds
    db.commit()
    return {"saved": True, "question_id": question.id, "flagged": payload.flagged}


def _grade_exam_answer(question: Question, response: dict[str, Any]) -> tuple[bool | None, float]:
    if question.question_type in {"short_answer", "speaking"}:
        text = str(response.get("transcript") or response.get("text") or response.get("value") or "").strip()
        target = str(
            (question.answer or {}).get("text")
            or (question.payload or {}).get("target_text")
            or ""
        )
        if not text:
            return False, 0.0
        chars = len(text)
        if target:
            similarity = text_similarity(target, text)
        else:
            similarity = min(1.0, chars / 20)
        quality = max(0.0, min(1.0, similarity if target else min(1.0, chars / 30)))
        if chars >= 8:
            quality = max(quality, 0.45)
        correct = quality >= 0.6
        return correct, round(question.points * quality, 1)
    correct, ratio = grade_response(
        question.question_type,
        question.payload or {},
        question.answer or {},
        response,
    )
    return correct, round(question.points * ratio, 1)


@router.post("/exams/{exam_id}/grade")
def grade_guest_exam(
    exam_id: int,
    payload: SubmitExamIn | None = None,
    db: Session = Depends(get_db),
):
    """Grade a guest attempt without persisting an attempt or awarding XP."""
    exam = db.scalar(
        select(Examination)
        .where(Examination.id == exam_id)
        .options(selectinload(Examination.questions))
    )
    if not exam or not exam.is_published:
        raise HTTPException(status_code=404, detail="Examination not found")
    incoming = {
        item.question_id: item
        for item in (payload.answers if payload and payload.answers else [])
    }
    answers: list[dict[str, Any]] = []
    sections: dict[str, dict[str, Any]] = {}
    earned_total = 0.0
    time_spent = 0
    for question in exam.questions:
        submitted = incoming.get(question.id)
        response = submitted.response if submitted else {}
        flagged = submitted.flagged if submitted else False
        elapsed = submitted.time_spent_seconds if submitted else 0
        correct, awarded = _grade_exam_answer(question, response or {})
        time_spent += elapsed
        earned_total += awarded
        bucket = sections.setdefault(question.section, {"earned": 0.0, "total": 0, "percent": 0})
        bucket["earned"] += awarded
        bucket["total"] += question.points
        answers.append(
            {
                "question_id": question.id,
                "response": response or {},
                "is_correct": correct,
                "points_awarded": awarded,
                "flagged": flagged,
                "time_spent_seconds": elapsed,
                "correct_answer": question.answer or {},
                "explanation": question.explanation,
                "question_type": question.question_type,
                "section": question.section,
            }
        )
    total_possible = sum(question.points for question in exam.questions) or exam.total_points
    for bucket in sections.values():
        bucket["earned"] = round(bucket["earned"], 1)
        bucket["percent"] = round(bucket["earned"] * 100 / bucket["total"]) if bucket["total"] else 0
    score = round(earned_total * 100 / total_possible, 1) if total_possible else 0
    now = datetime.now(timezone.utc)
    return {
        "id": 0,
        "exam_id": exam.id,
        "exam_title": exam.title,
        "exam_slug": exam.slug,
        "status": "submitted",
        "started_at": now,
        "submitted_at": now,
        "score": score,
        "section_scores": sections,
        "time_spent_seconds": time_spent,
        "total_points": exam.total_points,
        "pass_score": exam.pass_score,
        "remaining_seconds": None,
        "answers": answers,
    }


@router.post("/attempts/{attempt_id}/submit")
def submit_exam(
    attempt_id: int,
    payload: SubmitExamIn | None = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    attempt = owned_attempt(db, user.id, attempt_id)
    if attempt.status == "submitted":
        return _attempt_payload(attempt, db, include_solutions=True)
    exam = attempt.exam or db.get(Examination, attempt.exam_id)
    if not exam:
        raise HTTPException(status_code=404, detail="Examination not found")

    incoming = payload.answers if payload and payload.answers else []
    incoming_map = {item.question_id: item for item in incoming}
    existing_map = {answer.question_id: answer for answer in attempt.answers}
    for question in exam.questions:
        answer = existing_map.get(question.id)
        incoming_answer = incoming_map.get(question.id)
        if incoming_answer:
            if not answer:
                answer = ExamAnswer(attempt_id=attempt.id, question_id=question.id)
                db.add(answer)
                existing_map[question.id] = answer
            answer.response = incoming_answer.response
            answer.flagged = incoming_answer.flagged
            answer.time_spent_seconds = incoming_answer.time_spent_seconds
        if not answer:
            answer = ExamAnswer(
                attempt_id=attempt.id,
                question_id=question.id,
                response={},
                is_correct=False,
                points_awarded=0,
            )
            db.add(answer)
            existing_map[question.id] = answer
        correct, awarded = _grade_exam_answer(question, answer.response or {})
        answer.is_correct = correct
        answer.points_awarded = awarded

    db.flush()
    # Re-query answers so relationships and totals are complete.
    answers = list(
        db.scalars(
            select(ExamAnswer)
            .where(ExamAnswer.attempt_id == attempt.id)
            .options(joinedload(ExamAnswer.question))
        )
    )
    sections: dict[str, dict[str, Any]] = {}
    earned_total = 0.0
    for answer in answers:
        question = answer.question
        if not question:
            continue
        bucket = sections.setdefault(
            question.section, {"earned": 0.0, "total": 0, "percent": 0}
        )
        bucket["earned"] += answer.points_awarded or 0
        bucket["total"] += question.points
        earned_total += answer.points_awarded or 0
    total_possible = sum(question.points for question in exam.questions) or exam.total_points
    for bucket in sections.values():
        bucket["earned"] = round(bucket["earned"], 1)
        bucket["percent"] = round(bucket["earned"] * 100 / bucket["total"]) if bucket["total"] else 0
    score = round(earned_total * 100 / total_possible, 1) if total_possible else 0
    attempt.score = score
    attempt.section_scores = sections
    attempt.status = "submitted"
    attempt.submitted_at = datetime.now(timezone.utc)
    attempt.time_spent_seconds = max(
        0,
        int((aware(attempt.submitted_at) - aware(attempt.started_at)).total_seconds()),
    )
    xp = 30 + int(score / 5)
    if score >= exam.pass_score:
        xp += 40
    record_study(
        db,
        user,
        "exam_submitted",
        minutes=max(1, exam.duration_minutes // 2),
        xp=xp,
        detail={"exam_id": exam.id, "score": score},
    )
    award_achievements(db, user)
    db.commit()
    db.refresh(attempt)
    return _attempt_payload(attempt, db, include_solutions=True)


@router.get("/attempts/{attempt_id}/result")
def attempt_result(
    attempt_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    attempt = owned_attempt(
        db, user.id, attempt_id, allow_staff=user.role in {"teacher", "admin"}
    )
    if attempt.status != "submitted":
        raise HTTPException(status_code=409, detail="The examination has not been submitted")
    return _attempt_payload(attempt, db, include_solutions=True)


@router.get("/exam-analytics")
def exam_analytics(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    attempts = list(
        db.scalars(
            select(ExamAttempt)
            .where(ExamAttempt.user_id == user.id, ExamAttempt.status == "submitted")
            .options(joinedload(ExamAttempt.exam))
            .order_by(ExamAttempt.submitted_at)
        )
    )
    by_section: dict[str, list[float]] = {}
    for attempt in attempts:
        for section, data in (attempt.section_scores or {}).items():
            percent = data.get("percent", 0) if isinstance(data, dict) else data
            by_section.setdefault(section, []).append(float(percent or 0))
    timeline = [
        {
            "attempt_id": attempt.id,
            "exam": attempt.exam.title if attempt.exam else "",
            "score": attempt.score,
            "submitted_at": attempt.submitted_at,
        }
        for attempt in attempts
    ]
    latest = timeline[-1] if timeline else None
    previous = timeline[-2] if len(timeline) > 1 else None
    return {
        "attempts": len(attempts),
        "average_score": round(sum(a.score or 0 for a in attempts) / len(attempts), 1) if attempts else 0,
        "best_score": max((a.score or 0 for a in attempts), default=0),
        "latest": latest,
        "change": round((latest["score"] or 0) - (previous["score"] or 0), 1)
        if latest and previous
        else None,
        "sections": [
            {"section": section, "average": round(sum(values) / len(values), 1)}
            for section, values in by_section.items()
        ],
        "timeline": timeline,
    }