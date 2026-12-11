from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload, selectinload

from ..database import get_db
from ..deps import require_admin, require_staff
from ..models import (
    Announcement,
    Course,
    ExamAttempt,
    Examination,
    Exercise,
    GrammarPoint,
    LearningProgress,
    Lesson,
    Module,
    Question,
    SpeakingSubmission,
    StudentProfile,
    StudyEvent,
    User,
    Vocabulary,
    VocabularyReview,
    WritingSubmission,
)
from ..schemas import (
    AnnouncementCreate,
    CourseCreate,
    CourseUpdate,
    ExamCreate,
    GrammarCreate,
    LessonCreate,
    LessonUpdate,
    ModuleCreate,
    QuestionCreate,
    UserAdminUpdate,
    VocabularyCreate,
)
from .utils import course_lesson_ids

router = APIRouter(tags=["admin & teacher"])


@router.get("/admin/stats")
def admin_stats(user: User = Depends(require_admin), db: Session = Depends(get_db)):
    since = datetime.now(timezone.utc) - timedelta(days=7)
    users = db.scalar(select(func.count(User.id))) or 0
    students = db.scalar(select(func.count(User.id)).where(User.role == "student")) or 0
    courses = db.scalar(select(func.count(Course.id))) or 0
    lessons = db.scalar(select(func.count(Lesson.id))) or 0
    vocab = db.scalar(select(func.count(Vocabulary.id))) or 0
    exams = db.scalar(select(func.count(Examination.id))) or 0
    attempts = db.scalar(select(func.count(ExamAttempt.id))) or 0
    active = db.scalar(
        select(func.count(func.distinct(StudyEvent.user_id))).where(StudyEvent.created_at >= since)
    ) or 0
    writing = db.scalar(select(func.count(WritingSubmission.id))) or 0
    speaking = db.scalar(select(func.count(SpeakingSubmission.id))) or 0
    avg_exam = db.scalar(
        select(func.avg(ExamAttempt.score)).where(ExamAttempt.status == "submitted")
    )
    return {
        "users": users,
        "students": students,
        "courses": courses,
        "lessons": lessons,
        "vocabulary": vocab,
        "exams": exams,
        "attempts": attempts,
        "active_learners_7d": active,
        "writing_submissions": writing,
        "speaking_submissions": speaking,
        "average_exam_score": round(float(avg_exam or 0), 1),
    }


@router.get("/admin/users")
def admin_users(
    search: str | None = None,
    role: str | None = None,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    query = select(User).options(joinedload(User.profile)).order_by(User.created_at.desc())
    if search:
        needle = f"%{search.strip()}%"
        query = query.where(User.full_name.ilike(needle) | User.email.ilike(needle))
    if role and role != "all":
        query = query.where(User.role == role)
    rows = []
    for row in db.scalars(query):
        completed = db.scalar(
            select(func.count(LearningProgress.id)).where(
                LearningProgress.user_id == row.id, LearningProgress.status == "completed"
            )
        ) or 0
        rows.append(
            {
                "id": row.id,
                "email": row.email,
                "full_name": row.full_name,
                "role": row.role,
                "is_active": row.is_active,
                "xp": row.xp,
                "streak": row.streak_count,
                "level": row.profile.current_level if row.profile else 0,
                "completed_lessons": completed,
                "created_at": row.created_at,
            }
        )
    return rows


@router.patch("/admin/users/{user_id}")
def admin_update_user(
    user_id: int,
    payload: UserAdminUpdate,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    target = db.get(User, user_id)
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    data = payload.model_dump(exclude_unset=True)
    if user_id == user.id and data.get("role") and data["role"] != "admin":
        raise HTTPException(status_code=400, detail="You cannot remove your own admin role")
    if user_id == user.id and data.get("is_active") is False:
        raise HTTPException(status_code=400, detail="You cannot disable your own account")
    for key, value in data.items():
        setattr(target, key, value)
    db.commit()
    return {"updated": True}


def _apply(obj, payload, allowed: set[str]) -> None:
    data = payload.model_dump(exclude_unset=True) if hasattr(payload, "model_dump") else payload
    for key, value in data.items():
        if key in allowed:
            setattr(obj, key, value)


def _refresh_lesson_count(db: Session, course_id: int) -> None:
    course = db.get(Course, course_id)
    if not course:
        return
    course.lesson_count = db.scalar(
        select(func.count(Lesson.id))
        .join(Module, Lesson.module_id == Module.id)
        .where(Module.course_id == course_id)
    ) or 0


@router.get("/admin/courses")
def admin_courses(user: User = Depends(require_admin), db: Session = Depends(get_db)):
    courses = list(
        db.scalars(select(Course).options(joinedload(Course.level)).order_by(Course.sort_order))
    )
    return [
        {
            "id": course.id,
            "slug": course.slug,
            "title": course.title,
            "subtitle": course.subtitle,
            "course_type": course.course_type,
            "level_id": course.level_id,
            "level_name": course.level.name if course.level else None,
            "lesson_count": course.lesson_count,
            "is_published": course.is_published,
            "duration_hours": course.duration_hours,
        }
        for course in courses
    ]


@router.post("/admin/courses", status_code=201)
def admin_create_course(
    payload: CourseCreate, user: User = Depends(require_admin), db: Session = Depends(get_db)
):
    if db.scalar(select(Course).where(Course.slug == payload.slug)):
        raise HTTPException(status_code=409, detail="Course slug already exists")
    course = Course(**payload.model_dump())
    db.add(course)
    db.commit()
    db.refresh(course)
    return {"id": course.id, "slug": course.slug}


@router.patch("/admin/courses/{course_id}")
def admin_update_course(
    course_id: int,
    payload: CourseUpdate,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    course = db.get(Course, course_id)
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")
    _apply(
        course,
        payload,
        {
            "title",
            "subtitle",
            "description",
            "course_type",
            "level_id",
            "icon",
            "accent",
            "duration_hours",
            "tags",
            "is_published",
            "sort_order",
        },
    )
    db.commit()
    return {"updated": True}


@router.delete("/admin/courses/{course_id}", status_code=204)
def admin_delete_course(
    course_id: int, user: User = Depends(require_admin), db: Session = Depends(get_db)
):
    course = db.get(Course, course_id)
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")
    db.delete(course)
    db.commit()
    return None


@router.post("/admin/modules", status_code=201)
def admin_create_module(
    payload: ModuleCreate, user: User = Depends(require_admin), db: Session = Depends(get_db)
):
    if not db.get(Course, payload.course_id):
        raise HTTPException(status_code=404, detail="Course not found")
    module = Module(**payload.model_dump())
    db.add(module)
    db.commit()
    db.refresh(module)
    return {"id": module.id}


@router.delete("/admin/modules/{module_id}", status_code=204)
def admin_delete_module(
    module_id: int, user: User = Depends(require_admin), db: Session = Depends(get_db)
):
    module = db.get(Module, module_id)
    if not module:
        raise HTTPException(status_code=404, detail="Module not found")
    course_id = module.course_id
    db.delete(module)
    db.commit()
    _refresh_lesson_count(db, course_id)
    db.commit()
    return None


@router.get("/admin/lessons")
def admin_lessons(
    course_id: int | None = None,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    query = select(Lesson).options(joinedload(Lesson.module))
    if course_id is not None:
        query = query.join(Module).where(Module.course_id == course_id)
    lessons = list(db.scalars(query.order_by(Lesson.module_id, Lesson.sort_order)))
    return [
        {
            "id": lesson.id,
            "title": lesson.title,
            "title_zh": lesson.title_zh,
            "module_id": lesson.module_id,
            "module_title": lesson.module.title if lesson.module else "",
            "lesson_type": lesson.lesson_type,
            "duration_minutes": lesson.duration_minutes,
            "is_published": lesson.is_published,
            "sort_order": lesson.sort_order,
            "content": lesson.content,
        }
        for lesson in lessons
    ]


@router.post("/admin/lessons", status_code=201)
def admin_create_lesson(
    payload: LessonCreate, user: User = Depends(require_admin), db: Session = Depends(get_db)
):
    module = db.get(Module, payload.module_id)
    if not module:
        raise HTTPException(status_code=404, detail="Module not found")
    lesson = Lesson(**payload.model_dump())
    db.add(lesson)
    db.commit()
    db.refresh(lesson)
    _refresh_lesson_count(db, module.course_id)
    db.commit()
    return {"id": lesson.id}


@router.patch("/admin/lessons/{lesson_id}")
def admin_update_lesson(
    lesson_id: int,
    payload: LessonUpdate,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    lesson = db.get(Lesson, lesson_id)
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")
    _apply(
        lesson,
        payload,
        {
            "title",
            "title_zh",
            "lesson_type",
            "summary",
            "content",
            "duration_minutes",
            "xp_reward",
            "sort_order",
            "is_published",
            "prerequisite_ids",
        },
    )
    db.commit()
    return {"updated": True}


@router.delete("/admin/lessons/{lesson_id}", status_code=204)
def admin_delete_lesson(
    lesson_id: int, user: User = Depends(require_admin), db: Session = Depends(get_db)
):
    lesson = db.get(Lesson, lesson_id)
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")
    module = db.get(Module, lesson.module_id)
    course_id = module.course_id if module else None
    db.delete(lesson)
    db.commit()
    if course_id:
        _refresh_lesson_count(db, course_id)
        db.commit()
    return None


@router.get("/admin/exercises")
def admin_exercises(
    lesson_id: int | None = None,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    query = select(Exercise)
    if lesson_id is not None:
        query = query.where(Exercise.lesson_id == lesson_id)
    return list(db.scalars(query.order_by(Exercise.lesson_id, Exercise.sort_order)))


@router.post("/admin/exercises", status_code=201)
def admin_create_exercise(
    payload: dict, user: User = Depends(require_admin), db: Session = Depends(get_db)
):
    lesson_id = payload.get("lesson_id")
    if lesson_id and not db.get(Lesson, int(lesson_id)):
        raise HTTPException(status_code=404, detail="Lesson not found")
    exercise = Exercise(
        lesson_id=int(lesson_id) if lesson_id else None,
        exercise_type=str(payload.get("exercise_type") or "multiple_choice"),
        prompt=str(payload.get("prompt") or ""),
        instructions=str(payload.get("instructions") or ""),
        payload=payload.get("payload") or {},
        answer=payload.get("answer") or {},
        explanation=str(payload.get("explanation") or ""),
        difficulty=int(payload.get("difficulty") or 1),
        xp_reward=int(payload.get("xp_reward") or 10),
        sort_order=int(payload.get("sort_order") or 0),
    )
    db.add(exercise)
    db.commit()
    db.refresh(exercise)
    return {"id": exercise.id}


@router.patch("/admin/exercises/{exercise_id}")
def admin_update_exercise(
    exercise_id: int,
    payload: dict,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    exercise = db.get(Exercise, exercise_id)
    if not exercise:
        raise HTTPException(status_code=404, detail="Exercise not found")
    _apply(
        exercise,
        payload,
        {
            "exercise_type",
            "prompt",
            "instructions",
            "payload",
            "answer",
            "explanation",
            "difficulty",
            "xp_reward",
            "sort_order",
        },
    )
    db.commit()
    return {"updated": True}


@router.delete("/admin/exercises/{exercise_id}", status_code=204)
def admin_delete_exercise(
    exercise_id: int, user: User = Depends(require_admin), db: Session = Depends(get_db)
):
    exercise = db.get(Exercise, exercise_id)
    if not exercise:
        raise HTTPException(status_code=404, detail="Exercise not found")
    db.delete(exercise)
    db.commit()
    return None


@router.get("/admin/vocabulary")
def admin_vocabulary(
    search: str | None = None,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    query = select(Vocabulary).order_by(Vocabulary.hsk_level, Vocabulary.frequency_rank)
    if search:
        needle = f"%{search.strip()}%"
        query = query.where(
            Vocabulary.simplified.ilike(needle)
            | Vocabulary.pinyin.ilike(needle)
            | Vocabulary.traditional.ilike(needle)
        )
    return list(db.scalars(query.limit(300)))


@router.post("/admin/vocabulary", status_code=201)
def admin_create_vocabulary(
    payload: VocabularyCreate,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    vocab = Vocabulary(**payload.model_dump())
    db.add(vocab)
    db.commit()
    db.refresh(vocab)
    return {"id": vocab.id}


@router.patch("/admin/vocabulary/{vocab_id}")
def admin_update_vocabulary(
    vocab_id: int,
    payload: dict,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    vocab = db.get(Vocabulary, vocab_id)
    if not vocab:
        raise HTTPException(status_code=404, detail="Vocabulary entry not found")
    _apply(
        vocab,
        payload,
        {
            "simplified",
            "traditional",
            "pinyin",
            "meanings",
            "hsk_level",
            "category",
            "part_of_speech",
            "measure_word",
            "synonyms",
            "antonyms",
            "collocations",
            "examples",
            "audio_url",
            "frequency_rank",
        },
    )
    db.commit()
    return {"updated": True}


@router.delete("/admin/vocabulary/{vocab_id}", status_code=204)
def admin_delete_vocabulary(
    vocab_id: int, user: User = Depends(require_admin), db: Session = Depends(get_db)
):
    vocab = db.get(Vocabulary, vocab_id)
    if not vocab:
        raise HTTPException(status_code=404, detail="Vocabulary entry not found")
    db.delete(vocab)
    db.commit()
    return None


@router.get("/admin/grammar")
def admin_grammar(user: User = Depends(require_admin), db: Session = Depends(get_db)):
    return list(db.scalars(select(GrammarPoint).order_by(GrammarPoint.level, GrammarPoint.sort_order)))


@router.post("/admin/grammar", status_code=201)
def admin_create_grammar(
    payload: GrammarCreate,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    point = GrammarPoint(**payload.model_dump())
    db.add(point)
    db.commit()
    db.refresh(point)
    return {"id": point.id}


@router.patch("/admin/grammar/{grammar_id}")
def admin_update_grammar(
    grammar_id: int,
    payload: dict,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    point = db.get(GrammarPoint, grammar_id)
    if not point:
        raise HTTPException(status_code=404, detail="Grammar point not found")
    _apply(
        point,
        payload,
        {
            "title",
            "title_zh",
            "level",
            "structure",
            "explanation",
            "when_to_use",
            "when_not_to_use",
            "examples",
            "common_mistakes",
            "comparison",
            "sort_order",
        },
    )
    db.commit()
    return {"updated": True}


@router.delete("/admin/grammar/{grammar_id}", status_code=204)
def admin_delete_grammar(
    grammar_id: int, user: User = Depends(require_admin), db: Session = Depends(get_db)
):
    point = db.get(GrammarPoint, grammar_id)
    if not point:
        raise HTTPException(status_code=404, detail="Grammar point not found")
    db.delete(point)
    db.commit()
    return None


@router.get("/admin/exams")
def admin_exams(user: User = Depends(require_admin), db: Session = Depends(get_db)):
    exams = list(db.scalars(select(Examination).options(selectinload(Examination.questions))))
    return [
        {
            "id": exam.id,
            "slug": exam.slug,
            "title": exam.title,
            "exam_type": exam.exam_type,
            "framework": exam.framework,
            "level": exam.level,
            "duration_minutes": exam.duration_minutes,
            "total_points": exam.total_points,
            "pass_score": exam.pass_score,
            "is_published": exam.is_published,
            "question_count": len(exam.questions),
        }
        for exam in exams
    ]


@router.post("/admin/exams", status_code=201)
def admin_create_exam(
    payload: ExamCreate, user: User = Depends(require_admin), db: Session = Depends(get_db)
):
    if db.scalar(select(Examination).where(Examination.slug == payload.slug)):
        raise HTTPException(status_code=409, detail="Exam slug already exists")
    exam = Examination(**payload.model_dump())
    db.add(exam)
    db.commit()
    db.refresh(exam)
    return {"id": exam.id}


@router.patch("/admin/exams/{exam_id}")
def admin_update_exam(
    exam_id: int,
    payload: dict,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    exam = db.get(Examination, exam_id)
    if not exam:
        raise HTTPException(status_code=404, detail="Examination not found")
    _apply(
        exam,
        payload,
        {
            "title",
            "exam_type",
            "framework",
            "level",
            "description",
            "duration_minutes",
            "total_points",
            "pass_score",
            "sections",
            "is_published",
        },
    )
    db.commit()
    return {"updated": True}


@router.delete("/admin/exams/{exam_id}", status_code=204)
def admin_delete_exam(
    exam_id: int, user: User = Depends(require_admin), db: Session = Depends(get_db)
):
    exam = db.get(Examination, exam_id)
    if not exam:
        raise HTTPException(status_code=404, detail="Examination not found")
    db.delete(exam)
    db.commit()
    return None


@router.get("/admin/exams/{exam_id}/questions")
def admin_questions(
    exam_id: int, user: User = Depends(require_admin), db: Session = Depends(get_db)
):
    if not db.get(Examination, exam_id):
        raise HTTPException(status_code=404, detail="Examination not found")
    return list(
        db.scalars(
            select(Question).where(Question.exam_id == exam_id).order_by(Question.sort_order)
        )
    )


@router.post("/admin/exams/{exam_id}/questions", status_code=201)
def admin_create_question(
    exam_id: int,
    payload: QuestionCreate,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if not db.get(Examination, exam_id):
        raise HTTPException(status_code=404, detail="Examination not found")
    question = Question(exam_id=exam_id, **payload.model_dump())
    db.add(question)
    db.commit()
    db.refresh(question)
    return {"id": question.id}


@router.patch("/admin/questions/{question_id}")
def admin_update_question(
    question_id: int,
    payload: dict,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    question = db.get(Question, question_id)
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")
    _apply(
        question,
        payload,
        {
            "section",
            "question_type",
            "prompt",
            "payload",
            "answer",
            "explanation",
            "points",
            "sort_order",
        },
    )
    db.commit()
    return {"updated": True}


@router.delete("/admin/questions/{question_id}", status_code=204)
def admin_delete_question(
    question_id: int, user: User = Depends(require_admin), db: Session = Depends(get_db)
):
    question = db.get(Question, question_id)
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")
    db.delete(question)
    db.commit()
    return None


@router.get("/admin/announcements")
def admin_announcements(user: User = Depends(require_admin), db: Session = Depends(get_db)):
    return list(db.scalars(select(Announcement).order_by(Announcement.created_at.desc())))


@router.post("/admin/announcements", status_code=201)
def admin_create_announcement(
    payload: AnnouncementCreate,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    announcement = Announcement(**payload.model_dump())
    db.add(announcement)
    db.commit()
    db.refresh(announcement)
    return {"id": announcement.id}


@router.patch("/admin/announcements/{announcement_id}")
def admin_update_announcement(
    announcement_id: int,
    payload: dict,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    announcement = db.get(Announcement, announcement_id)
    if not announcement:
        raise HTTPException(status_code=404, detail="Announcement not found")
    _apply(announcement, payload, {"title", "body", "audience", "is_active"})
    db.commit()
    return {"updated": True}


@router.delete("/admin/announcements/{announcement_id}", status_code=204)
def admin_delete_announcement(
    announcement_id: int, user: User = Depends(require_admin), db: Session = Depends(get_db)
):
    announcement = db.get(Announcement, announcement_id)
    if not announcement:
        raise HTTPException(status_code=404, detail="Announcement not found")
    db.delete(announcement)
    db.commit()
    return None


# --- Teacher workspace -------------------------------------------------------
@router.get("/teacher/overview")
def teacher_overview(user: User = Depends(require_staff), db: Session = Depends(get_db)):
    since = datetime.now(timezone.utc) - timedelta(days=7)
    students = list(db.scalars(select(User).where(User.role == "student")))
    active = len(
        {
            event.user_id
            for event in db.scalars(select(StudyEvent).where(StudyEvent.created_at >= since))
        }
    )
    writing = list(
        db.scalars(
            select(WritingSubmission).order_by(WritingSubmission.created_at.desc()).limit(10)
        )
    )
    speaking = list(
        db.scalars(
            select(SpeakingSubmission).order_by(SpeakingSubmission.created_at.desc()).limit(10)
        )
    )
    return {
        "students": len(students),
        "active_students_7d": active,
        "writing_to_review": sum(1 for row in writing if row.status != "reviewed"),
        "speaking_submissions": len(speaking),
        "recent_writing": [
            {
                "id": row.id,
                "student": next((s.full_name for s in students if s.id == row.user_id), "Student"),
                "prompt": row.prompt,
                "score": row.score,
                "status": row.status,
                "created_at": row.created_at,
            }
            for row in writing
        ],
        "recent_speaking": [
            {
                "id": row.id,
                "student": next((s.full_name for s in students if s.id == row.user_id), "Student"),
                "prompt": row.prompt,
                "score": row.score,
                "created_at": row.created_at,
            }
            for row in speaking
        ],
    }


@router.get("/teacher/students")
def teacher_students(user: User = Depends(require_staff), db: Session = Depends(get_db)):
    students = list(
        db.scalars(
            select(User).where(User.role == "student").options(joinedload(User.profile))
        )
    )
    rows = []
    for student in students:
        completed = db.scalar(
            select(func.count(LearningProgress.id)).where(
                LearningProgress.user_id == student.id,
                LearningProgress.status == "completed",
            )
        ) or 0
        attempts = list(
            db.scalars(
                select(ExamAttempt).where(
                    ExamAttempt.user_id == student.id, ExamAttempt.status == "submitted"
                )
            )
        )
        due = db.scalar(
            select(func.count(VocabularyReview.id)).where(
                VocabularyReview.user_id == student.id,
                VocabularyReview.due_at <= datetime.now(timezone.utc),
            )
        ) or 0
        rows.append(
            {
                "id": student.id,
                "name": student.full_name,
                "email": student.email,
                "level": student.profile.current_level if student.profile else 0,
                "xp": student.xp,
                "streak": student.streak_count,
                "completed_lessons": completed,
                "due_reviews": due,
                "average_exam": round(
                    sum(a.score or 0 for a in attempts) / len(attempts), 1
                )
                if attempts
                else 0,
            }
        )
    return rows


@router.get("/teacher/submissions")
def teacher_submissions(
    kind: str = "writing",
    user: User = Depends(require_staff),
    db: Session = Depends(get_db),
):
    if kind == "speaking":
        rows = list(
            db.scalars(select(SpeakingSubmission).order_by(SpeakingSubmission.created_at.desc()))
        )
        return [
            {
                "id": row.id,
                "user_id": row.user_id,
                "prompt": row.prompt,
                "transcript": row.transcript,
                "score": row.score,
                "feedback": row.feedback,
                "created_at": row.created_at,
            }
            for row in rows
        ]
    rows = list(
        db.scalars(select(WritingSubmission).order_by(WritingSubmission.created_at.desc()))
    )
    return [
        {
            "id": row.id,
            "user_id": row.user_id,
            "prompt": row.prompt,
            "content": row.content,
            "score": row.score,
            "feedback": row.feedback,
            "status": row.status,
            "created_at": row.created_at,
        }
        for row in rows
    ]


@router.patch("/teacher/writing/{submission_id}")
def review_writing(
    submission_id: int,
    payload: dict,
    user: User = Depends(require_staff),
    db: Session = Depends(get_db),
):
    submission = db.get(WritingSubmission, submission_id)
    if not submission:
        raise HTTPException(status_code=404, detail="Submission not found")
    if "score" in payload:
        submission.score = max(0, min(100, float(payload["score"])))
    if "feedback" in payload:
        feedback = payload["feedback"]
        submission.feedback = feedback if isinstance(feedback, dict) else {"summary": str(feedback)}
    submission.status = "reviewed"
    submission.reviewed_by = user.id
    db.commit()
    return {"reviewed": True, "score": submission.score}