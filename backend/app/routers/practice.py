from __future__ import annotations

import re
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import settings
from ..database import get_db
from ..deps import get_current_user, get_optional_user, require_staff
from ..models import (
    Course,
    Exercise,
    Lesson,
    Module,
    SpeakingSubmission,
    User,
    Vocabulary,
    VocabularyReview,
    WritingSubmission,
)
from ..schemas import (
    ExerciseOut,
    ExerciseResult,
    ExerciseSubmitIn,
    PronunciationScoreIn,
    ReviewSubmitIn,
    SpeakingSubmissionIn,
    WritingFeedbackIn,
)
from ..services import (
    award_achievements,
    evaluate_writing,
    grade_response,
    normalize_text,
    record_study,
    schedule_review,
    text_similarity,
)

router = APIRouter(tags=["practice"])

ALLOWED_AUDIO = {
    "audio/webm": ".webm",
    "audio/ogg": ".ogg",
    "audio/wav": ".wav",
    "audio/x-wav": ".wav",
    "audio/mpeg": ".mp3",
    "audio/mp4": ".m4a",
    "video/webm": ".webm",
}
MAX_AUDIO_BYTES = 8 * 1024 * 1024


@router.get("/exercises/{exercise_id}", response_model=ExerciseOut)
def get_exercise(exercise_id: int, db: Session = Depends(get_db)):
    exercise = db.get(Exercise, exercise_id)
    if not exercise:
        raise HTTPException(status_code=404, detail="Exercise not found")
    return exercise


@router.post("/exercises/{exercise_id}/submit", response_model=ExerciseResult)
def submit_exercise(
    exercise_id: int,
    payload: ExerciseSubmitIn,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    exercise = db.get(Exercise, exercise_id)
    if not exercise:
        raise HTTPException(status_code=404, detail="Exercise not found")
    correct, score = grade_response(
        exercise.exercise_type, exercise.payload or {}, exercise.answer or {}, payload.response
    )
    xp = 0
    if correct and user is not None:
        xp = exercise.xp_reward
        record_study(
            db,
            user,
            "exercise",
            minutes=1,
            xp=xp,
            detail={"exercise_id": exercise.id, "type": exercise.exercise_type},
        )
        award_achievements(db, user)
        db.commit()
    return {
        "correct": correct,
        "score": round(score, 2),
        "explanation": exercise.explanation,
        "correct_answer": exercise.answer,
        "xp_earned": xp,
    }


@router.get("/reviews/queue")
def review_queue(
    limit: int = Query(default=20, ge=1, le=60),
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    if user is None:
        words = list(
            db.scalars(
                select(Vocabulary)
                .order_by(Vocabulary.hsk_level, Vocabulary.frequency_rank)
                .limit(limit)
            )
        )
        items = [
            {
                "review_id": None,
                "vocabulary": {
                    "id": word.id,
                    "simplified": word.simplified,
                    "traditional": word.traditional,
                    "pinyin": word.pinyin,
                    "meanings": word.meanings,
                    "examples": word.examples,
                    "hsk_level": word.hsk_level,
                    "category": word.category,
                },
                "state": "new",
                "stability": 0,
                "due_at": now,
                "is_new": True,
            }
            for word in words
        ]
        return {
            "items": items,
            "due_count": 0,
            "reviewed_today": 0,
            "new_available": len(items),
            "guest": True,
        }
    due = list(
        db.scalars(
            select(VocabularyReview)
            .where(VocabularyReview.user_id == user.id, VocabularyReview.due_at <= now)
            .order_by(VocabularyReview.due_at)
            .limit(limit)
        )
    )
    reviews_by_vocab = {row.vocabulary_id: row for row in due}
    vocab_ids = list(reviews_by_vocab.keys())
    vocab = list(db.scalars(select(Vocabulary).where(Vocabulary.id.in_(vocab_ids)))) if vocab_ids else []
    vocab_map = {item.id: item for item in vocab}
    items = []
    for review in due:
        word = vocab_map.get(review.vocabulary_id)
        if word:
            items.append(
                {
                    "review_id": review.id,
                    "vocabulary": {
                        "id": word.id,
                        "simplified": word.simplified,
                        "traditional": word.traditional,
                        "pinyin": word.pinyin,
                        "meanings": word.meanings,
                        "examples": word.examples,
                        "hsk_level": word.hsk_level,
                        "category": word.category,
                    },
                    "state": review.state,
                    "stability": review.stability,
                    "due_at": review.due_at,
                    "is_new": False,
                }
            )
    if len(items) < limit:
        reviewed_ids = set(
            db.scalars(select(VocabularyReview.vocabulary_id).where(VocabularyReview.user_id == user.id))
        )
        query = select(Vocabulary).order_by(Vocabulary.hsk_level, Vocabulary.frequency_rank)
        if reviewed_ids:
            query = query.where(Vocabulary.id.notin_(reviewed_ids))
        new_words = list(db.scalars(query.limit(limit - len(items))))
        for word in new_words:
            items.append(
                {
                    "review_id": None,
                    "vocabulary": {
                        "id": word.id,
                        "simplified": word.simplified,
                        "traditional": word.traditional,
                        "pinyin": word.pinyin,
                        "meanings": word.meanings,
                        "examples": word.examples,
                        "hsk_level": word.hsk_level,
                        "category": word.category,
                    },
                    "state": "new",
                    "stability": 0,
                    "due_at": now,
                    "is_new": True,
                }
            )
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    reviewed_today = db.scalar(
        select(func.count(VocabularyReview.id)).where(
            VocabularyReview.user_id == user.id,
            VocabularyReview.last_reviewed_at >= today_start,
        )
    ) or 0
    total_due = db.scalar(
        select(func.count(VocabularyReview.id)).where(
            VocabularyReview.user_id == user.id, VocabularyReview.due_at <= now
        )
    ) or 0
    return {
        "items": items,
        "due_count": total_due,
        "reviewed_today": reviewed_today,
        "new_available": sum(1 for item in items if item["is_new"]),
    }


@router.post("/reviews")
def submit_review(
    payload: ReviewSubmitIn,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    word = db.get(Vocabulary, payload.vocabulary_id)
    if not word:
        raise HTTPException(status_code=404, detail="Vocabulary entry not found")
    if user is None:
        interval_days = {1: 0.01, 2: 1, 3: 3, 4: 7}[payload.rating]
        return {
            "next_due_at": datetime.now(timezone.utc) + timedelta(days=interval_days),
            "stability": {1: 0.4, 2: 1.1, 3: 2.8, 4: 6.5}[payload.rating],
            "state": "guest",
            "xp_earned": 0,
            "achievements": [],
            "guest": True,
        }
    review = db.scalar(
        select(VocabularyReview).where(
            VocabularyReview.user_id == user.id,
            VocabularyReview.vocabulary_id == payload.vocabulary_id,
        )
    )
    if not review:
        review = VocabularyReview(
            user_id=user.id,
            vocabulary_id=payload.vocabulary_id,
            state="new",
            due_at=datetime.now(timezone.utc),
        )
        db.add(review)
        db.flush()
    schedule_review(review, payload.rating)
    xp = {1: 2, 2: 4, 3: 6, 4: 8}[payload.rating]
    record_study(
        db,
        user,
        "vocabulary_review",
        minutes=1,
        xp=xp,
        detail={"vocabulary_id": word.id, "rating": payload.rating},
    )
    newly = award_achievements(db, user)
    db.commit()
    return {
        "next_due_at": review.due_at,
        "stability": round(review.stability, 2),
        "state": review.state,
        "xp_earned": xp,
        "achievements": [{"title": a.title, "xp_reward": a.xp_reward} for a in newly],
    }


@router.get("/reviews/stats")
def review_stats(user: User | None = Depends(get_optional_user), db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)
    if user is None:
        return {"tracked": 0, "due": 0, "mastered": 0, "reviewed_today": 0, "retention_estimate": 0, "guest": True}
    total = db.scalar(select(func.count(VocabularyReview.id)).where(VocabularyReview.user_id == user.id)) or 0
    due = db.scalar(
        select(func.count(VocabularyReview.id)).where(
            VocabularyReview.user_id == user.id, VocabularyReview.due_at <= now
        )
    ) or 0
    mastery = db.scalar(
        select(func.count(VocabularyReview.id)).where(
            VocabularyReview.user_id == user.id, VocabularyReview.stability >= 21
        )
    ) or 0
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    reviewed_today = db.scalar(
        select(func.count(VocabularyReview.id)).where(
            VocabularyReview.user_id == user.id, VocabularyReview.last_reviewed_at >= today_start
        )
    ) or 0
    return {
        "tracked": total,
        "due": due,
        "mastered": mastery,
        "reviewed_today": reviewed_today,
        "retention_estimate": round(mastery * 100 / total) if total else 0,
    }


@router.post("/pronunciation/score")
def pronunciation_score(payload: PronunciationScoreIn):
    if not payload.target_text.strip():
        raise HTTPException(status_code=422, detail="Target text is required")
    if not payload.transcript.strip():
        return {
            "overall": 0,
            "character_accuracy": 0,
            "completeness": 0,
            "fluency": 0,
            "tone_accuracy": None,
            "transcript": "",
            "feedback": ["No speech was recognised. Check microphone permission and try again."],
            "method": "browser-speech-recognition",
        }
    accuracy = text_similarity(payload.target_text, payload.transcript)
    target_len = len(normalize_text(payload.target_text))
    heard_len = len(normalize_text(payload.transcript))
    completeness = min(1.0, heard_len / max(1, target_len))
    expected_seconds = max(1.0, target_len / 3.2)
    duration = payload.duration_seconds or expected_seconds
    ratio = duration / expected_seconds
    fluency = max(0.0, min(1.0, 1.0 - abs(ratio - 1.0) * 0.55))
    overall = round((accuracy * 0.6 + completeness * 0.2 + fluency * 0.2) * 100)
    feedback = []
    if accuracy >= 0.9:
        feedback.append("The recognised characters match the target closely.")
    elif accuracy >= 0.7:
        feedback.append("Most of the sentence was recognised; repeat the unclear syllables slowly.")
    else:
        feedback.append("The recogniser heard a different sentence. Slow down and separate the tones.")
    if completeness < 0.85:
        feedback.append("Part of the target was missing. Complete the full sentence.")
    if ratio > 1.35:
        feedback.append("Pace was slow relative to the target length; practise in rhythm groups.")
    if ratio < 0.65:
        feedback.append("Pace was very fast; prioritise clear tones over speed.")
    return {
        "overall": overall,
        "character_accuracy": round(accuracy * 100),
        "completeness": round(completeness * 100),
        "fluency": round(fluency * 100),
        "tone_accuracy": None,
        "transcript": payload.transcript,
        "feedback": feedback,
        "method": "browser-speech-recognition",
        "disclaimer": "Scores compare recognised text, not acoustic pronunciation. Tone and phoneme accuracy require a configured speech model.",
    }


@router.post("/speaking/upload")
async def upload_speaking_audio(file: UploadFile = File(...), user: User = Depends(get_current_user)):
    if file.content_type not in ALLOWED_AUDIO:
        raise HTTPException(status_code=415, detail="Unsupported audio format. Use webm, ogg, wav, mp3, or m4a.")
    content = await file.read(MAX_AUDIO_BYTES + 1)
    if len(content) > MAX_AUDIO_BYTES:
        raise HTTPException(status_code=413, detail="Audio file is too large (maximum 8 MB).")
    if not content:
        raise HTTPException(status_code=422, detail="Audio file is empty.")
    upload_dir = Path(settings.upload_dir)
    upload_dir.mkdir(parents=True, exist_ok=True)
    filename = f"{user.id}-{uuid.uuid4().hex}{ALLOWED_AUDIO[file.content_type]}"
    path = upload_dir / filename
    path.write_bytes(content)
    return {"audio_url": f"/uploads/{filename}", "bytes": len(content)}


@router.post("/speaking/submissions")
def create_speaking_submission(
    payload: SpeakingSubmissionIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    submission = SpeakingSubmission(
        user_id=user.id,
        prompt=payload.prompt,
        target_text=payload.target_text,
        transcript=payload.transcript,
        score=payload.score,
        feedback=payload.feedback,
    )
    db.add(submission)
    record_study(db, user, "speaking", minutes=2, xp=8, detail={"prompt": payload.prompt})
    award_achievements(db, user)
    db.commit()
    db.refresh(submission)
    return {"id": submission.id, "score": submission.score, "created_at": submission.created_at}


@router.get("/speaking/submissions")
def list_speaking_submissions(
    limit: int = Query(default=20, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return list(
        db.scalars(
            select(SpeakingSubmission)
            .where(SpeakingSubmission.user_id == user.id)
            .order_by(SpeakingSubmission.created_at.desc())
            .limit(limit)
        )
    )


@router.post("/writing/submissions")
async def create_writing_submission(
    payload: WritingFeedbackIn,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    chars = len(re.findall(r"[一-鿿]", payload.content))
    if chars < 5:
        raise HTTPException(status_code=422, detail="Write at least five Chinese characters before requesting feedback.")
    score, feedback, provider = await evaluate_writing(payload.prompt, payload.content, payload.level)
    if user is None:
        return {
            "id": 0,
            "prompt": payload.prompt,
            "content": payload.content,
            "word_count": chars,
            "status": "guest",
            "score": score,
            "feedback": feedback,
            "provider": provider,
            "character_count": chars,
            "created_at": datetime.now(timezone.utc),
            "guest": True,
        }
    submission = WritingSubmission(
        user_id=user.id,
        prompt=payload.prompt,
        content=payload.content,
        word_count=chars,
        score=score,
        feedback=feedback,
        status="ai_reviewed" if provider.startswith("local") is False else "auto_reviewed",
    )
    db.add(submission)
    record_study(db, user, "writing", minutes=5, xp=15, detail={"prompt": payload.prompt})
    award_achievements(db, user)
    db.commit()
    db.refresh(submission)
    return {
        "id": submission.id,
        "prompt": submission.prompt,
        "content": submission.content,
        "word_count": submission.word_count,
        "status": submission.status,
        "score": submission.score,
        "feedback": submission.feedback,
        "provider": provider,
        "character_count": chars,
        "created_at": submission.created_at,
        "guest": False,
    }


@router.get("/writing/submissions")
def list_writing_submissions(
    limit: int = Query(default=20, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return list(
        db.scalars(
            select(WritingSubmission)
            .where(WritingSubmission.user_id == user.id)
            .order_by(WritingSubmission.created_at.desc())
            .limit(limit)
        )
    )


@router.get("/writing/submissions/{submission_id}")
def get_writing_submission(
    submission_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    submission = db.get(WritingSubmission, submission_id)
    if not submission:
        raise HTTPException(status_code=404, detail="Submission not found")
    if submission.user_id != user.id and user.role not in {"teacher", "admin"}:
        raise HTTPException(status_code=403, detail="Not allowed")
    return submission

@router.get("/listening/drills")
def listening_drills(
    level: int | None = None,
    limit: int = Query(default=40, ge=1, le=120),
    db: Session = Depends(get_db),
):
    """Return listening exercises from across the curriculum without answers."""
    rows = db.execute(
        select(Exercise, Lesson, Module, Course)
        .join(Lesson, Exercise.lesson_id == Lesson.id)
        .join(Module, Lesson.module_id == Module.id)
        .join(Course, Module.course_id == Course.id)
        .where(Exercise.exercise_type == "listening", Lesson.is_published.is_(True))
        .order_by(Course.sort_order, Lesson.sort_order, Exercise.sort_order)
        .limit(limit * 3)
    ).all()
    drills = []
    for exercise, lesson, module, course in rows:
        course_level = course.level.level_number if course.level else 0
        if level is not None and course_level != level:
            continue
        drills.append(
            {
                "exercise_id": exercise.id,
                "prompt": exercise.prompt,
                "instructions": exercise.instructions,
                "audio_text": (exercise.payload or {}).get("audio_text", ""),
                "options": (exercise.payload or {}).get("options", []),
                "level": course_level,
                "course_title": course.title,
                "lesson_title": lesson.title,
                "xp_reward": exercise.xp_reward,
            }
        )
        if len(drills) >= limit:
            break
    return drills
