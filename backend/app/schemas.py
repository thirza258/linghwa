from __future__ import annotations

from datetime import date, datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ---------- Auth & users ----------
class RegisterIn(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=1, max_length=120)
    native_language: str = "en"
    target_level: int = Field(default=3, ge=0, le=9)
    target_script: Literal["simplified", "traditional"] = "simplified"


class LoginIn(BaseModel):
    email: str
    password: str


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class StudentProfileOut(ORMModel):
    id: int
    current_level: int
    target_level: int
    native_language: str
    target_script: str
    exam_date: date | None
    weekly_minutes: int
    bio: str
    preferences: dict[str, Any]


class UserOut(ORMModel):
    id: int
    email: str
    full_name: str
    role: str
    avatar_color: str
    xp: int
    streak_count: int
    daily_goal_minutes: int
    created_at: datetime
    profile: StudentProfileOut | None = None


class ProfileUpdate(BaseModel):
    full_name: str | None = None
    current_level: int | None = Field(default=None, ge=0, le=9)
    target_level: int | None = Field(default=None, ge=0, le=9)
    native_language: str | None = None
    target_script: Literal["simplified", "traditional"] | None = None
    exam_date: date | None = None
    weekly_minutes: int | None = Field(default=None, ge=0, le=3000)
    bio: str | None = None
    daily_goal_minutes: int | None = Field(default=None, ge=5, le=240)


# ---------- Curriculum ----------
class LevelOut(ORMModel):
    id: int
    code: str
    name: str
    level_number: int
    description: str
    vocabulary_target: int
    character_target: int
    accent: str


class LessonSummary(ORMModel):
    id: int
    slug: str
    title: str
    title_zh: str
    lesson_type: str
    summary: str
    duration_minutes: int
    xp_reward: int
    sort_order: int
    is_published: bool
    status: str = "not_started"
    progress_percent: int = 0


class ExerciseOut(ORMModel):
    id: int
    exercise_type: str
    prompt: str
    instructions: str
    payload: dict[str, Any]
    explanation: str
    difficulty: int
    xp_reward: int
    sort_order: int


class LessonDetail(LessonSummary):
    content: dict[str, Any]
    prerequisite_ids: list[int]
    exercises: list[ExerciseOut] = []


class ModuleOut(ORMModel):
    id: int
    title: str
    description: str
    sort_order: int
    is_assessment: bool
    lessons: list[LessonSummary] = []


class CourseSummary(ORMModel):
    id: int
    slug: str
    title: str
    subtitle: str
    description: str
    course_type: str
    icon: str
    accent: str
    duration_hours: float
    lesson_count: int
    tags: list[str]
    level: LevelOut | None = None
    enrolled: bool = False
    progress_percent: int = 0


class CourseDetail(CourseSummary):
    modules: list[ModuleOut] = []


# ---------- Reference content ----------
class VocabularyOut(ORMModel):
    id: int
    simplified: str
    traditional: str
    pinyin: str
    meanings: dict[str, Any]
    hsk_level: int
    category: str
    part_of_speech: str
    measure_word: str
    synonyms: list[str]
    antonyms: list[str]
    collocations: list[str]
    examples: list[dict[str, str]]
    audio_url: str
    frequency_rank: int
    review_state: str | None = None
    due_at: datetime | None = None


class CharacterOut(ORMModel):
    id: int
    character: str
    traditional: str
    pinyin: str
    meaning_en: str
    meaning_id: str
    radical: str
    stroke_count: int
    decomposition: str
    etymology: str
    hsk_level: int
    examples: list[dict[str, str]]
    similar: list[str]


class GrammarOut(ORMModel):
    id: int
    title: str
    title_zh: str
    level: int
    structure: str
    explanation: str
    when_to_use: str
    when_not_to_use: str
    examples: list[dict[str, str]]
    common_mistakes: list[dict[str, str]]
    comparison: str


class ReadingPassageOut(ORMModel):
    id: int
    title: str
    title_zh: str
    level: int
    category: str
    content_zh: str
    content_pinyin: str
    translation: str
    questions: list[dict[str, Any]]


class WritingPromptOut(ORMModel):
    id: int
    level: int
    title: str
    prompt: str
    guidance: str
    min_words: int
    exam_type: str


# ---------- Practice ----------
class ExerciseSubmitIn(BaseModel):
    response: dict[str, Any]
    time_spent_seconds: int = Field(default=0, ge=0)


class ExerciseResult(BaseModel):
    correct: bool
    score: float
    explanation: str
    correct_answer: dict[str, Any]
    xp_earned: int


class LessonProgressIn(BaseModel):
    progress_percent: int = Field(default=100, ge=0, le=100)
    time_spent_seconds: int = Field(default=0, ge=0)


class ReviewSubmitIn(BaseModel):
    vocabulary_id: int
    rating: int = Field(ge=1, le=4)  # 1 again, 2 hard, 3 good, 4 easy
    response_ms: int = Field(default=0, ge=0)


class WritingFeedbackIn(BaseModel):
    prompt: str
    content: str
    level: int = Field(default=3, ge=0, le=9)


class PronunciationScoreIn(BaseModel):
    target_text: str
    transcript: str
    target_pinyin: str = ""
    duration_seconds: float = 0


class SpeakingSubmissionIn(BaseModel):
    prompt: str
    target_text: str
    transcript: str
    score: float = 0
    feedback: dict[str, Any] = Field(default_factory=dict)


# ---------- Examinations ----------
class QuestionPublic(ORMModel):
    id: int
    section: str
    question_type: str
    prompt: str
    payload: dict[str, Any]
    points: int
    sort_order: int


class ExamSummary(ORMModel):
    id: int
    slug: str
    title: str
    exam_type: str
    framework: str
    level: int
    description: str
    duration_minutes: int
    total_points: int
    pass_score: int
    sections: list[dict[str, Any]]
    question_count: int = 0


class ExamDetail(ExamSummary):
    questions: list[QuestionPublic] = []


class AnswerIn(BaseModel):
    question_id: int
    response: dict[str, Any]
    flagged: bool = False
    time_spent_seconds: int = Field(default=0, ge=0)


class SubmitExamIn(BaseModel):
    answers: list[AnswerIn] | None = None


class AnswerResult(BaseModel):
    question_id: int
    response: dict[str, Any]
    is_correct: bool | None
    points_awarded: float
    flagged: bool
    correct_answer: dict[str, Any] | None = None
    explanation: str | None = None


class AttemptOut(BaseModel):
    id: int
    exam_id: int
    status: str
    started_at: datetime
    submitted_at: datetime | None
    score: float | None
    section_scores: dict[str, Any]
    time_spent_seconds: int
    total_points: int | None = None
    pass_score: int | None = None
    exam_title: str | None = None
    answers: list[AnswerResult] = []


# ---------- AI ----------
class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    conversation_id: int | None = None
    level: int = Field(default=1, ge=0, le=9)
    mode: str = "conversation"
    history: list[dict[str, str]] = Field(default_factory=list, max_length=20)


class ChatMessage(BaseModel):
    role: str
    content: str
    feedback: dict[str, Any] | None = None


class ChatOut(BaseModel):
    conversation_id: int
    reply: str
    feedback: dict[str, Any]
    messages: list[ChatMessage]
    provider: str


# ---------- Admin ----------
class CourseCreate(BaseModel):
    slug: str
    title: str
    subtitle: str = ""
    description: str = ""
    course_type: str = "core"
    level_id: int | None = None
    curriculum_id: int | None = None
    icon: str = "book-open"
    accent: str = "#a33a34"
    duration_hours: float = 12
    tags: list[str] = Field(default_factory=list)
    is_published: bool = True
    sort_order: int = 0


class CourseUpdate(BaseModel):
    title: str | None = None
    subtitle: str | None = None
    description: str | None = None
    course_type: str | None = None
    level_id: int | None = None
    icon: str | None = None
    accent: str | None = None
    duration_hours: float | None = None
    tags: list[str] | None = None
    is_published: bool | None = None
    sort_order: int | None = None


class ModuleCreate(BaseModel):
    course_id: int
    title: str
    description: str = ""
    sort_order: int = 0
    is_assessment: bool = False


class LessonCreate(BaseModel):
    module_id: int
    slug: str
    title: str
    title_zh: str = ""
    lesson_type: str = "mixed"
    summary: str = ""
    content: dict[str, Any] = Field(default_factory=dict)
    duration_minutes: int = 15
    xp_reward: int = 20
    sort_order: int = 0
    is_published: bool = True
    prerequisite_ids: list[int] = Field(default_factory=list)


class LessonUpdate(BaseModel):
    title: str | None = None
    title_zh: str | None = None
    lesson_type: str | None = None
    summary: str | None = None
    content: dict[str, Any] | None = None
    duration_minutes: int | None = None
    xp_reward: int | None = None
    sort_order: int | None = None
    is_published: bool | None = None
    prerequisite_ids: list[int] | None = None


class VocabularyCreate(BaseModel):
    simplified: str
    traditional: str = ""
    pinyin: str
    meanings: dict[str, Any]
    hsk_level: int = 1
    category: str = "Everyday life"
    part_of_speech: str = "noun"
    measure_word: str = ""
    synonyms: list[str] = Field(default_factory=list)
    antonyms: list[str] = Field(default_factory=list)
    collocations: list[str] = Field(default_factory=list)
    examples: list[dict[str, str]] = Field(default_factory=list)
    audio_url: str = ""
    frequency_rank: int = 0


class GrammarCreate(BaseModel):
    title: str
    title_zh: str = ""
    level: int = 1
    structure: str
    explanation: str
    when_to_use: str = ""
    when_not_to_use: str = ""
    examples: list[dict[str, str]] = Field(default_factory=list)
    common_mistakes: list[dict[str, str]] = Field(default_factory=list)
    comparison: str = ""
    sort_order: int = 0


class ExamCreate(BaseModel):
    slug: str
    title: str
    exam_type: str = "HSK"
    framework: str = "HSK 3.0"
    level: int = 1
    description: str = ""
    duration_minutes: int = 40
    total_points: int = 100
    pass_score: int = 60
    sections: list[dict[str, Any]] = Field(default_factory=list)
    is_published: bool = True


class QuestionCreate(BaseModel):
    section: str = "Listening"
    question_type: str = "multiple_choice"
    prompt: str
    payload: dict[str, Any] = Field(default_factory=dict)
    answer: dict[str, Any] = Field(default_factory=dict)
    explanation: str = ""
    points: int = 5
    sort_order: int = 0


class AnnouncementCreate(BaseModel):
    title: str
    body: str
    audience: str = "all"
    is_active: bool = True


class UserAdminUpdate(BaseModel):
    role: Literal["student", "teacher", "admin"] | None = None
    is_active: bool | None = None


TokenOut.model_rebuild()