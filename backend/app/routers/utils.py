from __future__ import annotations

from datetime import datetime, timezone

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..models import (
    Course,
    Enrollment,
    ExamAttempt,
    LearningProgress,
    Lesson,
    Module,
)


def aware(value: datetime | None) -> datetime | None:
    if value is None:
        return None
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value


def lesson_state(db: Session, user_id: int | None, lesson_id: int) -> tuple[str, int]:
    if not user_id:
        return "not_started", 0
    progress = db.scalar(
        select(LearningProgress).where(
            LearningProgress.user_id == user_id, LearningProgress.lesson_id == lesson_id
        )
    )
    if not progress:
        return "not_started", 0
    return progress.status, progress.progress_percent


def course_lesson_ids(db: Session, course_id: int) -> list[int]:
    return list(
        db.scalars(
            select(Lesson.id)
            .join(Module, Lesson.module_id == Module.id)
            .where(Module.course_id == course_id)
        )
    )


def course_progress(db: Session, user_id: int | None, course_id: int) -> int:
    if not user_id:
        return 0
    lesson_ids = course_lesson_ids(db, course_id)
    if not lesson_ids:
        return 0
    completed = db.scalar(
        select(func.count(LearningProgress.id)).where(
            LearningProgress.user_id == user_id,
            LearningProgress.lesson_id.in_(lesson_ids),
            LearningProgress.status == "completed",
        )
    ) or 0
    return round(completed * 100 / len(lesson_ids))


def enrolled(db: Session, user_id: int | None, course_id: int) -> bool:
    if not user_id:
        return False
    return (
        db.scalar(
            select(Enrollment.id).where(
                Enrollment.user_id == user_id, Enrollment.course_id == course_id
            )
        )
        is not None
    )


def ensure_course(db: Session, course_id: int) -> Course:
    course = db.get(Course, course_id)
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")
    return course


def owned_attempt(db: Session, user_id: int, attempt_id: int, allow_staff: bool = False) -> ExamAttempt:
    attempt = db.get(ExamAttempt, attempt_id)
    if not attempt:
        raise HTTPException(status_code=404, detail="Exam attempt not found")
    if attempt.user_id != user_id and not allow_staff:
        raise HTTPException(status_code=403, detail="This attempt belongs to another user")
    return attempt