from __future__ import annotations

import json
import math
import random
import re
from datetime import date, datetime, timedelta, timezone
from difflib import SequenceMatcher
from typing import Any

import httpx
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .config import settings
from .models import (
    Achievement,
    ExamAttempt,
    LearningProgress,
    StudyEvent,
    User,
    UserAchievement,
    VocabularyReview,
)

DEFAULT_OPENROUTER_FREE_MODELS = (
    "openrouter/free",
    "google/gemma-4-31b-it:free",
    "google/gemma-4-26b-a4b-it:free",
    "nvidia/nemotron-3.5-lightning:free",
    "nvidia/nemotron-3.5-super-vl:free",
    "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
    "nvidia/nemotron-3-ultra-550b-a55b:free",
    "cohere/north-mini-code:free",
    "liquid/lfm-3-1.7b:free",
    "inclusionai/ling-3.2-flash:free",
    "dots-studio/dots-3-note-preview:free",
)


def _openrouter_model_candidates() -> list[str]:
    configured = [
        model.strip()
        for model in settings.openrouter_free_models.split(",")
        if model.strip()
    ] or list(DEFAULT_OPENROUTER_FREE_MODELS)
    configured = [
        model for model in configured
        if model == "openrouter/free" or model.endswith(":free")
    ]
    if not configured:
        configured = ["openrouter/free"]

    if not settings.openrouter_shuffle_free_models:
        return [settings.openrouter_model.strip() or "openrouter/free"]

    random.shuffle(configured)
    return configured[:max(1, settings.openrouter_max_model_attempts)]


def _clean_model_json(content: str) -> dict[str, Any]:
    cleaned = content.strip()
    if cleaned.startswith("```"):
        lines = cleaned.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        cleaned = "\n".join(lines).strip()
    parsed = json.loads(cleaned)
    if not isinstance(parsed, dict):
        raise ValueError("AI response must be a JSON object")
    return parsed


async def _request_model_json(
    messages: list[dict[str, str]], temperature: float
) -> tuple[dict[str, Any], str]:
    use_openrouter = bool(settings.openrouter_api_key.strip())
    if use_openrouter:
        api_key = settings.openrouter_api_key.strip()
        base_url = settings.openrouter_base_url
        models = _openrouter_model_candidates()
    else:
        api_key = settings.openai_api_key.strip()
        base_url = settings.openai_base_url
        models = [settings.openai_model]

    if not api_key:
        raise RuntimeError("No model provider API key is configured")

    headers = {"Authorization": f"Bearer {api_key}"}
    if use_openrouter:
        headers.update({
            "HTTP-Referer": "https://linghwa.nevatal.id",
            "X-Title": "Linghwa Mandarin Academy",
        })

    last_error: Exception | None = None
    async with httpx.AsyncClient(timeout=60) as client:
        for model in models:
            payload: dict[str, Any] = {
                "model": model,
                "messages": messages,
                "temperature": temperature,
                "response_format": {"type": "json_object"},
            }
            try:
                response = await client.post(
                    f"{base_url.rstrip('/')}/chat/completions",
                    headers=headers,
                    json=payload,
                )
                if response.status_code == 400 and "response_format" in response.text.lower():
                    payload.pop("response_format", None)
                    response = await client.post(
                        f"{base_url.rstrip('/')}/chat/completions",
                        headers=headers,
                        json=payload,
                    )
                response.raise_for_status()
                content = response.json()["choices"][0]["message"]["content"]
                if not isinstance(content, str):
                    raise ValueError("AI response content was not text")
                return _clean_model_json(content), model
            except Exception as exc:
                last_error = exc

    if last_error:
        raise last_error
    raise RuntimeError("No model candidates are configured")


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def today_utc() -> date:
    return utcnow().date()


def normalize_text(value: str) -> str:
    value = value.strip().lower()
    value = re.sub(r"[\s，。！？、,.!?;；:：\"'“”‘’]", "", value)
    return value


def grade_response(exercise_type: str, payload: dict[str, Any], answer: dict[str, Any], response: dict[str, Any]) -> tuple[bool, float]:
    def value(key: str = "value") -> str:
        return str(response.get(key, "")).strip()

    def answer_value(key: str = "value") -> str:
        return str(answer.get(key, "")).strip()

    if exercise_type in {"multiple_choice", "true_false", "tone_identification", "reading_comprehension", "listening"}:
        correct = value().lower() == answer_value().lower()
        return correct, 1.0 if correct else 0.0

    if exercise_type in {"fill_blank", "cloze"}:
        values = response.get("values") or [response.get("value", "")]
        expected = answer.get("values") or [answer.get("value", "")]
        if not isinstance(values, list):
            values = [values]
        if not isinstance(expected, list):
            expected = [expected]
        if len(expected) != len(values):
            return False, 0.0
        correct_count = sum(
            1 for got, want in zip(values, expected) if normalize_text(str(got)) == normalize_text(str(want))
        )
        return correct_count == len(expected), correct_count / max(1, len(expected))

    if exercise_type in {"word_order", "ordering"}:
        got = response.get("order") or []
        want = answer.get("order") or []
        if isinstance(got, str):
            got = got.split()
        if not isinstance(got, list):
            got = []
        correct = [normalize_text(str(item)) for item in got] == [normalize_text(str(item)) for item in want]
        return correct, 1.0 if correct else 0.0

    if exercise_type == "matching":
        got = response.get("pairs") or {}
        want = answer.get("pairs") or {}
        if not isinstance(got, dict) or not want:
            return False, 0.0
        hits = sum(1 for key, val in want.items() if normalize_text(str(got.get(key, ""))) == normalize_text(str(val)))
        return hits == len(want), hits / len(want)

    if exercise_type in {"dictation", "sentence_correction"}:
        got = normalize_text(str(response.get("text", response.get("value", ""))))
        accepted = answer.get("accepted") or [answer.get("text", answer.get("value", ""))]
        correct = any(got == normalize_text(str(item)) for item in accepted)
        return correct, 1.0 if correct else 0.0

    if exercise_type == "translation":
        got = normalize_text(str(response.get("text", "")))
        accepted = answer.get("accepted") or [answer.get("text", "")]
        if any(got == normalize_text(str(item)) for item in accepted):
            return True, 1.0
        best = max((SequenceMatcher(None, got, normalize_text(str(item))).ratio() for item in accepted), default=0)
        return best >= 0.9, best

    if exercise_type == "character_writing":
        if response.get("completed"):
            return True, 1.0
        got = str(response.get("character", "")).strip()
        return got == str(answer.get("character", payload.get("character", ""))).strip(), 1.0 if got else 0.0

    if exercise_type == "speaking":
        target = str(answer.get("text") or payload.get("target_text") or "")
        transcript = str(response.get("transcript", ""))
        score = text_similarity(target, transcript)
        return score >= 0.75, score

    # Unknown types are reviewed manually rather than silently passed.
    return False, 0.0


def text_similarity(target: str, transcript: str) -> float:
    a = normalize_text(target)
    b = normalize_text(transcript)
    if not a or not b:
        return 0.0
    return SequenceMatcher(None, a, b).ratio()


# --- Lightweight FSRS-inspired scheduler -------------------------------------
def schedule_review(review: VocabularyReview, rating: int) -> VocabularyReview:
    now = utcnow()
    rating = max(1, min(4, rating))
    elapsed_days = 0.0
    if review.last_reviewed_at:
        age = now - (
            review.last_reviewed_at.replace(tzinfo=timezone.utc)
            if review.last_reviewed_at.tzinfo is None
            else review.last_reviewed_at
        )
        elapsed_days = max(0.0, age.total_seconds() / 86400)

    if review.state == "new" or review.stability <= 0:
        initial = {1: 0.35, 2: 1.1, 3: 2.8, 4: 6.5}
        review.stability = initial[rating]
        review.difficulty = 5.2 - (rating - 3) * 0.65
        review.state = "learning" if rating < 3 else "review"
    else:
        retrievability = math.exp(math.log(0.9) * elapsed_days / max(review.stability, 0.1))
        difficulty = min(10.0, max(1.0, review.difficulty + 0.12 * (5 - rating) - 0.02))
        if rating == 1:
            review.lapses += 1
            review.stability = max(0.35, review.stability * 0.35)
            review.state = "relearning"
        else:
            bonus = {2: 0.75, 3: 1.0, 4: 1.35}[rating]
            growth = 1 + (11 - difficulty) * 0.18 * (1 - retrievability) * bonus
            review.stability = max(0.35, review.stability * growth)
            review.state = "review"
        review.difficulty = difficulty

    review.reps += 1
    review.last_rating = rating
    review.last_reviewed_at = now
    interval_days = max(0.02, review.stability * (0.9 if rating == 2 else 1.0))
    if rating == 1:
        interval_days = 10 / (60 * 24)  # ten minutes
    review.due_at = now + timedelta(days=interval_days)
    return review


# --- Gamification ------------------------------------------------------------
def record_study(
    db: Session,
    user: User,
    event_type: str,
    *,
    minutes: int = 0,
    xp: int = 0,
    detail: dict[str, Any] | None = None,
) -> None:
    today = today_utc()
    if user.last_study_date != today:
        if user.last_study_date and (today - user.last_study_date).days == 1:
            user.streak_count += 1
        elif user.last_study_date == today:
            pass
        else:
            user.streak_count = 1
        user.last_study_date = today
    user.xp += max(0, xp)
    db.add(
        StudyEvent(
            user_id=user.id,
            event_type=event_type,
            minutes=max(0, minutes),
            xp=max(0, xp),
            detail=detail or {},
        )
    )


def award_achievements(db: Session, user: User) -> list[Achievement]:
    earned_ids = {row.achievement_id for row in db.scalars(select(UserAchievement).where(UserAchievement.user_id == user.id))}
    achievements = list(db.scalars(select(Achievement)))
    completed_lessons = db.scalar(
        select(func.count(LearningProgress.id)).where(
            LearningProgress.user_id == user.id, LearningProgress.status == "completed"
        )
    ) or 0
    passed_exams = db.scalar(
        select(func.count(ExamAttempt.id)).where(
            ExamAttempt.user_id == user.id,
            ExamAttempt.status == "submitted",
            ExamAttempt.score >= 60,
        )
    ) or 0
    reviews = db.scalar(select(func.count(VocabularyReview.id)).where(VocabularyReview.user_id == user.id)) or 0

    stats = {
        "xp": user.xp,
        "streak": user.streak_count,
        "lessons": completed_lessons,
        "exams": passed_exams,
        "reviews": reviews,
    }
    newly: list[Achievement] = []
    for achievement in achievements:
        if achievement.id in earned_ids:
            continue
        criterion = achievement.criteria or {}
        key = criterion.get("type")
        threshold = criterion.get("value", 0)
        if key in stats and stats[key] >= threshold:
            db.add(UserAchievement(user_id=user.id, achievement_id=achievement.id))
            user.xp += achievement.xp_reward
            newly.append(achievement)
    return newly


# --- AI provider -------------------------------------------------------------
def _system_prompt(level: int, mode: str, learner_context: str = "") -> str:
    mode_instructions = {
        "conversation": "Hold a warm, natural Mandarin conversation. Reply primarily in Mandarin appropriate to the learner's level, then add a concise English coach note.",
        "grammar": "Explain grammar with a formula, when to use it, one contrastive example, and a common mistake. Be precise.",
        "writing": "Evaluate the writing for grammar, vocabulary, structure, naturalness, coherence and formality. Distinguish errors from stylistic choices.",
        "speaking": "Act as a spoken Mandarin partner. Keep turns short enough to answer aloud and give one pronunciation or tone tip.",
    }
    return (
        f"You are Mandarin Academy's AI tutor. The learner is at HSK {level}/9. "
        f"{mode_instructions.get(mode, mode_instructions['conversation'])} "
        "Use Simplified Chinese by default, with Traditional forms in parentheses only when helpful. "
        "Do not invent facts about the learner. Keep feedback encouraging but honest. "
        f"Verified learner context: {learner_context or 'No learning-history summary is available.'} "
        "Return strict JSON with keys: reply (string, may contain markdown), "
        "feedback {grammar, vocabulary, tones, next_step, corrections (array of objects with original, improved, reason)}."
    )


def local_tutor_reply(message: str, level: int, mode: str) -> tuple[str, dict[str, Any]]:
    chinese_chars = len(re.findall(r"[一-鿿]", message))
    has_question = "?" in message or "？" in message or "吗" in message
    feedback: dict[str, Any] = {
        "grammar": "No blocking grammar error detected by the local checker.",
        "vocabulary": "Try reusing one new word from today's vocabulary in your next sentence.",
        "tones": "Read the sentence aloud twice, marking each tone before you speak.",
        "next_step": "Answer one follow-up question in full Chinese sentences.",
        "corrections": [],
    }

    if chinese_chars == 0:
        reply = (
            f"Let's practise at HSK {level}. Try answering in Chinese: 你好！你今天想学习什么？"
            "\n\n(Hello! What would you like to study today?)"
            "\n\n**Coach note:** The local demo tutor is active. Add an `OPENROUTER_API_KEY` in the backend `.env` to enable shuffled free-model feedback."
        )
        feedback["next_step"] = "Write one Chinese sentence introducing yourself."
        return reply, feedback

    if "因为" in message and "所以" not in message:
        feedback["grammar"] = "Because-clause spotted. In Chinese, 因为…所以… often appear as a pair, though 所以 can be omitted in speech."
        feedback["corrections"].append(
            {"original": message, "improved": message + "，所以我在努力学习。", "reason": "Adds a natural consequence clause with 所以."}
        )
    elif "是" in message and "的" not in message:
        feedback["grammar"] = "Your sentence is understandable. Check whether a 的 noun phrase would make the meaning more precise."

    if mode == "grammar":
        reply = (
            f"**HSK {level} grammar coaching**\n\n"
            f"Your sentence: {message}\n\n"
            "A reliable structure for opinions is **我觉得 + statement + 因为 + reason**. "
            "Use 我觉得 to soften a claim, then connect the reason with 因为. "
            "Avoid translating English word order one-for-one; put the time expression before the verb.\n\n"
            "Example: 我觉得学习中文很有意思，因为汉字很有历史。\n"
            "*I think learning Chinese is interesting because characters have a lot of history.*\n\n"
            "**Your next step:** rewrite your sentence with a time expression such as 每天 (every day)."
        )
    elif mode == "writing":
        reply = (
            f"**Writing check · HSK {level}**\n\n"
            "I can see a clear main idea. To raise the score, connect your clauses with 虽然…但是… or 不但…而且…, "
            "and finish with a concrete example. Keep one idea per sentence until the connectors feel automatic.\n\n"
            f"**Revision target:** expand this into 3 sentences — opinion, reason, example.\n\n> {message}"
        )
    elif has_question:
        reply = (
            "这个问题很好！用中文可以这样回答：\n\n"
            "**我的看法是……因为……**\n\n"
            "Example: 我的看法是学习中文需要每天练习，因为语言是习惯。\n"
            "*My view is that learning Chinese requires daily practice, because language is a habit.*\n\n"
            "Now try it with your own reason. 你觉得呢？"
        )
    else:
        reply = (
            "很好！你的意思很清楚。我们可以把句子说得更自然一点：\n\n"
            f"> {message}\n\n"
            "Try adding a time word (每天、今天、以后) or a connector (因为、所以、但是). "
            "Then answer: 你明天打算做什么？"
        )
    feedback["next_step"] = "Reply in Chinese with one sentence that includes a time expression."
    feedback["local_mode"] = True
    return reply, feedback


async def ai_chat(messages: list[dict[str, str]], level: int, mode: str, learner_context: str = "") -> tuple[str, dict[str, Any], str]:
    if not settings.configured_ai_api_key:
        latest = messages[-1]["content"] if messages else ""
        reply, feedback = local_tutor_reply(latest, level, mode)
        return reply, feedback, "local-coach"

    try:
        parsed, model = await _request_model_json(
            [{"role": "system", "content": _system_prompt(level, mode, learner_context)}]
            + [{"role": m["role"], "content": m["content"]} for m in messages[-16:]],
            temperature=0.6,
        )
        return str(parsed.get("reply", "")), parsed.get("feedback") or {}, model
    except Exception:
        latest = messages[-1]["content"] if messages else ""
        reply, feedback = local_tutor_reply(latest, level, mode)
        feedback["provider_error"] = "The configured AI provider could not be reached; local coach used."
        return reply, feedback, "local-coach-fallback"


async def evaluate_writing(prompt: str, content: str, level: int) -> tuple[float, dict[str, Any], str]:
    local_feedback = heuristic_writing_feedback(prompt, content, level)
    if not settings.configured_ai_api_key:
        return local_feedback[0], local_feedback[1], "local-heuristic"

    system = (
        "You are a strict but constructive HSK writing examiner. Return strict JSON: "
        '{"score": 0-100, "grammar": str, "vocabulary": str, "structure": str, '
        '"naturalness": str, "coherence": str, "formality": str, "corrections": '
        '[{"original": str, "improved": str, "reason": str}], "summary": str}. '
        "Score against the stated HSK level; do not penalise valid stylistic choices."
    )
    user = f"HSK level: {level}\nPrompt: {prompt}\nSubmission:\n{content}"
    try:
        parsed, model = await _request_model_json(
            [{"role": "system", "content": system}, {"role": "user", "content": user}],
            temperature=0.2,
        )
        score = float(parsed.get("score", 0))
        return max(0.0, min(100.0, score)), parsed, model
    except Exception:
        score, feedback = local_feedback
        feedback["provider_error"] = "AI provider unavailable; deterministic rubric used."
        return score, feedback, "local-heuristic-fallback"


def heuristic_writing_feedback(prompt: str, content: str, level: int) -> tuple[float, dict[str, Any]]:
    chars = len(re.findall(r"[一-鿿]", content))
    sentences = [s for s in re.split(r"[。！？!?]", content) if s.strip()]
    connectors = [c for c in ["因为", "所以", "但是", "虽然", "而且", "如果", "然后", "因此"] if c in content]
    punctuation_ok = content.rstrip().endswith(("。", "！", "？", "!", "?"))
    expected = {0: 30, 1: 45, 2: 60, 3: 90, 4: 120, 5: 160, 6: 200}.get(level, 250)
    length_score = min(1.0, chars / max(1, expected))
    structure_score = min(1.0, len(sentences) / 4)
    connector_score = min(1.0, len(connectors) / 3)
    score = round(35 + 35 * length_score + 20 * structure_score + 10 * connector_score)
    if not punctuation_ok:
        score = max(0, score - 5)
    if chars == 0:
        score = 0
    feedback = {
        "grammar": "Local rubric only: review particle use (的/地/得) and measure words before publishing.",
        "vocabulary": f"{chars} Chinese characters detected. Target for this level: about {expected}.",
        "structure": f"{len(sentences)} sentence(s) detected.",
        "naturalness": "Read the text aloud and replace literal translations with patterns you have seen in lessons.",
        "coherence": f"Connectors found: {', '.join(connectors) if connectors else 'none'}. Add 因为/所以 or 虽然/但是 where the logic calls for it.",
        "formality": "Use 您 in formal address and avoid spoken fillers in exam writing.",
        "corrections": [],
        "summary": "A deterministic rubric was used because no AI provider is configured. Scores are indicative, not a substitute for teacher review.",
        "local_mode": True,
    }
    return float(score), feedback
