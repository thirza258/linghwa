from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload, selectinload

from ..database import get_db
from ..deps import get_current_user, get_optional_user
from ..models import (
    Course,
    Enrollment,
    Exercise,
    LearningProgress,
    Lesson,
    Module,
    ProficiencyLevel,
    User,
)
from ..schemas import (
    CourseDetail,
    CourseSummary,
    ExerciseOut,
    LessonDetail,
    LevelOut,
    ModuleOut,
)
from ..services import award_achievements, record_study
from .utils import course_lesson_ids, course_progress, enrolled, lesson_state

router = APIRouter(tags=["curriculum"])


def _summary(course: Course, db: Session, user_id: int | None) -> dict:
    return {
        "id": course.id,
        "slug": course.slug,
        "title": course.title,
        "subtitle": course.subtitle,
        "description": course.description,
        "course_type": course.course_type,
        "icon": course.icon,
        "accent": course.accent,
        "duration_hours": course.duration_hours,
        "lesson_count": course.lesson_count,
        "tags": course.tags or [],
        "level": LevelOut.model_validate(course.level) if course.level else None,
        "enrolled": enrolled(db, user_id, course.id),
        "progress_percent": course_progress(db, user_id, course.id),
    }


@router.get("/levels")
def list_levels(user: User | None = Depends(get_optional_user), db: Session = Depends(get_db)):
    levels = list(db.scalars(select(ProficiencyLevel).order_by(ProficiencyLevel.level_number)))
    result = []
    for level in levels:
        courses = list(db.scalars(select(Course).where(Course.level_id == level.id)))
        completed = 0
        total = 0
        for course in courses:
            ids = course_lesson_ids(db, course.id)
            total += len(ids)
            if ids and user is not None:
                completed += db.scalar(
                    select(func.count(LearningProgress.id)).where(
                        LearningProgress.user_id == user.id,
                        LearningProgress.lesson_id.in_(ids),
                        LearningProgress.status == "completed",
                    )
                ) or 0
        result.append(
            {
                **LevelOut.model_validate(level).model_dump(),
                "course_count": len(courses),
                "lesson_count": total,
                "completed_lessons": completed,
                "progress_percent": round(completed * 100 / total) if total else 0,
            }
        )
    return result


@router.get("/courses")
def list_courses(
    course_type: str | None = None,
    level: int | None = None,
    search: str | None = None,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    query = (
        select(Course)
        .where(Course.is_published.is_(True))
        .options(joinedload(Course.level))
        .order_by(Course.sort_order, Course.title)
    )
    if course_type and course_type != "all":
        query = query.where(Course.course_type == course_type)
    if level is not None:
        query = query.join(ProficiencyLevel).where(ProficiencyLevel.level_number == level)
    if search:
        needle = f"%{search.strip()}%"
        query = query.where(Course.title.ilike(needle) | Course.subtitle.ilike(needle))
    courses = list(db.scalars(query))
    return [_summary(course, db, user.id if user else None) for course in courses]


@router.get("/courses/{slug}", response_model=CourseDetail)
def get_course(slug: str, user: User | None = Depends(get_optional_user), db: Session = Depends(get_db)):
    course = db.scalar(
        select(Course)
        .where(Course.slug == slug)
        .options(
            joinedload(Course.level),
            selectinload(Course.modules).selectinload(Module.lessons),
        )
    )
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")
    modules = []
    for module in course.modules:
        lessons = []
        for lesson in module.lessons:
            if not lesson.is_published:
                continue
            status, percent = lesson_state(db, user.id if user else None, lesson.id)
            lessons.append(
                {
                    "id": lesson.id,
                    "slug": lesson.slug,
                    "title": lesson.title,
                    "title_zh": lesson.title_zh,
                    "lesson_type": lesson.lesson_type,
                    "summary": lesson.summary,
                    "duration_minutes": lesson.duration_minutes,
                    "xp_reward": lesson.xp_reward,
                    "sort_order": lesson.sort_order,
                    "is_published": lesson.is_published,
                    "status": status,
                    "progress_percent": percent,
                }
            )
        modules.append(
            {
                "id": module.id,
                "title": module.title,
                "description": module.description,
                "sort_order": module.sort_order,
                "is_assessment": module.is_assessment,
                "lessons": lessons,
            }
        )
    summary = _summary(course, db, user.id if user else None)
    return {**summary, "modules": modules}


@router.post("/courses/{course_id}/enroll")
def enroll(
    course_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    course = db.get(Course, course_id)
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")
    existing = db.scalar(
        select(Enrollment).where(
            Enrollment.user_id == user.id, Enrollment.course_id == course_id
        )
    )
    if existing:
        existing.last_accessed_at = datetime.now(timezone.utc)
    else:
        db.add(Enrollment(user_id=user.id, course_id=course_id))
    db.commit()
    return {"enrolled": True, "course_id": course_id}


def _lesson_payload(lesson: Lesson, db: Session, user_id: int | None) -> dict:
    status, percent = lesson_state(db, user_id, lesson.id)
    exercises = [
        ExerciseOut.model_validate(exercise)
        for exercise in sorted(lesson.exercises, key=lambda row: row.sort_order)
    ]
    return {
        "id": lesson.id,
        "slug": lesson.slug,
        "title": lesson.title,
        "title_zh": lesson.title_zh,
        "lesson_type": lesson.lesson_type,
        "summary": lesson.summary,
        "duration_minutes": lesson.duration_minutes,
        "xp_reward": lesson.xp_reward,
        "sort_order": lesson.sort_order,
        "is_published": lesson.is_published,
        "status": status,
        "progress_percent": percent,
        "content": lesson.content or {},
        "prerequisite_ids": lesson.prerequisite_ids or [],
        "exercises": exercises,
    }


@router.get("/lessons/{lesson_id}", response_model=LessonDetail)
def get_lesson(lesson_id: int, user: User | None = Depends(get_optional_user), db: Session = Depends(get_db)):
    lesson = db.get(Lesson, lesson_id)
    if not lesson or not lesson.is_published:
        raise HTTPException(status_code=404, detail="Lesson not found")
    return _lesson_payload(lesson, db, user.id if user else None)


@router.put("/lessons/{lesson_id}/progress")
def update_progress(
    lesson_id: int,
    payload: dict,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    lesson = db.get(Lesson, lesson_id)
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")
    percent = max(0, min(100, int(payload.get("progress_percent", 0))))
    seconds = max(0, int(payload.get("time_spent_seconds", 0)))
    progress = db.scalar(
        select(LearningProgress).where(
            LearningProgress.user_id == user.id, LearningProgress.lesson_id == lesson_id
        )
    )
    if not progress:
        progress = LearningProgress(user_id=user.id, lesson_id=lesson_id)
        db.add(progress)
    progress.progress_percent = max(progress.progress_percent, percent)
    progress.time_spent_seconds += seconds
    if progress.progress_percent >= 100 and progress.status != "completed":
        progress.status = "completed"
        progress.completed_at = datetime.now(timezone.utc)
    elif progress.status != "completed":
        progress.status = "in_progress"
    db.commit()
    return {
        "status": progress.status,
        "progress_percent": progress.progress_percent,
        "time_spent_seconds": progress.time_spent_seconds,
    }


@router.post("/lessons/{lesson_id}/complete")
def complete_lesson(
    lesson_id: int,
    payload: dict | None = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    lesson = db.get(Lesson, lesson_id)
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")
    body = payload or {}
    seconds = max(0, int(body.get("time_spent_seconds", 0)))
    progress = db.scalar(
        select(LearningProgress).where(
            LearningProgress.user_id == user.id, LearningProgress.lesson_id == lesson_id
        )
    )
    first_completion = progress is None or progress.status != "completed"
    if not progress:
        progress = LearningProgress(user_id=user.id, lesson_id=lesson_id)
        db.add(progress)
    progress.status = "completed"
    progress.progress_percent = 100
    progress.time_spent_seconds += seconds
    progress.completed_at = progress.completed_at or datetime.now(timezone.utc)
    xp = 0
    newly = []
    if first_completion:
        xp = lesson.xp_reward
        record_study(
            db,
            user,
            "lesson_completed",
            minutes=max(1, lesson.duration_minutes),
            xp=xp,
            detail={"lesson_id": lesson.id, "title": lesson.title},
        )
        newly = award_achievements(db, user)
    db.commit()
    return {
        "status": "completed",
        "xp_earned": xp,
        "streak_count": user.streak_count,
        "achievements": [{"title": a.title, "description": a.description, "xp_reward": a.xp_reward} for a in newly],
    }