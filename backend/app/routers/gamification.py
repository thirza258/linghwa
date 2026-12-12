from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from ..database import get_db
from ..deps import get_current_user, get_optional_user
from ..models import (
    Achievement,
    Announcement,
    Course,
    Enrollment,
    ExamAttempt,
    LearningProgress,
    Lesson,
    Module,
    ProficiencyLevel,
    StudyEvent,
    User,
    UserAchievement,
    Vocabulary,
    VocabularyReview,
)
from ..schemas import UserOut
from ..services import today_utc
from .utils import course_progress

router = APIRouter(tags=["progress & gamification"])


def _level_name(level: int) -> str:
    return "Foundations" if level == 0 else f"HSK {level}"


def _weekly(db: Session, user_id: int) -> list[dict]:
    today = datetime.now(timezone.utc).date()
    start = today - timedelta(days=6)
    start_dt = datetime.combine(start, datetime.min.time(), tzinfo=timezone.utc)
    events = list(
        db.scalars(
            select(StudyEvent).where(
                StudyEvent.user_id == user_id, StudyEvent.created_at >= start_dt
            )
        )
    )
    buckets: dict[str, dict] = {}
    for offset in range(7):
        day = start + timedelta(days=offset)
        buckets[day.isoformat()] = {
            "date": day.isoformat(),
            "label": day.strftime("%a"),
            "minutes": 0,
            "xp": 0,
        }
    for event in events:
        created = event.created_at
        if created.tzinfo is None:
            created = created.replace(tzinfo=timezone.utc)
        key = created.date().isoformat()
        if key in buckets:
            buckets[key]["minutes"] += event.minutes
            buckets[key]["xp"] += event.xp
    return list(buckets.values())


def _continue_learning(db: Session, user: User) -> dict | None:
    progress = db.scalar(
        select(LearningProgress)
        .where(LearningProgress.user_id == user.id)
        .options(
            joinedload(LearningProgress.lesson).joinedload(Lesson.module).joinedload(Module.course)
        )
        .order_by(LearningProgress.updated_at.desc())
        .limit(1)
    )
    if progress and progress.lesson:
        lesson = progress.lesson
        course = lesson.module.course
        return {
            "course_id": course.id,
            "course_slug": course.slug,
            "course_title": course.title,
            "course_progress": course_progress(db, user.id, course.id),
            "lesson_id": lesson.id,
            "lesson_title": lesson.title,
            "lesson_duration": lesson.duration_minutes,
            "lesson_progress": progress.progress_percent,
            "status": progress.status,
        }
    enrollment = db.scalar(
        select(Enrollment)
        .where(Enrollment.user_id == user.id)
        .order_by(Enrollment.enrolled_at.desc())
        .limit(1)
    )
    if not enrollment:
        return None
    course = db.get(Course, enrollment.course_id)
    if not course:
        return None
    lesson = db.scalar(
        select(Lesson)
        .join(Module)
        .where(Module.course_id == course.id)
        .order_by(Module.sort_order, Lesson.sort_order)
        .limit(1)
    )
    if not lesson:
        return None
    return {
        "course_id": course.id,
        "course_slug": course.slug,
        "course_title": course.title,
        "course_progress": course_progress(db, user.id, course.id),
        "lesson_id": lesson.id,
        "lesson_title": lesson.title,
        "lesson_duration": lesson.duration_minutes,
        "lesson_progress": 0,
        "status": "not_started",
    }


def _achievement_state(db: Session, user: User) -> list[dict]:
    earned = {
        row.achievement_id: row.earned_at
        for row in db.scalars(select(UserAchievement).where(UserAchievement.user_id == user.id))
    }
    return [
        {
            "id": achievement.id,
            "code": achievement.code,
            "title": achievement.title,
            "description": achievement.description,
            "icon": achievement.icon,
            "xp_reward": achievement.xp_reward,
            "criteria": achievement.criteria,
            "earned": achievement.id in earned,
            "earned_at": earned.get(achievement.id),
        }
        for achievement in db.scalars(select(Achievement).order_by(Achievement.id))
    ]


def _challenge(db: Session, user: User) -> dict:
    # Deterministic daily selection so the same challenge is shown all day.
    # Keep the focus word close to the learner's current level.
    day_key = today_utc().toordinal()
    user_level = user.profile.current_level if user.profile else 0
    eligible = list(
        db.scalars(
            select(Vocabulary)
            .where(Vocabulary.hsk_level <= min(9, max(1, user_level + 1)))
            .order_by(Vocabulary.hsk_level, Vocabulary.frequency_rank)
        )
    )
    word = eligible[day_key % len(eligible)] if eligible else db.scalar(select(Vocabulary).limit(1))
    due = db.scalar(
        select(func.count(VocabularyReview.id)).where(
            VocabularyReview.user_id == user.id,
            VocabularyReview.due_at <= datetime.now(timezone.utc),
        )
    ) or 0
    return {
        "date": today_utc().isoformat(),
        "title": "Daily Mandarin Sprint",
        "description": "Review 10 cards, complete one lesson, and write one sentence with today's word.",
        "xp_reward": 40,
        "target_reviews": 10,
        "due_reviews": due,
        "focus_word": (
            {
                "id": word.id,
                "simplified": word.simplified,
                "pinyin": word.pinyin,
                "meaning": word.meanings.get("en", ""),
                "example": word.examples[0]["zh"] if word.examples else "",
            }
            if word
            else None
        ),
    }


@router.get("/dashboard")
def dashboard(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    today = datetime.now(timezone.utc).date()
    weekly = _weekly(db, user.id)
    minutes_today = next(
        (item["minutes"] for item in weekly if item["date"] == today.isoformat()), 0
    )
    lessons_completed = db.scalar(
        select(func.count(LearningProgress.id)).where(
            LearningProgress.user_id == user.id, LearningProgress.status == "completed"
        )
    ) or 0
    tracked = db.scalar(
        select(func.count(VocabularyReview.id)).where(VocabularyReview.user_id == user.id)
    ) or 0
    mastered = db.scalar(
        select(func.count(VocabularyReview.id)).where(
            VocabularyReview.user_id == user.id, VocabularyReview.stability >= 21
        )
    ) or 0
    due_reviews = db.scalar(
        select(func.count(VocabularyReview.id)).where(
            VocabularyReview.user_id == user.id,
            VocabularyReview.due_at <= datetime.now(timezone.utc),
        )
    ) or 0
    attempts = list(
        db.scalars(
            select(ExamAttempt)
            .where(ExamAttempt.user_id == user.id, ExamAttempt.status == "submitted")
            .options(joinedload(ExamAttempt.exam))
        )
    )
    avg_exam = round(sum(a.score or 0 for a in attempts) / len(attempts), 1) if attempts else 0
    level = user.profile.current_level if user.profile else 0
    readiness = round(
        min(100, (avg_exam * 0.5 if attempts else 0) + (tracked * 0.6) + (lessons_completed * 1.2))
    )
    rank = (
        db.scalar(
            select(func.count(User.id)).where(
                User.xp > user.xp, User.role == "student", User.is_active.is_(True)
            )
        )
        or 0
    ) + 1
    achievements = _achievement_state(db, user)
    earned = [a for a in achievements if a["earned"]]
    exam_date = user.profile.exam_date if user.profile else None
    announcements = [
        {
            "id": row.id,
            "title": row.title,
            "body": row.body,
            "created_at": row.created_at,
        }
        for row in db.scalars(
            select(Announcement)
            .where(Announcement.is_active.is_(True))
            .order_by(Announcement.created_at.desc())
            .limit(4)
        )
    ]
    return {
        "user": UserOut.model_validate(user).model_dump(),
        "level_name": _level_name(level),
        "stats": {
            "xp": user.xp,
            "streak": user.streak_count,
            "lessons_completed": lessons_completed,
            "vocabulary_tracked": tracked,
            "vocabulary_mastered": mastered,
            "exams_taken": len(attempts),
            "average_exam_score": avg_exam,
            "leaderboard_rank": rank,
            "exam_readiness": readiness,
        },
        "daily_goal": {
            "target_minutes": user.daily_goal_minutes,
            "minutes_today": minutes_today,
            "percent": min(100, round(minutes_today * 100 / max(1, user.daily_goal_minutes))),
        },
        "weekly": weekly,
        "continue_learning": _continue_learning(db, user),
        "due_reviews": due_reviews,
        "achievements": achievements,
        "recent_achievements": sorted(earned, key=lambda item: item["earned_at"] or datetime.min, reverse=True)[:3],
        "exam_date": exam_date,
        "days_to_exam": (exam_date - today).days if exam_date else None,
        "announcements": announcements,
        "challenge": _challenge(db, user),
    }


@router.get("/leaderboard")
def leaderboard(
    limit: int = Query(default=20, ge=1, le=100),
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    users = list(
        db.scalars(
            select(User)
            .where(User.is_active.is_(True), User.role == "student")
            .order_by(User.xp.desc(), User.streak_count.desc())
            .limit(limit)
        )
    )
    rows = []
    for index, row in enumerate(users, start=1):
        rows.append(
            {
                "rank": index,
                "id": row.id,
                "name": row.full_name,
                "xp": row.xp,
                "streak": row.streak_count,
                "level": _level_name(row.profile.current_level if row.profile else 0),
                "avatar_color": row.avatar_color,
                "is_me": user is not None and row.id == user.id,
            }
        )
    if user is not None and not any(row["is_me"] for row in rows):
        rank = (
            db.scalar(
                select(func.count(User.id)).where(
                    User.xp > user.xp, User.role == "student", User.is_active.is_(True)
                )
            )
            or 0
        ) + 1
        rows.append(
            {
                "rank": rank,
                "id": user.id,
                "name": user.full_name,
                "xp": user.xp,
                "streak": user.streak_count,
                "level": _level_name(user.profile.current_level if user.profile else 0),
                "avatar_color": user.avatar_color,
                "is_me": True,
            }
        )
    return {"leaders": rows, "weekly_reset": "Monday 00:00 UTC"}


@router.get("/achievements")
def achievements(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _achievement_state(db, user)


@router.get("/challenges/daily")
def daily_challenge(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _challenge(db, user)


@router.get("/analytics")
def analytics(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    weekly = _weekly(db, user.id)
    total_minutes = sum(item["minutes"] for item in weekly)
    lessons = list(
        db.scalars(
            select(LearningProgress)
            .where(LearningProgress.user_id == user.id)
            .options(joinedload(LearningProgress.lesson).joinedload(Lesson.module).joinedload(Module.course))
        )
    )
    completed = [row for row in lessons if row.status == "completed"]
    by_type: dict[str, dict] = {}
    for row in completed:
        lesson = row.lesson
        if not lesson:
            continue
        key = lesson.lesson_type
        by_type.setdefault(key, {"type": key, "completed": 0, "minutes": 0})
        by_type[key]["completed"] += 1
        by_type[key]["minutes"] += lesson.duration_minutes
    attempts = list(
        db.scalars(
            select(ExamAttempt)
            .where(ExamAttempt.user_id == user.id, ExamAttempt.status == "submitted")
            .options(joinedload(ExamAttempt.exam))
        )
    )
    section_values: dict[str, list[float]] = {}
    for attempt in attempts:
        for section, data in (attempt.section_scores or {}).items():
            percent = data.get("percent", 0) if isinstance(data, dict) else data
            section_values.setdefault(section, []).append(float(percent or 0))
    due = db.scalar(
        select(func.count(VocabularyReview.id)).where(
            VocabularyReview.user_id == user.id,
            VocabularyReview.due_at <= datetime.now(timezone.utc),
        )
    ) or 0
    tracked = db.scalar(
        select(func.count(VocabularyReview.id)).where(VocabularyReview.user_id == user.id)
    ) or 0
    mastered = db.scalar(
        select(func.count(VocabularyReview.id)).where(
            VocabularyReview.user_id == user.id, VocabularyReview.stability >= 21
        )
    ) or 0
    return {
        "weekly": weekly,
        "total_minutes_week": total_minutes,
        "lessons_completed": len(completed),
        "lesson_types": list(by_type.values()),
        "exam_sections": [
            {"section": section, "score": round(sum(values) / len(values), 1)}
            for section, values in section_values.items()
        ],
        "exam_timeline": [
            {
                "id": attempt.id,
                "title": attempt.exam.title if attempt.exam else "Exam",
                "score": attempt.score,
                "date": attempt.submitted_at,
            }
            for attempt in sorted(attempts, key=lambda row: row.submitted_at or row.started_at)
        ],
        "vocabulary": {
            "tracked": tracked,
            "mastered": mastered,
            "due": due,
            "retention": round(mastered * 100 / tracked) if tracked else 0,
        },
    }


@router.get("/announcements")
def announcements(db: Session = Depends(get_db)):
    return list(
        db.scalars(
            select(Announcement)
            .where(Announcement.is_active.is_(True))
            .order_by(Announcement.created_at.desc())
        )
    )

@router.post("/learning-path/generate")
def generate_learning_path(
    payload: dict,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    """Build a deterministic, transparent study plan from the current curriculum.

    This is the non-AI baseline used by the UI; an LLM may later refine wording,
    but scheduling remains inspectable and grounded in real lesson counts.
    """
    profile = user.profile if user is not None else None
    current_level = max(0, min(9, int(payload.get("current_level", profile.current_level if profile else 0))))
    target_level = max(current_level, min(9, int(payload.get("target_level", profile.target_level if profile else 3))))
    minutes_per_day = max(10, min(240, int(payload.get("minutes_per_day", 25))))
    weeks = max(1, min(104, int(payload.get("weeks", 12))))
    focus = [value for value in payload.get("focus", []) if isinstance(value, str)][:6]

    levels = list(db.scalars(select(ProficiencyLevel).order_by(ProficiencyLevel.level_number)))
    selected_levels = [level for level in levels if current_level <= level.level_number <= target_level]
    courses = []
    total_lessons = 0
    for level in selected_levels:
        level_courses = list(
            db.scalars(
                select(Course)
                .where(Course.level_id == level.id, Course.is_published.is_(True))
                .order_by(Course.sort_order)
            )
        )
        for course in level_courses:
            total_lessons += course.lesson_count
            courses.append(
                {
                    "id": course.id,
                    "slug": course.slug,
                    "title": course.title,
                    "level": level.level_number,
                    "lessons": course.lesson_count,
                    "hours": course.duration_hours,
                }
            )
    weekly_minutes = minutes_per_day * 7
    total_capacity = weekly_minutes * weeks
    lessons_per_week = max(1, round(total_lessons / weeks))
    required_minutes = sum(course["hours"] * 60 for course in courses)
    feasible = total_capacity >= required_minutes * 0.55
    milestones = []
    for index, level in enumerate(selected_levels):
        week = max(1, round((index / max(1, len(selected_levels))) * weeks))
        milestones.append(
            {
                "week": week,
                "title": f"Complete {level.name} checkpoint",
                "level": level.level_number,
                "target": f"{level.vocabulary_target:,} words · {level.character_target:,} characters",
            }
        )
    milestones.append(
        {
            "week": weeks,
            "title": f"Sit a full {('HSK ' + str(target_level)) if target_level else 'Foundations'} mock examination",
            "level": target_level,
            "target": "Pass score and review every explanation",
        }
    )
    focus_default = ["listening", "speaking", "vocabulary"]
    return {
        "current_level": current_level,
        "target_level": target_level,
        "weeks": weeks,
        "minutes_per_day": minutes_per_day,
        "focus": focus or focus_default,
        "courses": courses,
        "total_lessons": total_lessons,
        "lessons_per_week": lessons_per_week,
        "estimated_hours": round(required_minutes / 60, 1),
        "capacity_hours": round(total_capacity / 60, 1),
        "feasible": feasible,
        "recommendation": (
            "This pace is realistic if you protect three focused sessions and one review day each week."
            if feasible
            else "This target is ambitious at the current pace. Add 10–15 minutes per day or extend the timeline by a few weeks."
        ),
        "weekly_rhythm": [
            {"day": "Monday", "activity": "New lesson + 10 review cards", "minutes": minutes_per_day},
            {"day": "Tuesday", "activity": "Listening or reading practice", "minutes": minutes_per_day},
            {"day": "Wednesday", "activity": "New lesson + writing task", "minutes": minutes_per_day},
            {"day": "Thursday", "activity": "Speaking or AI tutor session", "minutes": minutes_per_day},
            {"day": "Friday", "activity": "New lesson + grammar drill", "minutes": minutes_per_day},
            {"day": "Saturday", "activity": "Timed section practice", "minutes": max(20, minutes_per_day)},
            {"day": "Sunday", "activity": "Review, consolidate, and plan", "minutes": max(10, minutes_per_day // 2)},
        ],
        "milestones": milestones,
        "disclaimer": "A transparent curriculum-based plan. It does not replace a teacher's placement judgement.",
    }
